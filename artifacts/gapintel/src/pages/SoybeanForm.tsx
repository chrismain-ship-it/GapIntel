import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useParams } from "wouter";
import { CheckCircle2, ChevronLeft, ChevronRight, MapPin, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useForm, Controller } from "react-hook-form";
import {
  Rating,
  RatingSkipChoices,
  SegmentedControl,
  TraitsSelector,
} from "@/components/FormControls";
import { MultiPhotoCapture } from "@/components/MultiPhotoCapture";
import { useLocalSoybeanEntries, useLocalSoybeanEntry, useSaveLocalSoybeanEntry } from "@/hooks/use-local-soybean-entries";
import { useLocalLocation } from "@/hooks/use-local-locations";
import { useToast } from "@/hooks/use-toast";
import type { SoybeanEntryLocal } from "@/lib/db";
import { useSyncStatus } from "@/providers/SyncProvider";
import {
  useListProducts,
  useListRatings,
  useListSoybeanEntries,
} from "@workspace/api-client-react";
import {
  compareProductOrder,
  getProductCompletion,
  type RatingSkipStatus,
} from "@/lib/productCompletion";

const SB_TRAITS = ["XF", "XFS", "E", "ES", "RR", "LL", "VC"];
const SUPPLIERS = [
  { label: "Corn States", value: "Corn States" },
  { label: "GDM", value: "GDM" },
  { label: "Peterson", value: "Peterson" },
  { label: "Greenleaf", value: "Greenleaf" },
];
const PLANT_HEIGHTS = [
  { label: "S", value: "S" },
  { label: "MS", value: "MS" },
  { label: "M", value: "M" },
  { label: "MT", value: "MT" },
  { label: "T", value: "T" },
];
const PLANT_TYPES = [
  { label: "M", value: "M" },
  { label: "MB", value: "MB" },
  { label: "MU", value: "MU" },
  { label: "B", value: "B" },
];
const TOLERANCE = [
  { label: "NR", value: "NR" },
  { label: "R", value: "R" },
  { label: "HR", value: "HR" },
];
const EXCLUDER = [
  { label: "No", value: "No" },
  { label: "Yes", value: "Yes" },
];
const GROWTH_HABIT = [
  { label: "DET", value: "DET" },
  { label: "IND", value: "IND" },
];

const emptySoybeanForm = {
  supplier: "",
  varietyName: "",
  maturity: "",
  traits: [],
  plantHeight: "",
  plantType: "",
  standability: 0,
  stressTolerance: 0,
  scnSource: "",
  prrGene: "",
  prrFieldTolerance: 0,
  emergence: 0,
  lowYieldEnv: "",
  highYieldEnv: "",
  ironDeficiencyChlorosis: 0,
  brownStemRot: 0,
  suddenDeathSyndrome: 0,
  soybeanWhiteMold: 0,
  frogeyeLeafSpot: 0,
  southernStemCanker: 0,
  rootKnotNematode: 0,
  excluder: "",
  growthHabit: "",
  ratingStatuses: {},
  photoPaths: [],
  notes: "",
};

