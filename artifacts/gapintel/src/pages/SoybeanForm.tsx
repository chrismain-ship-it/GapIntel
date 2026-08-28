import { useLocation } from "wouter";
import { ChevronLeft, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useForm, Controller } from "react-hook-form";
import { Rating, SegmentedControl, TraitsSelector, MaturityDial } from "@/components/FormControls";
import { MultiPhotoCapture } from "@/components/MultiPhotoCapture";
import { LocationCapture } from "@/components/LocationCapture";
import { useSaveLocalSoybeanEntry, useMarkSoybeanSynced } from "@/hooks/use-local-soybean-entries";
import { useSyncSoybeanEntries, getListSoybeanEntriesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import type { SoybeanEntryLocal } from "@/lib/db";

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

export function SoybeanForm({ existingEntry }: { existingEntry?: SoybeanEntryLocal }) {
  const [, setLocation] = useLocation();
  const saveMutation = useSaveLocalSoybeanEntry();
  const syncMutation = useSyncSoybeanEntries();
  const markSynced = useMarkSoybeanSynced();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const locationFromQuery = new URLSearchParams(window.location.search).get("location") || "";

  const { register, handleSubmit, control, formState: { isSubmitting } } = useForm<any>({
    defaultValues: existingEntry
      ? {
          ...existingEntry,
          traits: existingEntry.traits ? existingEntry.traits.split(",") : [],
          locationData: {
            location: existingEntry.location || '',
            latitude: existingEntry.latitude ?? null,
            longitude: existingEntry.longitude ?? null,
            city: existingEntry.city || '',
            state: existingEntry.state || '',
            soilTexture: existingEntry.soilTexture || '',
          },
        }
      : {
          supplier: "",
          varietyName: "",
          maturity: 3.0,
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
          photoPaths: [],
          notes: "",
          locationData: { location: locationFromQuery, latitude: null, longitude: null, city: '', state: '', soilTexture: '' },
        },
  });

  const onSubmit = async (data: any) => {
    try {
      const entry: SoybeanEntryLocal = {
        localId: existingEntry?.localId || crypto.randomUUID(),
        crop: "soybean",
        supplier: data.supplier || null,
        varietyName: data.varietyName,
        maturity: data.maturity != null ? data.maturity : null,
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
              varietyName: entry.varietyName,
              maturity: entry.maturity || undefined,
              traits: entry.traits || undefined,
              plantHeight: entry.plantHeight || undefined,
              plantType: entry.plantType || undefined,
              standability: entry.standability || undefined,
              stressTolerance: entry.stressTolerance || undefined,
              scnSource: entry.scnSource || undefined,
              prrGene: entry.prrGene || undefined,
              prrFieldTolerance: entry.prrFieldTolerance || undefined,
              emergence: entry.emergence || undefined,
              lowYieldEnv: entry.lowYieldEnv || undefined,
              highYieldEnv: entry.highYieldEnv || undefined,
              ironDeficiencyChlorosis: entry.ironDeficiencyChlorosis || undefined,
              brownStemRot: entry.brownStemRot || undefined,
              suddenDeathSyndrome: entry.suddenDeathSyndrome || undefined,
              soybeanWhiteMold: entry.soybeanWhiteMold || undefined,
              frogeyeLeafSpot: entry.frogeyeLeafSpot || undefined,
              southernStemCanker: entry.southernStemCanker || undefined,
              rootKnotNematode: entry.rootKnotNematode || undefined,
              excluder: entry.excluder || undefined,
              growthHabit: entry.growthHabit || undefined,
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
        queryClient.invalidateQueries({ queryKey: getListSoybeanEntriesQueryKey() });
      } catch {
        // Silent — data is safe in IDB and can be synced manually
      }

      toast({ title: "Saved" });
      setLocation("/soybeans");
    } catch {
      toast({ title: "Error saving", variant: "destructive" });
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col min-h-[calc(100vh-96px)] bg-muted/30 pb-20">
      <div className="bg-card border-b p-4 sticky top-24 z-40 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button type="button" variant="ghost" size="icon" onClick={() => window.history.back()}>
            <ChevronLeft size={20} />
          </Button>
          <h1 className="text-xl font-bold">{existingEntry ? "Edit Entry" : "New Soybean Entry"}</h1>
        </div>
        <Button type="submit" disabled={saveMutation.isPending || isSubmitting} className="gap-2">
          <Save size={18} />
          Save
        </Button>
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
            <Controller name="maturity" control={control}
              render={({ field }) => <MaturityDial value={field.value ?? 3.0} onChange={field.onChange} />} />
          </div>

          <div className="space-y-2 pt-2">
            <Label className="text-base">Traits</Label>
            <Controller name="traits" control={control}
              render={({ field }) => <TraitsSelector options={SB_TRAITS} value={field.value} onChange={field.onChange} />} />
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
            <Controller name="plantHeight" control={control}
              render={({ field }) => <SegmentedControl options={PLANT_HEIGHTS} value={field.value} onChange={field.onChange} />} />
          </div>

          <div className="space-y-3">
            <Label className="text-base text-muted-foreground">Plant Type</Label>
            <Controller name="plantType" control={control}
              render={({ field }) => <SegmentedControl options={PLANT_TYPES} value={field.value} onChange={field.onChange} />} />
          </div>

          <div className="space-y-3">
            <Label className="text-base text-muted-foreground">Growth Habit</Label>
            <Controller name="growthHabit" control={control}
              render={({ field }) => <SegmentedControl options={GROWTH_HABIT} value={field.value} onChange={field.onChange} />} />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2">
            <div className="space-y-3">
              <Label className="text-base">Standability</Label>
              <Controller name="standability" control={control}
                render={({ field }) => <Rating value={field.value || 0} onChange={field.onChange} />} />
            </div>
            <div className="space-y-3">
              <Label className="text-base">Stress Tolerance</Label>
              <Controller name="stressTolerance" control={control}
                render={({ field }) => <Rating value={field.value || 0} onChange={field.onChange} />} />
            </div>
            <div className="space-y-3">
              <Label className="text-base">Emergence</Label>
              <Controller name="emergence" control={control}
                render={({ field }) => <Rating value={field.value || 0} onChange={field.onChange} />} />
            </div>
          </div>
        </div>

        {/* SCN / PRR */}
        <div className="space-y-5 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">SCN &amp; PRR</h2>

          <div className="space-y-2">
            <Label htmlFor="scnSource" className="text-base">SCN Source</Label>
            <Input id="scnSource" {...register("scnSource")} className="h-12" placeholder="e.g. PI 88788" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="prrGene" className="text-base">PRR Gene</Label>
            <Input id="prrGene" {...register("prrGene")} className="h-12" placeholder="e.g. Rps1c" />
          </div>

          <div className="space-y-3">
            <Label className="text-base">PRR Field Tolerance</Label>
            <Controller name="prrFieldTolerance" control={control}
              render={({ field }) => <Rating value={field.value || 0} onChange={field.onChange} />} />
          </div>
        </div>

        {/* Environment */}
        <div className="space-y-5 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Environment</h2>

          <div className="space-y-3">
            <Label className="text-base text-muted-foreground">Low Yield Environment</Label>
            <Controller name="lowYieldEnv" control={control}
              render={({ field }) => <SegmentedControl options={TOLERANCE} value={field.value} onChange={field.onChange} />} />
          </div>

          <div className="space-y-3">
            <Label className="text-base text-muted-foreground">High Yield Environment</Label>
            <Controller name="highYieldEnv" control={control}
              render={({ field }) => <SegmentedControl options={TOLERANCE} value={field.value} onChange={field.onChange} />} />
          </div>

          <div className="space-y-3">
            <Label className="text-base text-muted-foreground">Excluder</Label>
            <Controller name="excluder" control={control}
              render={({ field }) => <SegmentedControl options={EXCLUDER} value={field.value} onChange={field.onChange} />} />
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
                <Controller name={name} control={control}
                  render={({ field }) => <Rating value={field.value || 0} onChange={field.onChange} />} />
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
    </form>
  );
}
