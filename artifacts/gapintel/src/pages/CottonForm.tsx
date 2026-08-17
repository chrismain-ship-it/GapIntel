import { useParams, useLocation } from "wouter";
import { useForm, Controller } from "react-hook-form";
import { ChevronLeft, Save, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { Rating, SegmentedControl } from "@/components/FormControls";
import { MultiPhotoCapture } from "@/components/MultiPhotoCapture";
import { LocationCapture } from "@/components/LocationCapture";
import { useSaveLocalCottonEntry, useLocalCottonEntry, useMarkCottonSynced } from "@/hooks/use-local-cotton-entries";
import { useSyncCottonEntries, getListCottonEntriesQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import type { CottonEntryLocal } from "@/lib/db";

// ─── Option sets ──────────────────────────────────────────────────────────────
const COMPANIES = [
  { label: "DPL", value: "DPL" },
  { label: "AM/NG", value: "AM/NG" },
  { label: "DG", value: "DG" },
  { label: "AR", value: "AR" },
  { label: "PHY", value: "PHY" },
  { label: "SV", value: "SV" },
  { label: "FM", value: "FM" },
];
const HERBICIDE_PKG = [
  { label: "XtendFlex", value: "XtendFlex" },
  { label: "Enlist", value: "Enlist" },
  { label: "GT/LL", value: "GT/LL" },
  { label: "AxantFlex", value: "AxantFlex" },
  { label: "Conv.", value: "Conv." },
];
const BT_TRAITS = [
  { label: "BG3", value: "BG3" },
  { label: "WS3", value: "WS3" },
  { label: "BG3T", value: "BG3T" },
  { label: "Other", value: "Other" },
];
const MATURITY = [
  { label: "Early", value: "Early" },
  { label: "Early-mid", value: "Early-mid" },
  { label: "Mid", value: "Mid" },
  { label: "Full", value: "Full" },
];
const PLANT_HEIGHT = [
  { label: "Short", value: "Short" },
  { label: "Medium", value: "Medium" },
  { label: "Tall", value: "Tall" },
];
const DETERMINACY = [
  { label: "DET", value: "DET" },
  { label: "IND", value: "IND" },
];
const BOLL_SIZE = [
  { label: "S", value: "S" },
  { label: "M", value: "M" },
  { label: "L", value: "L" },
];
const PGR_SENSITIVITY = [
  { label: "Highly responsive", value: "Highly responsive" },
  { label: "Responsive", value: "Responsive" },
  { label: "Not responsive", value: "Not responsive" },
];
const LOAN_VALUE = [
  { label: "Low", value: "Low" },
  { label: "Average", value: "Average" },
  { label: "High", value: "High" },
];
const YES_NO = [
  { label: "Yes", value: "Yes" },
  { label: "No", value: "No" },
];
const NEM_OPTIONS = [
  { label: "Susceptible", value: "Susceptible" },
  { label: "Tolerant", value: "Tolerant" },
  { label: "Resistant", value: "Resistant" },
];

// ─── Branch stepper (1–10) ────────────────────────────────────────────────────
function BranchStepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  const v = value || 1;
  return (
    <div className="flex items-center gap-5 bg-muted/50 rounded-xl p-4 justify-center">
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-11 w-11 rounded-full"
        onClick={() => onChange(Math.max(1, v - 1))}
      >
        <Minus size={18} />
      </Button>
      <div className="flex flex-col items-center">
        <span className="text-5xl font-black text-primary tabular-nums leading-none">{v}</span>
        <span className="text-xs text-muted-foreground mt-1">of 10</span>
      </div>
      <Button
        type="button"
        variant="outline"
        size="icon"
        className="h-11 w-11 rounded-full"
        onClick={() => onChange(Math.min(10, v + 1))}
      >
        <Plus size={18} />
      </Button>
    </div>
  );
}

// ─── Number input helper ──────────────────────────────────────────────────────
function NumInput({ label, name, register, placeholder, unit }: {
  label: string; name: string; register: any; placeholder?: string; unit?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="text-sm">{label}{unit && <span className="text-muted-foreground ml-1 text-xs">({unit})</span>}</Label>
      <Input
        type="number"
        step="0.01"
        className="h-11"
        placeholder={placeholder || "Enter value"}
        {...register(name, { valueAsNumber: true })}
      />
    </div>
  );
}

// ─── Main form ────────────────────────────────────────────────────────────────
export function CottonForm() {
  const { id } = useParams<{ id?: string }>();
  const [, setLocation] = useLocation();
  const { data: existingEntry } = useLocalCottonEntry(id);
  const saveMutation = useSaveLocalCottonEntry();
  const syncMutation = useSyncCottonEntries();
  const markSynced = useMarkCottonSynced();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { register, handleSubmit, control, formState: { isSubmitting } } = useForm<any>({
    defaultValues: existingEntry
      ? {
          ...existingEntry,
          locationData: {
            location: existingEntry.location || "",
            latitude: existingEntry.latitude ?? null,
            longitude: existingEntry.longitude ?? null,
            city: existingEntry.city || "",
            state: existingEntry.state || "",
            soilTexture: existingEntry.soilTexture || "",
          },
        }
      : {
          company: "",
          varietyName: "",
          herbicidePkg: "",
          btTraits: "",
          maturity: "",
          earlySeasonVigor: 0,
          plantHeight: "",
          plantGrowthHabit: 0,
          determinacy: "",
          firstFruitingBranch: 5,
          bollSize: "",
          stormResistance: 0,
          pgrSensitivity: "",
          ginTurnout: "",
          stapleLengthIn: "",
          stapleLength: "",
          fiberStrength: "",
          micronaire: "",
          fiberUniformity: "",
          loanValuePotential: "",
          bacterialBlightResistance: "",
          fusariumWiltTolerance: "",
          fusariumWiltRace4Response: "",
          verticilliumWiltTolerance: 0,
          targetSpotTolerance: "",
          areolateMildewTolerance: "",
          rootKnotNematode: "",
          reniformNematode: "",
          photoPaths: [],
          notes: "",
          locationData: { location: "", latitude: null, longitude: null, city: "", state: "", soilTexture: "" },
        },
  });

  const onSubmit = async (data: any) => {
    try {
      const loc = data.locationData || {};
      const entry: CottonEntryLocal = {
        localId: existingEntry?.localId || crypto.randomUUID(),
        crop: "cotton",
        company: data.company || null,
        varietyName: data.varietyName,
        herbicidePkg: data.herbicidePkg || null,
        btTraits: data.btTraits || null,
        maturity: data.maturity || null,
        earlySeasonVigor: data.earlySeasonVigor || null,
        plantHeight: data.plantHeight || null,
        plantGrowthHabit: data.plantGrowthHabit || null,
        determinacy: data.determinacy || null,
        firstFruitingBranch: data.firstFruitingBranch || null,
        bollSize: data.bollSize || null,
        stormResistance: data.stormResistance || null,
        pgrSensitivity: data.pgrSensitivity || null,
        ginTurnout: isNaN(data.ginTurnout) ? null : data.ginTurnout || null,
        stapleLengthIn: isNaN(data.stapleLengthIn) ? null : data.stapleLengthIn || null,
        stapleLength: isNaN(data.stapleLength) ? null : data.stapleLength || null,
        fiberStrength: isNaN(data.fiberStrength) ? null : data.fiberStrength || null,
        micronaire: isNaN(data.micronaire) ? null : data.micronaire || null,
        fiberUniformity: isNaN(data.fiberUniformity) ? null : data.fiberUniformity || null,
        loanValuePotential: data.loanValuePotential || null,
        bacterialBlightResistance: data.bacterialBlightResistance || null,
        fusariumWiltTolerance: data.fusariumWiltTolerance || null,
        fusariumWiltRace4Response: data.fusariumWiltRace4Response || null,
        verticilliumWiltTolerance: data.verticilliumWiltTolerance || null,
        targetSpotTolerance: data.targetSpotTolerance || null,
        areolateMildewTolerance: data.areolateMildewTolerance || null,
        rootKnotNematode: data.rootKnotNematode || null,
        reniformNematode: data.reniformNematode || null,
        photoPaths: data.photoPaths || [],
        notes: data.notes || null,
        location: loc.location || null,
        latitude: loc.latitude ?? null,
        longitude: loc.longitude ?? null,
        city: loc.city || null,
        state: loc.state || null,
        soilTexture: loc.soilTexture || null,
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
              company: entry.company || undefined,
              varietyName: entry.varietyName,
              herbicidePkg: entry.herbicidePkg || undefined,
              btTraits: entry.btTraits || undefined,
              maturity: entry.maturity || undefined,
              earlySeasonVigor: entry.earlySeasonVigor || undefined,
              plantHeight: entry.plantHeight || undefined,
              plantGrowthHabit: entry.plantGrowthHabit || undefined,
              determinacy: entry.determinacy || undefined,
              firstFruitingBranch: entry.firstFruitingBranch || undefined,
              bollSize: entry.bollSize || undefined,
              stormResistance: entry.stormResistance || undefined,
              pgrSensitivity: entry.pgrSensitivity || undefined,
              ginTurnout: entry.ginTurnout || undefined,
              stapleLengthIn: entry.stapleLengthIn || undefined,
              stapleLength: entry.stapleLength || undefined,
              fiberStrength: entry.fiberStrength || undefined,
              micronaire: entry.micronaire || undefined,
              fiberUniformity: entry.fiberUniformity || undefined,
              loanValuePotential: entry.loanValuePotential || undefined,
              bacterialBlightResistance: entry.bacterialBlightResistance || undefined,
              fusariumWiltTolerance: entry.fusariumWiltTolerance || undefined,
              fusariumWiltRace4Response: entry.fusariumWiltRace4Response || undefined,
              verticilliumWiltTolerance: entry.verticilliumWiltTolerance || undefined,
              targetSpotTolerance: entry.targetSpotTolerance || undefined,
              areolateMildewTolerance: entry.areolateMildewTolerance || undefined,
              rootKnotNematode: entry.rootKnotNematode || undefined,
              reniformNematode: entry.reniformNematode || undefined,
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
        queryClient.invalidateQueries({ queryKey: getListCottonEntriesQueryKey() });
      } catch {
        // Silent — data is safe in IDB and can be synced manually
      }

      toast({ title: "Saved" });
      setLocation("/cotton");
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
          <h1 className="text-xl font-bold">{existingEntry ? "Edit Entry" : "New Cotton Entry"}</h1>
        </div>
        <Button type="submit" disabled={saveMutation.isPending || isSubmitting} className="gap-2">
          <Save size={18} />
          Save
        </Button>
      </div>

      <div className="p-4 space-y-6 max-w-2xl mx-auto w-full">

        {/* ── Basic Info ── */}
        <div className="space-y-5 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Basic Info</h2>

          <div className="space-y-2">
            <Label className="text-base">Company</Label>
            <Controller name="company" control={control}
              render={({ field }) => <SegmentedControl options={COMPANIES} value={field.value} onChange={field.onChange} />} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="varietyName" className="text-base">Variety *</Label>
            <Input id="varietyName" {...register("varietyName", { required: true })}
              className="h-12 text-lg" placeholder="e.g. DP 2012 B3XF" />
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-base">Herbicide Package</Label>
            <Controller name="herbicidePkg" control={control}
              render={({ field }) => <SegmentedControl options={HERBICIDE_PKG} value={field.value} onChange={field.onChange} />} />
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-base">Bt Traits</Label>
            <Controller name="btTraits" control={control}
              render={({ field }) => <SegmentedControl options={BT_TRAITS} value={field.value} onChange={field.onChange} />} />
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-base">Maturity</Label>
            <Controller name="maturity" control={control}
              render={({ field }) => <SegmentedControl options={MATURITY} value={field.value} onChange={field.onChange} />} />
          </div>
        </div>

        {/* ── Plant Characteristics ── */}
        <div className="space-y-5 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Plant Characteristics</h2>

          <div className="space-y-2">
            <Label className="text-base">Early-Season Vigor</Label>
            <Controller name="earlySeasonVigor" control={control}
              render={({ field }) => <Rating value={field.value || 0} onChange={field.onChange} />} />
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-base">Plant Height</Label>
            <Controller name="plantHeight" control={control}
              render={({ field }) => <SegmentedControl options={PLANT_HEIGHT} value={field.value} onChange={field.onChange} />} />
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-base">Plant Growth Habit</Label>
            <Controller name="plantGrowthHabit" control={control}
              render={({ field }) => <Rating value={field.value || 0} onChange={field.onChange} />} />
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-base">Determinacy</Label>
            <Controller name="determinacy" control={control}
              render={({ field }) => <SegmentedControl options={DETERMINACY} value={field.value} onChange={field.onChange} />} />
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-base">First Fruiting Branch</Label>
            <Controller name="firstFruitingBranch" control={control}
              render={({ field }) => <BranchStepper value={field.value || 1} onChange={field.onChange} />} />
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-base">Boll Size</Label>
            <Controller name="bollSize" control={control}
              render={({ field }) => <SegmentedControl options={BOLL_SIZE} value={field.value} onChange={field.onChange} />} />
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-base">Storm Resistance</Label>
            <Controller name="stormResistance" control={control}
              render={({ field }) => <Rating value={field.value || 0} onChange={field.onChange} />} />
          </div>
        </div>

        {/* ── Management ── */}
        <div className="space-y-5 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Management</h2>

          <div className="space-y-2">
            <Label className="text-base">PGR Sensitivity</Label>
            <Controller name="pgrSensitivity" control={control}
              render={({ field }) => <SegmentedControl options={PGR_SENSITIVITY} value={field.value} onChange={field.onChange} />} />
          </div>
        </div>

        {/* ── Fiber Quality ── */}
        <div className="space-y-4 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Fiber Quality</h2>

          <div className="grid grid-cols-2 gap-4">
            <NumInput label="Gin Turnout" name="ginTurnout" register={register} placeholder="38.5" unit="%" />
            <NumInput label="Staple Length (in.)" name="stapleLengthIn" register={register} placeholder="1.18" unit="in" />
            <NumInput label="Staple Length" name="stapleLength" register={register} placeholder="36" />
            <NumInput label="Fiber Strength" name="fiberStrength" register={register} placeholder="31.0" unit="g/tex" />
            <NumInput label="Micronaire" name="micronaire" register={register} placeholder="4.2" />
            <NumInput label="Fiber Uniformity" name="fiberUniformity" register={register} placeholder="82.5" unit="%" />
          </div>

          <div className="space-y-2 pt-2">
            <Label className="text-base">Loan Value Potential</Label>
            <Controller name="loanValuePotential" control={control}
              render={({ field }) => <SegmentedControl options={LOAN_VALUE} value={field.value} onChange={field.onChange} />} />
          </div>
        </div>

        {/* ── Disease & Pest Tolerance ── */}
        <div className="space-y-5 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Disease & Pest Tolerance</h2>

          {[
            { label: "Bacterial Blight Resistance", name: "bacterialBlightResistance", opts: YES_NO },
            { label: "Fusarium Wilt Tolerance", name: "fusariumWiltTolerance", opts: YES_NO },
            { label: "Fusarium Wilt Race 4 Response", name: "fusariumWiltRace4Response", opts: YES_NO },
            { label: "Target Spot Tolerance", name: "targetSpotTolerance", opts: YES_NO },
            { label: "Areolate Mildew Tolerance", name: "areolateMildewTolerance", opts: YES_NO },
          ].map(({ label, name, opts }) => (
            <div key={name} className="space-y-2">
              <Label className="text-base">{label}</Label>
              <Controller name={name} control={control}
                render={({ field }) => <SegmentedControl options={opts} value={field.value} onChange={field.onChange} />} />
            </div>
          ))}

          <div className="space-y-2 pt-1">
            <Label className="text-base">Verticillium Wilt Tolerance</Label>
            <Controller name="verticilliumWiltTolerance" control={control}
              render={({ field }) => <Rating value={field.value || 0} onChange={field.onChange} />} />
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-base">Root-Knot Nematode</Label>
            <Controller name="rootKnotNematode" control={control}
              render={({ field }) => <SegmentedControl options={NEM_OPTIONS} value={field.value} onChange={field.onChange} />} />
          </div>

          <div className="space-y-2 pt-1">
            <Label className="text-base">Reniform Nematode</Label>
            <Controller name="reniformNematode" control={control}
              render={({ field }) => <SegmentedControl options={NEM_OPTIONS} value={field.value} onChange={field.onChange} />} />
          </div>
        </div>

        {/* ── Photo ── */}
        <div className="space-y-4 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Photo</h2>
          <Controller name="photoPaths" control={control}
            render={({ field }) => <MultiPhotoCapture value={field.value || []} onChange={field.onChange} />} />
        </div>

        {/* ── Notes ── */}
        <div className="space-y-4 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Notes</h2>
          <Textarea {...register("notes")} className="min-h-[100px]" placeholder="Observations, comments…" />
        </div>

        {/* ── Location & Soil ── */}
        <div className="space-y-4 bg-card p-5 rounded-xl border shadow-sm">
          <h2 className="text-lg font-bold border-b pb-2">Location & Soil</h2>
          <Controller name="locationData" control={control}
            render={({ field }) => <LocationCapture value={field.value || {}} onChange={field.onChange} />} />
        </div>

      </div>
    </form>
  );
}