export function SoybeanForm({ existingEntry: existingEntryProp }: { existingEntry?: SoybeanEntryLocal; params?: any }) {
  const { id } = useParams<{ id?: string }>();
  const [, setLocation] = useLocation();
  const isNew = !id || id === "new";
  const { data: localEntry } = useLocalSoybeanEntry(isNew ? undefined : id);
  const { data: localEntries = [] } = useLocalSoybeanEntries();
  const { data: serverEntries = [] } = useListSoybeanEntries();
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
  } as SoybeanEntryLocal : undefined);
  const saveMutation = useSaveLocalSoybeanEntry();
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

  const {
    register,
    handleSubmit,
    control,
    watch,
    reset,
    getValues,
    setValue,
    formState: { isSubmitting },
  } = useForm<any>({
    defaultValues: emptySoybeanForm,
  });

  useEffect(() => {
    if (!existingEntry || hydratedEntryRef.current === existingEntry.localId) return;
    localIdRef.current = existingEntry.localId;
    hydratedEntryRef.current = existingEntry.localId;
    reset({
      ...emptySoybeanForm,
      ...existingEntry,
      maturity: existingEntry.maturity ?? "",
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

  const buildEntry = (data: any): SoybeanEntryLocal => {
    const locationName = selectedLocation?.locationName || existingEntry?.location || locationFromQuery;
    return {
        localId: localIdRef.current,
        crop: "soybean",
        supplier: data.supplier || selectedLocation?.brandSupplierName || null,
        varietyName: String(data.varietyName || "").trim(),
        maturity: String(data.maturity || "").trim() || null,
        traits: data.traits?.length > 0 ? data.traits.join(",") : null,
        plantHeight: data.plantHeight || null,
        plantType: data.plantType || null,
        standability: data.standability || null,
        stressTolerance: data.stressTolerance || null,
        scnSource: data.scnSource || null,
        prrGene: data.prrGene || null,
        prrFieldTolerance: data.prrFieldTolerance || null,
        emergence: data.emergence || null,
        lowYieldEnv: data.lowYieldEnv || null,
        highYieldEnv: data.highYieldEnv || null,
        ironDeficiencyChlorosis: data.ironDeficiencyChlorosis || null,
        brownStemRot: data.brownStemRot || null,
        suddenDeathSyndrome: data.suddenDeathSyndrome || null,
        soybeanWhiteMold: data.soybeanWhiteMold || null,
        frogeyeLeafSpot: data.frogeyeLeafSpot || null,
        southernStemCanker: data.southernStemCanker || null,
        rootKnotNematode: data.rootKnotNematode || null,
        excluder: data.excluder || null,
        growthHabit: data.growthHabit || null,
        ratingStatuses: data.ratingStatuses ?? {},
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
    if (!String(data.varietyName || "").trim()) {
      if (announce) toast({ title: "Add a variety name", variant: "destructive" });
      return null;
    }
    if (!locationLocalId || !selectedLocation || selectedLocation.crop !== "soybean") {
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
      if (!details.type || !String(data.varietyName || "").trim() || !locationLocalId || !selectedLocation || selectedLocation.crop !== "soybean") return;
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
  const formValues = watch();
  const ratingStatuses = formValues.ratingStatuses ?? {};
  const completion = getProductCompletion(formValues, "soybean");
  const locationHref = locationLocalId ? `/locations/soybean/${locationLocalId}` : "/locations/soybean";

  const updateRatingStatus = (name: string, status?: RatingSkipStatus) => {
    const next = { ...(getValues("ratingStatuses") ?? {}) };
    if (status) next[name] = status;
    else delete next[name];
    setValue("ratingStatuses", next, { shouldDirty: true, shouldTouch: true });
  };

  const renderRating = (name: string) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <Rating
          value={field.value || 0}
          status={ratingStatuses[name]}
          onChange={(value) => {
            field.onChange(value);
            updateRatingStatus(name);
          }}
          onStatusChange={(status) => {
            field.onChange(0);
            updateRatingStatus(name, status);
          }}
        />
      )}
    />
  );

  const renderSegment = (
    name: string,
    options: Array<{ label: string; value: string }>,
  ) => (
    <Controller
      name={name}
      control={control}
      render={({ field }) => (
        <SegmentedControl
          options={options}
          value={field.value || ""}
          status={ratingStatuses[name]}
          onChange={(value) => {
            field.onChange(value);
            updateRatingStatus(name);
          }}
          onStatusChange={(status) => {
            field.onChange("");
            updateRatingStatus(name, status);
          }}
        />
      )}
    />
  );

  const onSubmit = async (data: any) => {
    const saved = await saveLocal(data, true);
    if (saved && isNew) setLocation(`/soybeans/${saved.localId}`);
  };

  const saveAndGo = (targetId?: string) => handleSubmit(async (data) => {
    const saved = await saveLocal(data, true);
    if (saved) setLocation(targetId ? `/soybeans/${targetId}` : locationHref);
  })();

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col min-h-[calc(100vh-96px)] bg-muted/30 pb-20">
      <div className="bg-card border-b p-4 sticky top-24 z-40 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button type="button" variant="ghost" size="icon" onClick={() => setLocation(locationHref)}>
            <ChevronLeft size={20} />
          </Button>
          <div>
            <h1 className="text-xl font-bold">{existingEntry ? existingEntry.varietyName : "New soybean product"}</h1>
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
            <span>
              {completion.status === "complete" ? "Complete" : `${completion.completed} of ${completion.total} ratings complete`}
              <span className="ml-2 text-muted-foreground">
                · {completion.rated} rated · {completion.skipped} skipped
              </span>
            </span>
          </div>
          <span className="text-xs text-muted-foreground">
            {saveState === "saving" ? "Saving locally…" : saveState === "saved" ? "Saved locally" : saveState === "error" ? "Local save failed" : "Autosave on"}
          </span>
        </div>
      </div>

      <div className="p-4 space-y-8 max-w-2xl mx-auto w-full">

        {/* Basic Info */}
        <div className="space-y-5 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Basic Info</h2>

          <div className="space-y-2">
            <Label className="text-base">Supplier</Label>
            <Controller name="supplier" control={control}
              render={({ field }) => <SegmentedControl options={SUPPLIERS} value={field.value} onChange={field.onChange} />} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="varietyName" className="text-base">Variety Name *</Label>
            <Input id="varietyName" {...register("varietyName", { required: true })} className="h-12 text-lg" placeholder="e.g. AG28X9" />
          </div>

          <div className="space-y-2 pt-2">
            <Label htmlFor="maturity" className="text-base">Relative Maturity (RM)</Label>
            <Input id="maturity" {...register("maturity")} className="h-12 text-lg" placeholder="e.g. 2.8, 00, Early" />
          </div>

          <div className="space-y-2 pt-2">
            <Label className="text-base">Traits</Label>
            <Controller name="traits" control={control}
              render={({ field }) => <TraitsSelector options={SB_TRAITS} value={field.value} onChange={field.onChange} />} />
          </div>

        </div>

        {/* Photo */}
        <div className="space-y-4 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Photo</h2>
          <Controller name="photoPaths" control={control}
            render={({ field }) => <MultiPhotoCapture value={field.value || []} onChange={field.onChange} />} />
        </div>

        {/* Agronomic */}
        <div className="space-y-6 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Agronomic Traits</h2>

          <div className="space-y-3">
            <Label className="text-base text-muted-foreground">Plant Height</Label>
            {renderSegment("plantHeight", PLANT_HEIGHTS)}
          </div>

          <div className="space-y-3">
            <Label className="text-base text-muted-foreground">Plant Type</Label>
            {renderSegment("plantType", PLANT_TYPES)}
          </div>

          <div className="space-y-3">
            <Label className="text-base text-muted-foreground">Growth Habit</Label>
            {renderSegment("growthHabit", GROWTH_HABIT)}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
            <div className="space-y-3">
              <Label className="text-base">Standability</Label>
              {renderRating("standability")}
            </div>
            <div className="space-y-3">
              <Label className="text-base">Stress Tolerance</Label>
              {renderRating("stressTolerance")}
            </div>
            <div className="space-y-3">
              <Label className="text-base">Emergence</Label>
              {renderRating("emergence")}
            </div>
          </div>
        </div>

        {/* SCN / PRR */}
        <div className="space-y-5 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">SCN &amp; PRR</h2>

          <div className="space-y-2">
            <Label htmlFor="scnSource" className="text-base">SCN Source</Label>
            <Input
              id="scnSource"
              {...register("scnSource", { onChange: () => updateRatingStatus("scnSource") })}
              className="h-12"
              placeholder="e.g. PI 88788"
            />
            <RatingSkipChoices
              status={ratingStatuses.scnSource}
              onChange={(status) => {
                setValue("scnSource", "");
                updateRatingStatus("scnSource", status);
              }}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="prrGene" className="text-base">PRR Gene</Label>
            <Input
              id="prrGene"
              {...register("prrGene", { onChange: () => updateRatingStatus("prrGene") })}
              className="h-12"
              placeholder="e.g. Rps1c"
            />
            <RatingSkipChoices
              status={ratingStatuses.prrGene}
              onChange={(status) => {
                setValue("prrGene", "");
                updateRatingStatus("prrGene", status);
              }}
            />
          </div>

          <div className="space-y-3">
            <Label className="text-base">PRR Field Tolerance</Label>
            {renderRating("prrFieldTolerance")}
          </div>
        </div>

        {/* Environment */}
        <div className="space-y-5 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Environment</h2>

          <div className="space-y-3">
            <Label className="text-base text-muted-foreground">Low Yield Environment</Label>
            {renderSegment("lowYieldEnv", TOLERANCE)}
          </div>

          <div className="space-y-3">
            <Label className="text-base text-muted-foreground">High Yield Environment</Label>
            {renderSegment("highYieldEnv", TOLERANCE)}
          </div>

          <div className="space-y-3">
            <Label className="text-base text-muted-foreground">Excluder</Label>
            {renderSegment("excluder", EXCLUDER)}
          </div>
        </div>

        {/* Disease */}
        <div className="space-y-6 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Disease Ratings (1–5)</h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            {[
              { name: "ironDeficiencyChlorosis", label: "Iron Deficiency Chlorosis" },
              { name: "brownStemRot", label: "Brown Stem Rot" },
              { name: "suddenDeathSyndrome", label: "Sudden Death Syndrome" },
              { name: "soybeanWhiteMold", label: "Soybean White Mold" },
              { name: "frogeyeLeafSpot", label: "Frogeye Leaf Spot" },
              { name: "southernStemCanker", label: "Southern Stem Canker" },
              { name: "rootKnotNematode", label: "Root Knot Nematode" },
            ].map(({ name, label }) => (
              <div key={name} className="space-y-3">
                <Label className="text-base">{label}</Label>
                {renderRating(name)}
              </div>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div className="space-y-4 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Notes</h2>
          <Textarea {...register("notes")} className="min-h-[120px] text-base" placeholder="Add any additional field notes..." />
        </div>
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
