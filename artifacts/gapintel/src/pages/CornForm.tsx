import { useState } from "react";
import { Link } from "wouter";
import { ChevronLeft, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useForm, Controller } from "react-hook-form";
import { Rating, SegmentedControl, TraitsSelector, RMDial } from "@/components/FormControls";
import { MultiPhotoCapture } from "@/components/MultiPhotoCapture";
import { LocationCapture } from "@/components/LocationCapture";
import { useSaveLocalEntry, useMarkSynced } from "@/hooks/use-local-entries";
import { useSyncCornEntries, getListCornEntriesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";
import type { CornEntryLocal } from "@/lib/db";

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

export function CornForm({ existingEntry }: { existingEntry?: CornEntryLocal, params?: any }) {
  const [, setLocation] = useLocation();
  const saveMutation = useSaveLocalEntry();
  const syncMutation = useSyncCornEntries();
  const markSynced = useMarkSynced();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const locationFromQuery = new URLSearchParams(window.location.search).get("location") || "";

  const { register, handleSubmit, control, watch, formState: { isSubmitting } } = useForm<any>({
    defaultValues: existingEntry ? {
      ...existingEntry,
      traits: existingEntry.traits ? existingEntry.traits.split(',') : [],
      locationData: {
        location: existingEntry.location || '',
        latitude: existingEntry.latitude ?? null,
        longitude: existingEntry.longitude ?? null,
        city: existingEntry.city || '',
        state: existingEntry.state || '',
        soilTexture: existingEntry.soilTexture || '',
      }
    } : {
      supplier: "",
      hybridName: "",
      notes: "",
      rm: 105,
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
       locationData: { location: locationFromQuery, latitude: null, longitude: null, city: '', state: '', soilTexture: '' }
    }
  });

  const onSubmit = async (data: any) => {
    try {
      const entry: CornEntryLocal = {
        localId: existingEntry?.localId || crypto.randomUUID(),
        crop: "corn",
        supplier: data.supplier || null,
        hybridName: data.hybridName,
        traits: data.traits.length > 0 ? data.traits.join(',') : null,
        rm: data.rm || null,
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
        photoPaths: data.photoPaths || [],
        notes: data.notes || null,
        location: data.locationData?.location || null,
        latitude: data.locationData?.latitude ?? null,
        longitude: data.locationData?.longitude ?? null,
        city: data.locationData?.city || null,
        state: data.locationData?.state || null,
        soilTexture: data.locationData?.soilTexture || null,
        
        syncStatus: "pending",
        serverId: existingEntry?.serverId || null,
        createdAt: existingEntry?.createdAt || new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      
      await saveMutation.mutateAsync(entry);

      // Auto-sync so all users see this immediately
      try {
        const res = await syncMutation.mutateAsync({
          data: {
            entries: [{
              localId: entry.localId,
              crop: entry.crop,
              supplier: entry.supplier || undefined,
              hybridName: entry.hybridName,
              traits: entry.traits || undefined,
              rm: entry.rm || undefined,
              plantHeight: entry.plantHeight || undefined,
              earHeight: entry.earHeight || undefined,
              earFlex: entry.earFlex || undefined,
              emergence: entry.emergence || undefined,
              earlyVigor: entry.earlyVigor || undefined,
              rootRating: entry.rootRating || undefined,
              stalkRating: entry.stalkRating || undefined,
              staygreen: entry.staygreen || undefined,
              testWeight: entry.testWeight || undefined,
              droughtTolerance: entry.droughtTolerance || undefined,
              drydown: entry.drydown || undefined,
              dualPurpose: entry.dualPurpose || undefined,
              greensnap: entry.greensnap || undefined,
              gossWilt: entry.gossWilt || undefined,
              grayLeafSpot: entry.grayLeafSpot || undefined,
              anthracnose: entry.anthracnose || undefined,
              nclb: entry.nclb || undefined,
              southernRust: entry.southernRust || undefined,
              tarSpot: entry.tarSpot || undefined,
              earlyHarvest: entry.earlyHarvest || undefined,
              lateHarvest: entry.lateHarvest || undefined,
              highYieldEnv: entry.highYieldEnv || undefined,
              lowYieldEnv: entry.lowYieldEnv || undefined,
              highPhTolerance: entry.highPhTolerance || undefined,
              photoPath: entry.photoPath || undefined,
              photoPaths: entry.photoPaths?.length ? entry.photoPaths : undefined,
              notes: entry.notes || undefined,
              location: entry.location || undefined,
              latitude: entry.latitude ?? undefined,
              longitude: entry.longitude ?? undefined,
              city: entry.city || undefined,
              state: entry.state || undefined,
              soilTexture: entry.soilTexture || undefined,
            }],
          },
        });
        if (res.ids?.[0]) {
          await markSynced.mutateAsync({ localId: entry.localId, serverId: res.ids[0] });
        }
        queryClient.invalidateQueries({ queryKey: getListCornEntriesQueryKey() });
      } catch {
        // Silent — data is safe in IDB and can be synced manually
      }

      toast({ title: "Saved" });
      setLocation("/");
    } catch (err) {
      toast({ title: "Error saving", variant: "destructive" });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col min-h-[calc(100vh-56px)] bg-muted/30 pb-20">
      <div className="bg-card border-b p-4 sticky top-14 z-40 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button type="button" variant="ghost" size="icon" onClick={() => window.history.back()}>
            <ChevronLeft size={20} />
          </Button>
          <h1 className="text-xl font-bold">{existingEntry ? 'Edit Entry' : 'New Corn Entry'}</h1>
        </div>
        <Button type="submit" disabled={saveMutation.isPending} className="gap-2">
          <Save size={18} />
          Save
        </Button>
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
              <Controller
                name="rm"
                control={control}
                render={({ field }) => (
                  <RMDial value={field.value} onChange={field.onChange} />
                )}
              />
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
            
            <div className="space-y-2 pt-2">
              <Controller
                name="locationData"
                control={control}
                render={({ field }) => (
                  <LocationCapture value={field.value || {}} onChange={field.onChange} />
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
    </form>
  );
}
