import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useParams } from "wouter";
import { CheckCircle2, ChevronLeft, ChevronRight, MapPin, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useForm, Controller } from "react-hook-form";
import { Rating, SegmentedControl, TraitsSelector } from "@/components/FormControls";
import { MultiPhotoCapture } from "@/components/MultiPhotoCapture";
import { useLocalEntries, useLocalEntry, useSaveLocalEntry } from "@/hooks/use-local-entries";
import { useLocalLocation } from "@/hooks/use-local-locations";
import { useToast } from "@/hooks/use-toast";
import type { CornEntryLocal } from "@/lib/db";
import { useSyncStatus } from "@/providers/SyncProvider";
import {
  useListCornEntries,
  useListProducts,
  useListRatings,
} from "@workspace/api-client-react";
import { compareProductOrder, getProductCompletion } from "@/lib/productCompletion";

const CORN_SUPPLIERS = [
  { label: "Corn States", value: "Corn States" },
  { label: "Thurston", value: "Thurston Genetics" },
  { label: "GDM", value: "GDM" },
  { label: "Peterson", value: "Peterson" },
  { label: "Greenleaf", value: "Greenleaf" },
  { label: "IFSI", value: "IFSI" },
];
const TRAITS = ["Conv", "RR", "LL", "LRE", "PCE", "T", "VT2P", "VT4P", "SS", "SSP", "DS", "V", "DV", "AA", "GT/LL", "Q", "Vorceed"];
const HEIGHTS = [
  { label: "Short", value: "S" },
  { label: "Medium", value: "M" },
  { label: "Med-Tall", value: "MT" },
  { label: "Tall", value: "T" }
];
const EAR_HEIGHTS = [
  { label: "Low", value: "L" },
  { label: "Medium", value: "M" },
  { label: "Med-Tall", value: "MT" },
  { label: "High", value: "T" }
];
const EAR_FLEX = [
  { label: "Determinate", value: "D" },
  { label: "Flex", value: "F" },
  { label: "Semi-Flex", value: "SF" },
  { label: "Semi-Det", value: "SD" }
];
const TOLERANCE = [
  { label: "Not Recommended", value: "NR" },
  { label: "Recommended", value: "R" },
  { label: "Highly Recom", value: "HR" }
];

const emptyCornForm = {
  supplier: "",
  hybridName: "",
  notes: "",
  rm: "",
  traits: [],
  plantHeight: "",
  earHeight: "",
  earFlex: "",
  emergence: 0,
  earlyVigor: 0,
  rootRating: 0,
  stalkRating: 0,
  staygreen: 0,
  testWeight: 0,
  droughtTolerance: 0,
  drydown: 0,
  dualPurpose: "",
  greensnap: 0,
  gossWilt: 0,
  grayLeafSpot: 0,
  anthracnose: 0,
  nclb: 0,
  southernRust: 0,
  tarSpot: 0,
  earlyHarvest: "",
  lateHarvest: "",
  highYieldEnv: "",
  lowYieldEnv: "",
  highPhTolerance: "",
  photoPaths: [],
};

