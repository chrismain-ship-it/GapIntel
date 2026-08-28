import { useParams, useLocation } from "wouter";
import { useLocalCottonEntry, useDeleteLocalCottonEntry, useSaveLocalCottonEntry } from "@/hooks/use-local-cotton-entries";
import { useState, useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { saveCottonEntry } from "@/lib/db";
import { ChevronLeft, Trash2, Plus, Check, X, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Rating, SegmentedControl } from "@/components/FormControls";
import { MultiPhotoCapture } from "@/components/MultiPhotoCapture";
import { LocationCapture, type LocationData } from "@/components/LocationCapture";
import { cn } from "@/lib/utils";
import type { CottonEntryLocal } from "@/lib/db";
import { listProducts, listRatings } from "@workspace/api-client-react";

// ─── Option sets ──────────────────────────────────────────────────────────────
const COMPANIES = [
  { label: "DPL", value: "DPL" }, { label: "AM/NG", value: "AM/NG" },
  { label: "DG", value: "DG" }, { label: "AR", value: "AR" },
  { label: "PHY", value: "PHY" }, { label: "SV", value: "SV" }, { label: "FM", value: "FM" },
];
const HERBICIDE_PKG = [
  { label: "XtendFlex", value: "XtendFlex" }, { label: "Enlist", value: "Enlist" },
  { label: "GT/LL", value: "GT/LL" }, { label: "AxantFlex", value: "AxantFlex" }, { label: "Conv.", value: "Conv." },
];
const BT_TRAITS = [
  { label: "BG3", value: "BG3" }, { label: "WS3", value: "WS3" },
  { label: "BG3T", value: "BG3T" }, { label: "Other", value: "Other" },
];
const MATURITY = [
  { label: "Early", value: "Early" }, { label: "Early-mid", value: "Early-mid" },
  { label: "Mid", value: "Mid" }, { label: "Full", value: "Full" },
];
const PLANT_HEIGHT = [
  { label: "Short", value: "Short" }, { label: "Medium", value: "Medium" }, { label: "Tall", value: "Tall" },
];
const DETERMINACY = [{ label: "DET", value: "DET" }, { label: "IND", value: "IND" }];
const BOLL_SIZE = [{ label: "S", value: "S" }, { label: "M", value: "M" }, { label: "L", value: "L" }];
const PGR_SENSITIVITY = [
  { label: "Highly responsive", value: "Highly responsive" },
  { label: "Responsive", value: "Responsive" },
  { label: "Not responsive", value: "Not responsive" },
];
const LOAN_VALUE = [
  { label: "Low", value: "Low" }, { label: "Average", value: "Average" }, { label: "High", value: "High" },
];
const YES_NO = [{ label: "Yes", value: "Yes" }, { label: "No", value: "No" }];
const NEM_OPTIONS = [
  { label: "Susceptible", value: "Susceptible" },
  { label: "Tolerant", value: "Tolerant" },
  { label: "Resistant", value: "Resistant" },
];

// ─── FieldDef ─────────────────────────────────────────────────────────────────
type FieldType = "text" | "rating" | "segment" | "number" | "camera" | "textarea" | "branch" | "multi-camera";
interface FieldDef {
  key: keyof CottonEntryLocal;
  label: string;
  type: FieldType;
  options?: { label: string; value: string }[];
}

const SECTIONS: { title: string; fields: FieldDef[] }[] = [
  {
    title: "Basic Info",
    fields: [
      { key: "company", label: "Company", type: "segment", options: COMPANIES },
      { key: "herbicidePkg", label: "Herbicide Package", type: "segment", options: HERBICIDE_PKG },
      { key: "btTraits", label: "Bt Traits", type: "segment", options: BT_TRAITS },
      { key: "maturity", label: "Maturity", type: "segment", options: MATURITY },
    ],
  },
  {
    title: "Plant Characteristics",
    fields: [
      { key: "earlySeasonVigor", label: "Early-Season Vigor", type: "rating" },
      { key: "plantHeight", label: "Plant Height", type: "segment", options: PLANT_HEIGHT },
      { key: "plantGrowthHabit", label: "Plant Growth Habit", type: "rating" },
      { key: "determinacy", label: "Determinacy", type: "segment", options: DETERMINACY },
      { key: "firstFruitingBranch", label: "First Fruiting Branch", type: "branch" },
      { key: "bollSize", label: "Boll Size", type: "segment", options: BOLL_SIZE },
      { key: "stormResistance", label: "Storm Resistance", type: "rating" },
    ],
  },
  {
    title: "Management",
    fields: [
      { key: "pgrSensitivity", label: "PGR Sensitivity", type: "segment", options: PGR_SENSITIVITY },
    ],
  },
  {
    title: "Fiber Quality",
    fields: [
      { key: "ginTurnout", label: "Gin Turnout (%)", type: "number" },
      { key: "stapleLengthIn", label: "Staple Length (in.)", type: "number" },
      { key: "stapleLength", label: "Staple Length", type: "number" },
      { key: "fiberStrength", label: "Fiber Strength (g/tex)", type: "number" },
      { key: "micronaire", label: "Micronaire", type: "number" },
      { key: "fiberUniformity", label: "Fiber Uniformity (%)", type: "number" },
      { key: "loanValuePotential", label: "Loan Value Potential", type: "segment", options: LOAN_VALUE },
    ],
  },
  {
    title: "Disease & Pest Tolerance",
    fields: [
      { key: "bacterialBlightResistance", label: "Bacterial Blight Resistance", type: "segment", options: YES_NO },
      { key: "fusariumWiltTolerance", label: "Fusarium Wilt Tolerance", type: "segment", options: YES_NO },
      { key: "fusariumWiltRace4Response", label: "Fusarium Wilt Race 4", type: "segment", options: YES_NO },
      { key: "verticilliumWiltTolerance", label: "Verticillium Wilt Tolerance", type: "rating" },
      { key: "targetSpotTolerance", label: "Target Spot Tolerance", type: "segment", options: YES_NO },
      { key: "areolateMildewTolerance", label: "Areolate Mildew Tolerance", type: "segment", options: YES_NO },
      { key: "rootKnotNematode", label: "Root-Knot Nematode", type: "segment", options: NEM_OPTIONS },
      { key: "reniformNematode", label: "Reniform Nematode", type: "segment", options: NEM_OPTIONS },
    ],
  },
  {
    title: "Photo & Notes",
    fields: [
      { key: "photoPaths", label: "Photos", type: "multi-camera" },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
];

// ─── FieldRow ─────────────────────────────────────────────────────────────────
function FieldRow({ def, entry, onSave }: {
  def: FieldDef; entry: CottonEntryLocal; onSave: (k: keyof CottonEntryLocal, v: any) => Promise<void>;
}) {
  const rawVal = entry[def.key];
  const hasValue = rawVal !== null && rawVal !== undefined && rawVal !== "" && rawVal !== 0;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<any>(rawVal);
  const [saving, setSaving] = useState(false);

  useEffect(() => { if (!editing) setDraft(rawVal); }, [rawVal, editing]);

  const handleSave = async () => {
    setSaving(true);
    await onSave(def.key, draft);
    setSaving(false);
    setEditing(false);
  };

  if (editing) {
    return (
      <div className="py-3 space-y-3">
        <div className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">{def.label}</div>
        <EditControl def={def} value={draft} onChange={setDraft} />
        <div className="flex gap-2 justify-end">
          <Button variant="outline" size="sm" onClick={() => setEditing(false)} disabled={saving}><X size={14} /></Button>
          <Button size="sm" onClick={handleSave} disabled={saving}>
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between py-3 gap-2">
      <span className="text-sm text-muted-foreground shrink-0 w-40">{def.label}</span>
      {hasValue ? (
        <button onClick={() => setEditing(true)} className="flex-1 text-right">
          <DisplayValue def={def} value={rawVal} />
        </button>
      ) : (
        <button
          onClick={() => { setDraft(def.type === "rating" ? 0 : def.type === "branch" ? 1 : ""); setEditing(true); }}
          className="text-xs text-primary font-medium hover:text-primary/80 ml-auto flex items-center gap-1"
        >
          <Plus size={14} /> Add
        </button>
      )}
    </div>
  );
}

function DisplayValue({ def, value }: { def: FieldDef; value: any }) {
  if (def.type === "rating") {
    return (
      <span className="flex gap-0.5 justify-end">
        {Array.from({ length: 5 }).map((_, i) => (
          <span key={i} className={cn("w-3 h-3 rounded-full", i < Number(value) ? "bg-primary" : "bg-muted")} />
        ))}
        <span className="ml-2 text-sm font-bold tabular-nums">{value}</span>
      </span>
    );
  }
  if (def.type === "branch") {
    return <span className="text-2xl font-black text-primary tabular-nums">{value}</span>;
  }
  if (def.type === "number") {
    return <span className="font-semibold text-sm tabular-nums">{value}</span>;
  }
  if (def.type === "multi-camera") {
    const count = Array.isArray(value) ? value.length : 0;
    return <span className="text-sm font-medium text-primary">{count > 0 ? `${count} photo${count !== 1 ? "s" : ""}` : "No photos"}</span>;
  }
  if (def.type === "textarea") {
    return <span className="text-sm text-right line-clamp-2 max-w-xs">{value}</span>;
  }
  return <span className="font-semibold text-sm">{String(value)}</span>;
}

function EditControl({ def, value, onChange }: { def: FieldDef; value: any; onChange: (v: any) => void }) {
  if (def.type === "rating") return <Rating value={value || 0} onChange={onChange} />;
  if (def.type === "branch") {
    const v = value || 1;
    return (
      <div className="flex items-center gap-4">
        <Button type="button" variant="outline" size="sm" onClick={() => onChange(Math.max(1, v - 1))}>-</Button>
        <span className="text-3xl font-black text-primary tabular-nums w-12 text-center">{v}</span>
        <Button type="button" variant="outline" size="sm" onClick={() => onChange(Math.min(10, v + 1))}>+</Button>
      </div>
    );
  }
  if (def.type === "segment" && def.options) {
    return <SegmentedControl options={def.options} value={value || ""} onChange={onChange} />;
  }
  if (def.type === "multi-camera") return <MultiPhotoCapture value={Array.isArray(value) ? value : []} onChange={onChange} />;
  if (def.type === "textarea") {
    return <Textarea value={value || ""} onChange={(e) => onChange(e.target.value)} className="min-h-[100px]" autoFocus />;
  }
  if (def.type === "number") {
    return (
      <Input
        type="number"
        step="0.01"
        value={value ?? ""}
        onChange={(e) => onChange(parseFloat(e.target.value) || null)}
        className="h-11 text-base"
        autoFocus
      />
    );
  }
  return <Input value={value || ""} onChange={(e) => onChange(e.target.value)} className="h-11 text-base" autoFocus />;
}

// ─── Location & Soil section ──────────────────────────────────────────────────
function LocationSection({ entry, onSave }: {
  entry: CottonEntryLocal;
  onSave: (fields: Partial<CottonEntryLocal>) => Promise<void>;
}) {
  const hasData = !!(entry.location || entry.latitude != null || entry.city || entry.soilTexture);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Partial<LocationData>>({
    location: entry.location || "", latitude: entry.latitude ?? null,
    longitude: entry.longitude ?? null, city: entry.city || "",
    state: entry.state || "", soilTexture: entry.soilTexture || "",
  });

  useEffect(() => {
    if (!editing) setDraft({
      location: entry.location || "", latitude: entry.latitude ?? null,
      longitude: entry.longitude ?? null, city: entry.city || "",
      state: entry.state || "", soilTexture: entry.soilTexture || "",
    });
  }, [entry, editing]);

  const handleSave = async () => {
    setSaving(true);
    await onSave({
      location: draft.location || null, latitude: draft.latitude ?? null,
      longitude: draft.longitude ?? null, city: draft.city || null,
      state: draft.state || null, soilTexture: draft.soilTexture || null,
    });
    setSaving(false);
    setEditing(false);
  };

  return (
    <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
      <div className="px-5 py-3 border-b bg-muted/30 flex items-center justify-between">
        <h2 className="font-bold text-sm uppercase tracking-wide text-muted-foreground">Location & Soil</h2>
        {!editing && (
          <button onClick={() => setEditing(true)} className="text-xs text-primary font-semibold hover:text-primary/80 transition-colors">
            {hasData ? "Edit" : "+ Add"}
          </button>
        )}
      </div>
      {editing ? (
        <div className="p-5 space-y-4">
          <LocationCapture value={draft} onChange={setDraft} />
          <div className="flex gap-2 justify-end pt-2 border-t">
            <Button variant="outline" size="sm" onClick={() => setEditing(false)} disabled={saving}>Cancel</Button>
            <Button size="sm" onClick={handleSave} disabled={saving} className="gap-2">
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Check size={14} />} Save
            </Button>
          </div>
        </div>
      ) : hasData ? (
        <div className="px-5 py-3 divide-y divide-border/40">
          {entry.location && <div className="flex justify-between py-2.5"><span className="text-sm text-muted-foreground">Name</span><span className="font-semibold text-sm">{entry.location}</span></div>}
          {entry.latitude != null && entry.longitude != null && <div className="flex justify-between py-2.5"><span className="text-sm text-muted-foreground">Coordinates</span><span className="font-mono text-sm">{entry.latitude.toFixed(5)}, {entry.longitude.toFixed(5)}</span></div>}
          {(entry.city || entry.state) && <div className="flex justify-between py-2.5"><span className="text-sm text-muted-foreground">City / State</span><span className="font-semibold text-sm">{[entry.city, entry.state].filter(Boolean).join(", ")}</span></div>}
          {entry.soilTexture && <div className="flex justify-between py-2.5"><span className="text-sm text-muted-foreground">Soil Texture</span><span className="font-semibold text-sm text-primary">{entry.soilTexture}</span></div>}
        </div>
      ) : (
        <div className="px-5 py-4 text-sm text-muted-foreground italic">No location data — tap + Add to capture GPS.</div>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export function CottonDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { data: entry, isLoading } = useLocalCottonEntry(id);
  const deleteMutation = useDeleteLocalCottonEntry();
  const saveMutation = useSaveLocalCottonEntry();
  const queryClient = useQueryClient();
  const importStartedRef = useRef(false);
  const [notFound, setNotFound] = useState(false);

  // If the entry isn't in local IDB (created on another device), fetch it from server and import
  useEffect(() => {
    if (!isLoading && !entry && id && !importStartedRef.current && !notFound) {
      importStartedRef.current = true;
      Promise.all([
        fetch(`/api/cotton-entries/local/${id}`).then((r) => r.ok ? r.json() : null),
        listProducts(),
        listRatings(),
      ])
        .then(async ([s, products, ratings]: [any, Awaited<ReturnType<typeof listProducts>>, Awaited<ReturnType<typeof listRatings>>]) => {
          if (s?.localId) {
            const normalizedProduct = products.find((product) => product.localId === s.localId);
            const ratingRevisions = Object.fromEntries(
              ratings
                .filter((rating) => rating.productLocalId === s.localId)
                .map((rating) => [rating.metric, rating.updatedAt]),
            );
            await saveCottonEntry({
              localId: s.localId,
              serverId: s.id ?? null,
              serverUpdatedAt: s.updatedAt ?? null,
              normalizedServerUpdatedAt: normalizedProduct?.updatedAt ?? null,
              ratingRevisions,
              syncStatus: "synced",
              crop: s.crop || "cotton",
              company: s.company ?? null,
              varietyName: s.varietyName,
              herbicidePkg: s.herbicidePkg ?? null,
              btTraits: s.btTraits ?? null,
              maturity: s.maturity ?? null,
              earlySeasonVigor: s.earlySeasonVigor ?? null,
              plantHeight: s.plantHeight ?? null,
              plantGrowthHabit: s.plantGrowthHabit ?? null,
              determinacy: s.determinacy ?? null,
              firstFruitingBranch: s.firstFruitingBranch ?? null,
              bollSize: s.bollSize ?? null,
              stormResistance: s.stormResistance ?? null,
              pgrSensitivity: s.pgrSensitivity ?? null,
              ginTurnout: s.ginTurnout ?? null,
              stapleLengthIn: s.stapleLengthIn ?? null,
              stapleLength: s.stapleLength ?? null,
              fiberStrength: s.fiberStrength ?? null,
              micronaire: s.micronaire ?? null,
              fiberUniformity: s.fiberUniformity ?? null,
              loanValuePotential: s.loanValuePotential ?? null,
              bacterialBlightResistance: s.bacterialBlightResistance ?? null,
              fusariumWiltTolerance: s.fusariumWiltTolerance ?? null,
              fusariumWiltRace4Response: s.fusariumWiltRace4Response ?? null,
              verticilliumWiltTolerance: s.verticilliumWiltTolerance ?? null,
              targetSpotTolerance: s.targetSpotTolerance ?? null,
              areolateMildewTolerance: s.areolateMildewTolerance ?? null,
              rootKnotNematode: s.rootKnotNematode ?? null,
              reniformNematode: s.reniformNematode ?? null,
              photoPath: s.photoPath ?? null,
              photoPaths: Array.isArray(s.photoPaths) ? s.photoPaths : [],
              notes: s.notes ?? null,
              location: s.location ?? null,
              latitude: s.latitude ?? null,
              longitude: s.longitude ?? null,
              city: s.city ?? null,
              state: s.state ?? null,
              soilTexture: s.soilTexture ?? null,
              createdAt: s.createdAt ?? new Date().toISOString(),
              updatedAt: s.updatedAt ?? new Date().toISOString(),
            });
            queryClient.invalidateQueries({ queryKey: ["local-cotton-entry", id] });
          } else {
            setNotFound(true);
          }
        })
        .catch(() => setNotFound(true));
    }
  }, [id, entry, isLoading, notFound, queryClient]);

  const handleSaveField = useCallback(
    async (key: keyof CottonEntryLocal, value: any) => {
      if (!entry) return;
      const updated: CottonEntryLocal = {
        ...entry,
        [key]: value === "" || value === 0 ? null : value,
        syncStatus: "pending",
        updatedAt: new Date().toISOString(),
      };
      await saveMutation.mutateAsync(updated);
    },
    [entry, saveMutation],
  );

  const handleSaveMultiple = useCallback(
    async (fields: Partial<CottonEntryLocal>) => {
      if (!entry) return;
      const updated: CottonEntryLocal = {
        ...entry, ...fields, syncStatus: "pending", updatedAt: new Date().toISOString(),
      };
      await saveMutation.mutateAsync(updated);
    },
    [entry, saveMutation],
  );

  const handleDelete = async () => {
    if (!entry) return;
    if (window.confirm("Delete this entry? This cannot be undone.")) {
      await deleteMutation.mutateAsync(entry.localId);
      setLocation("/cotton");
    }
  };

  if (isLoading || (!entry && !notFound)) {
    return <div className="flex items-center justify-center min-h-[60vh]"><div className="animate-pulse text-muted-foreground">Loading…</div></div>;
  }
  if (!entry) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 p-8">
        <p className="text-muted-foreground">Entry not found.</p>
        <Button variant="outline" onClick={() => setLocation("/cotton")}>Back</Button>
      </div>
    );
  }

  const allFields = SECTIONS.flatMap((s) => s.fields);
  const pendingCount = allFields.filter((f) => {
    const v = entry[f.key];
    return v === null || v === undefined || v === "" || v === 0;
  }).length;

  return (
    <div className="flex flex-col min-h-[calc(100vh-96px)] bg-muted/30 pb-20">
      <div className="bg-card border-b p-4 sticky top-24 z-40 flex items-center justify-between">
        <div className="flex items-center gap-2 min-w-0">
          <Button variant="ghost" size="icon" onClick={() => window.history.back()}>
            <ChevronLeft size={20} />
          </Button>
          <div className="min-w-0">
            <h1 className="text-lg font-bold truncate">{entry.varietyName}</h1>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {entry.syncStatus === "pending" ? (
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 font-bold uppercase">Pending sync</span>
              ) : (
                <span className="px-2 py-0.5 rounded bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 font-bold uppercase">Synced</span>
              )}
              {pendingCount > 0 && <span>{pendingCount} field{pendingCount !== 1 ? "s" : ""} not rated</span>}
            </div>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={handleDelete}
          className="text-destructive hover:bg-destructive/10 flex-shrink-0">
          <Trash2 size={18} />
        </Button>
      </div>

      <div className="bg-primary/5 border-b px-6 py-4 flex items-center justify-between">
        <div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-0.5">
            {entry.company ? `${entry.company} · Cotton` : "Cotton Variety"}
          </div>
          <div className="text-2xl font-black tracking-tight">{entry.varietyName}</div>
        </div>
        {entry.maturity && (
          <div className="text-right">
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-0.5">Maturity</div>
            <div className="text-2xl font-black text-primary">{entry.maturity}</div>
          </div>
        )}
      </div>

      <div className="flex-1 p-4 space-y-4 max-w-2xl mx-auto w-full">
        {SECTIONS.map((section) => (
          <div key={section.title} className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b bg-muted/30 flex items-center justify-between">
              <h2 className="font-bold text-sm uppercase tracking-wide text-muted-foreground">{section.title}</h2>
              <span className="text-xs text-muted-foreground">
                {section.fields.filter((f) => { const v = entry[f.key]; return v !== null && v !== undefined && v !== "" && v !== 0; }).length}
                /{section.fields.length}
              </span>
            </div>
            <div className="px-5 divide-y divide-border/40">
              {section.fields.map((def) => (
                <FieldRow key={String(def.key)} def={def} entry={entry} onSave={handleSaveField} />
              ))}
            </div>
          </div>
        ))}

        <LocationSection entry={entry} onSave={handleSaveMultiple} />
      </div>
    </div>
  );
}