export function CornForm({ existingEntry: existingEntryProp }: { existingEntry?: CornEntryLocal, params?: any }) {
  const { id } = useParams<{ id?: string }>();
  const [, setLocation] = useLocation();
  const isNew = !id || id === "new";
  const { data: localEntry, isLoading } = useLocalEntry(isNew ? undefined : id);
  const { data: localEntries = [] } = useLocalEntries();
  const { data: serverEntries = [] } = useListCornEntries();
  const { data: serverProducts = [] } = useListProducts();
  const { data: serverRatings = [] } = useListRatings();
  const serverEntry = !isNew ? serverEntries.find((entry) => entry.localId === id) : undefined;
  const normalizedProduct = !isNew
    ? serverProducts.find((product) => product.localId === id)
    : undefined;
  const serverRatingRevisions = Object.fromEntries(
    serverRatings
      .filter((rating) => rating.productLocalId === id)
      .map((rating) => [rating.metric, rating.updatedAt]),
  );
  const existingEntry = existingEntryProp ?? localEntry ?? (serverEntry?.localId ? {
    ...serverEntry,
    localId: serverEntry.localId,
    serverId: serverEntry.id,
    serverUpdatedAt: serverEntry.updatedAt,
    normalizedServerUpdatedAt: normalizedProduct?.updatedAt ?? null,
    ratingRevisions: serverRatingRevisions,
    syncStatus: "synced" as const,
    photoPaths: serverEntry.photoPaths ?? [],
  } as CornEntryLocal : undefined);
  const saveMutation = useSaveLocalEntry();
  const { syncNow } = useSyncStatus();
  const { toast } = useToast();
  const locationFromQuery = new URLSearchParams(window.location.search).get("location") || "";
  const locationLocalIdFromQuery = new URLSearchParams(window.location.search).get("locationLocalId");
  const locationLocalId = existingEntry?.locationLocalId || locationLocalIdFromQuery || null;
  const { data: selectedLocation } = useLocalLocation(locationLocalId || undefined);
  const localIdRef = useRef(existingEntry?.localId || id || crypto.randomUUID());
  const autosaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hydratedEntryRef = useRef<string | null>(null);
  const [saveState, setSaveState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  const { register, handleSubmit, control, watch, reset, formState: { isSubmitting } } = useForm<any>({
    defaultValues: emptyCornForm,
  });

  useEffect(() => {
    if (!existingEntry || hydratedEntryRef.current === existingEntry.localId) return;
    localIdRef.current = existingEntry.localId;
    hydratedEntryRef.current = existingEntry.localId;
    reset({
      ...emptyCornForm,
      ...existingEntry,
      rm: existingEntry.rm ?? "",
      traits: existingEntry.traits ? existingEntry.traits.split(",") : [],
      photoPaths: existingEntry.photoPaths?.length
        ? existingEntry.photoPaths
        : existingEntry.photoPath
          ? [existingEntry.photoPath]
          : [],
    });
  }, [existingEntry, reset]);

  useEffect(() => {
    if (!localEntry && existingEntry?.serverUpdatedAt && existingEntry.syncStatus === "synced") {
      void saveMutation.mutateAsync(existingEntry);
    }
  }, [existingEntry, localEntry, saveMutation]);

  const buildEntry = (data: any): CornEntryLocal => {
    const locationName = selectedLocation?.locationName || existingEntry?.location || locationFromQuery;
    return {
        localId: localIdRef.current,
        crop: "corn",
        supplier: data.supplier || selectedLocation?.brandSupplierName || null,
        hybridName: String(data.hybridName || "").trim(),
        traits: data.traits.length > 0 ? data.traits.join(',') : null,
        rm: String(data.rm || "").trim() || null,
        plantHeight: data.plantHeight || null,
        earHeight: data.earHeight || null,
        earFlex: data.earFlex || null,
        emergence: data.emergence || null,
        earlyVigor: data.earlyVigor || null,
        rootRating: data.rootRating || null,
        stalkRating: data.stalkRating || null,
        staygreen: data.staygreen || null,
        testWeight: data.testWeight || null,
        droughtTolerance: data.droughtTolerance || null,
        drydown: data.drydown || null,
        dualPurpose: data.dualPurpose || null,
        greensnap: data.greensnap || null,
        gossWilt: data.gossWilt || null,
        grayLeafSpot: data.grayLeafSpot || null,
        anthracnose: data.anthracnose || null,
        nclb: data.nclb || null,
        southernRust: data.southernRust || null,
        tarSpot: data.tarSpot || null,
        earlyHarvest: data.earlyHarvest || null,
        lateHarvest: data.lateHarvest || null,
        highYieldEnv: data.highYieldEnv || null,
        lowYieldEnv: data.lowYieldEnv || null,
        highPhTolerance: data.highPhTolerance || null,
        photoPath: Array.isArray(data.photoPaths)
          ? data.photoPaths[0] ?? null
          : existingEntry?.photoPath ?? null,
        photoPaths: data.photoPaths || [],
        notes: data.notes || null,
        location: locationName || null,
        latitude: selectedLocation?.latitude ?? existingEntry?.latitude ?? null,
        longitude: selectedLocation?.longitude ?? existingEntry?.longitude ?? null,
        city: existingEntry?.city ?? null,
        state: selectedLocation?.state ?? existingEntry?.state ?? null,
        soilTexture: existingEntry?.soilTexture ?? null,
        locationLocalId,
        sourceImportLocalId: existingEntry?.sourceImportLocalId ?? null,
        sourceFileName: existingEntry?.sourceFileName ?? null,
        importConfidence: existingEntry?.importConfidence ?? null,
        sourceRows: existingEntry?.sourceRows ?? [],
        serverUpdatedAt: existingEntry?.serverUpdatedAt ?? serverEntry?.updatedAt ?? null,
        normalizedServerUpdatedAt:
          existingEntry?.normalizedServerUpdatedAt ?? normalizedProduct?.updatedAt ?? null,
        ratingRevisions:
          Object.keys(existingEntry?.ratingRevisions ?? {}).length > 0
            ? existingEntry?.ratingRevisions
            : serverRatingRevisions,
        syncStatus: "pending",
        serverId: existingEntry?.serverId || null,
        createdAt: existingEntry?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
  };

  const saveLocal = async (data: any, announce = false) => {
    if (!String(data.hybridName || "").trim()) {
      if (announce) toast({ title: "Add a hybrid name", variant: "destructive" });
      return null;
    }
    if (!locationLocalId || !selectedLocation || selectedLocation.crop !== "corn") {
      if (announce) toast({ title: "Choose a location first", description: "Open a field location before adding products.", variant: "destructive" });
      return null;
    }
    setSaveState("saving");
    try {
      const entry = buildEntry(data);
      await saveMutation.mutateAsync(entry);
      setSaveState("saved");
      if (announce) {
        void syncNow();
        toast({ title: "Saved on this device", description: "This product will sync automatically." });
      }
      return entry;
    } catch {
      setSaveState("error");
      if (announce) toast({ title: "Error saving", variant: "destructive" });
      return null;
    }
  };

  useEffect(() => {
    const subscription = watch((data, details) => {
      if (!details.type || !String(data.hybridName || "").trim() || !locationLocalId || !selectedLocation || selectedLocation.crop !== "corn") return;
      clearTimeout(autosaveTimer.current);
      autosaveTimer.current = setTimeout(() => void saveLocal(data), 650);
    });
    return () => {
      subscription.unsubscribe();
      clearTimeout(autosaveTimer.current);
    };
  }, [existingEntry, locationLocalId, selectedLocation, watch]);

  const products = useMemo(() => {
    const localIds = new Set(localEntries.map((entry) => entry.localId));
    return [...localEntries, ...serverEntries.filter((entry) => entry.localId && !localIds.has(entry.localId))]
      .filter((entry) => entry.locationLocalId === locationLocalId)
      .sort(compareProductOrder);
  }, [localEntries, locationLocalId, serverEntries]);
  const currentIndex = products.findIndex((entry) => entry.localId === localIdRef.current);
  const previousProduct = currentIndex > 0 ? products[currentIndex - 1] : undefined;
  const nextProduct = currentIndex >= 0 ? products[currentIndex + 1] : undefined;
  const completion = getProductCompletion(watch(), "corn");
  const locationHref = locationLocalId ? `/locations/corn/${locationLocalId}` : "/locations/corn";

  const onSubmit = async (data: any) => {
    const saved = await saveLocal(data, true);
    if (saved && isNew) setLocation(`/corn/${saved.localId}`);
  };

  const saveAndGo = (targetId?: string) => handleSubmit(async (data) => {
    const saved = await saveLocal(data, true);
    if (saved) setLocation(targetId ? `/corn/${targetId}` : locationHref);
  })();

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col min-h-[calc(100vh-56px)] bg-muted/30 pb-20">
      <div className="bg-card border-b p-4 sticky top-14 z-40 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button type="button" variant="ghost" size="icon" onClick={() => setLocation(locationHref)}>
            <ChevronLeft size={20} />
          </Button>
          <div>
            <h1 className="text-xl font-bold">{existingEntry ? existingEntry.hybridName : "New corn product"}</h1>
            <p className="flex items-center gap-1 text-xs text-muted-foreground"><MapPin size={12} />{selectedLocation?.locationName || existingEntry?.location || locationFromQuery || "No location selected"}</p>
          </div>
        </div>
        <Button type="submit" disabled={saveMutation.isPending || isSubmitting} className="gap-2">
          <Save size={18} />
          Save
        </Button>
      </div>

      <div className="border-b bg-card px-4 py-3">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <CheckCircle2 size={17} className={completion.status === "complete" ? "text-emerald-600" : "text-primary"} />
            {completion.status === "complete" ? "Complete" : `${completion.completed} of ${completion.total} ratings complete`}
          </div>
          <span className="text-xs text-muted-foreground">
            {saveState === "saving" ? "Saving locally…" : saveState === "saved" ? "Saved locally" : saveState === "error" ? "Local save failed" : "Autosave on"}
          </span>
        </div>
      </div>

      <div className="p-4 space-y-8 max-w-2xl mx-auto w-full">
        {/* Basic Info */}
        <section className="space-y-5">
          <div className="space-y-4 bg-card p-5 rounded-xl border shadow-sm">
            <h2 className="text-lg font-bold border-b pb-2">Basic Info</h2>

            <div className="space-y-2">
              <Label className="text-base">Supplier</Label>
              <Controller name="supplier" control={control}
                render={({ field }) => <SegmentedControl options={CORN_SUPPLIERS} value={field.value} onChange={field.onChange} />} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="hybridName" className="text-base">Hybrid Name *</Label>
              <Input id="hybridName" {...register("hybridName", { required: true })} className="h-12 text-lg" placeholder="e.g. DKC65-95" />
            </div>

            <div className="space-y-2 pt-2">
              <Label htmlFor="rm" className="text-base">Relative Maturity (RM)</Label>
              <Input id="rm" {...register("rm")} className="h-12 text-lg" placeholder="e.g. 105, 099, Early" />
            </div>
            
            <div className="space-y-2 pt-2">
              <Label className="text-base">Traits</Label>
              <Controller
                name="traits"
                control={control}
                render={({ field }) => (
                  <TraitsSelector options={TRAITS} value={field.value} onChange={field.onChange} />
                )}
              />
            </div>
            
          </div>
        </section>

        {/* Photo */}
        <section className="space-y-5">
          <div className="space-y-4 bg-card p-5 rounded-xl border shadow-sm">
            <h2 className="text-lg font-bold border-b pb-2">Photo</h2>
            <Controller
              name="photoPaths"
              control={control}
              render={({ field }) => (
                <MultiPhotoCapture value={field.value || []} onChange={field.onChange} />
              )}
            />
          </div>
        </section>

        {/* Agronomic Traits */}
        <section className="space-y-5">
          <div className="space-y-6 bg-card p-5 rounded-xl border shadow-sm">
            <h2 className="text-lg font-bold border-b pb-2">Agronomic Traits</h2>
            
            <div className="space-y-3">
              <Label className="text-base text-muted-foreground">Plant Height</Label>
              <Controller name="plantHeight" control={control} render={({ field }) => <SegmentedControl options={HEIGHTS} value={field.value} onChange={field.onChange} />} />
            </div>

            <div className="space-y-3">
              <Label className="text-base text-muted-foreground">Ear Height</Label>
              <Controller name="earHeight" control={control} render={({ field }) => <SegmentedControl options={EAR_HEIGHTS} value={field.value} onChange={field.onChange} />} />
            </div>

            <div className="space-y-3">
              <Label className="text-base text-muted-foreground">Ear Flex</Label>
              <Controller name="earFlex" control={control} render={({ field }) => <SegmentedControl options={EAR_FLEX} value={field.value} onChange={field.onChange} />} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Emergence <span className="text-muted-foreground text-sm font-normal">{watch('emergence') || '-'}</span></Label>
                <Controller name="emergence" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Early Vigor <span className="text-muted-foreground text-sm font-normal">{watch('earlyVigor') || '-'}</span></Label>
                <Controller name="earlyVigor" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Root Rating <span className="text-muted-foreground text-sm font-normal">{watch('rootRating') || '-'}</span></Label>
                <Controller name="rootRating" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Stalk Rating <span className="text-muted-foreground text-sm font-normal">{watch('stalkRating') || '-'}</span></Label>
                <Controller name="stalkRating" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Staygreen <span className="text-muted-foreground text-sm font-normal">{watch('staygreen') || '-'}</span></Label>
                <Controller name="staygreen" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Test Weight <span className="text-muted-foreground text-sm font-normal">{watch('testWeight') || '-'}</span></Label>
                <Controller name="testWeight" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Drought Tol. <span className="text-muted-foreground text-sm font-normal">{watch('droughtTolerance') || '-'}</span></Label>
                <Controller name="droughtTolerance" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Drydown <span className="text-muted-foreground text-sm font-normal">{watch('drydown') || '-'}</span></Label>
                <Controller name="drydown" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
            </div>
          </div>
        </section>

        {/* Disease Ratings */}
        <section className="space-y-5">
          <div className="space-y-6 bg-card p-5 rounded-xl border shadow-sm">
            <h2 className="text-lg font-bold border-b pb-2">Disease Ratings (1-5)</h2>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Greensnap <span className="text-muted-foreground text-sm font-normal">{watch('greensnap') || '-'}</span></Label>
                <Controller name="greensnap" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Goss Wilt <span className="text-muted-foreground text-sm font-normal">{watch('gossWilt') || '-'}</span></Label>
                <Controller name="gossWilt" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Gray Leaf Spot <span className="text-muted-foreground text-sm font-normal">{watch('grayLeafSpot') || '-'}</span></Label>
                <Controller name="grayLeafSpot" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Anthracnose <span className="text-muted-foreground text-sm font-normal">{watch('anthracnose') || '-'}</span></Label>
                <Controller name="anthracnose" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
              <div className="space-y-3">
                <Label className="text-base flex justify-between">NCLB <span className="text-muted-foreground text-sm font-normal">{watch('nclb') || '-'}</span></Label>
                <Controller name="nclb" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Southern Rust <span className="text-muted-foreground text-sm font-normal">{watch('southernRust') || '-'}</span></Label>
                <Controller name="southernRust" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
              <div className="space-y-3">
                <Label className="text-base flex justify-between">Tar Spot <span className="text-muted-foreground text-sm font-normal">{watch('tarSpot') || '-'}</span></Label>
                <Controller name="tarSpot" control={control} render={({ field }) => <Rating value={field.value} onChange={field.onChange} />} />
              </div>
            </div>
          </div>
        </section>

        {/* Harvest & Environment */}
        <section className="space-y-5">
          <div className="space-y-6 bg-card p-5 rounded-xl border shadow-sm">
            <h2 className="text-lg font-bold border-b pb-2">Harvest & Environment</h2>
            
            <div className="space-y-3">
              <Label className="text-base text-muted-foreground">Dual Purpose</Label>
              <Controller name="dualPurpose" control={control} render={({ field }) => <SegmentedControl options={TOLERANCE} value={field.value} onChange={field.onChange} />} />
            </div>
            <div className="space-y-3">
              <Label className="text-base text-muted-foreground">Early Harvest</Label>
              <Controller name="earlyHarvest" control={control} render={({ field }) => <SegmentedControl options={TOLERANCE} value={field.value} onChange={field.onChange} />} />
            </div>
            <div className="space-y-3">
              <Label className="text-base text-muted-foreground">Late Harvest</Label>
              <Controller name="lateHarvest" control={control} render={({ field }) => <SegmentedControl options={TOLERANCE} value={field.value} onChange={field.onChange} />} />
            </div>
            <div className="space-y-3">
              <Label className="text-base text-muted-foreground">High Yield Env</Label>
              <Controller name="highYieldEnv" control={control} render={({ field }) => <SegmentedControl options={TOLERANCE} value={field.value} onChange={field.onChange} />} />
            </div>
            <div className="space-y-3">
              <Label className="text-base text-muted-foreground">Low Yield Env</Label>
              <Controller name="lowYieldEnv" control={control} render={({ field }) => <SegmentedControl options={TOLERANCE} value={field.value} onChange={field.onChange} />} />
            </div>
            <div className="space-y-3">
              <Label className="text-base text-muted-foreground">High pH Tolerance</Label>
              <Controller name="highPhTolerance" control={control} render={({ field }) => <SegmentedControl options={TOLERANCE} value={field.value} onChange={field.onChange} />} />
            </div>
            
            <div className="space-y-2 pt-4">
              <Label htmlFor="notes" className="text-base">Notes</Label>
              <Textarea id="notes" {...register("notes")} className="min-h-[120px] text-base" placeholder="Add any additional field notes..." />
            </div>
          </div>
        </section>

      </div>
      <div className="fixed inset-x-0 bottom-0 z-50 border-t bg-card/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto grid max-w-2xl grid-cols-4 gap-2">
          <Button type="button" variant="outline" disabled={!previousProduct} onClick={() => saveAndGo(previousProduct?.localId ?? undefined)} aria-label="Previous product">
            <ChevronLeft size={18} />
          </Button>
          <Button type="button" variant="outline" disabled={!nextProduct} onClick={() => saveAndGo(nextProduct?.localId ?? undefined)} aria-label="Next product">
            <ChevronRight size={18} />
          </Button>
          <Button type="submit" variant="outline" disabled={saveMutation.isPending || isSubmitting}>Save</Button>
          <Button type="button" disabled={saveMutation.isPending || isSubmitting} onClick={() => saveAndGo(nextProduct?.localId ?? undefined)} className="gap-1">
            Save & Next <ChevronRight size={17} />
          </Button>
        </div>
      </div>
    </form>
  );
}
