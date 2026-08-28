import { useParams, useLocation } from "wouter";
import { useLocalSoybeanEntry, useDeleteLocalSoybeanEntry, useSaveLocalSoybeanEntry } from "@/hooks/use-local-soybean-entries";
import { useState, useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { saveSoybeanEntry } from "@/lib/db";
import { ChevronLeft, Trash2, Plus, Check, X, Camera, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Rating, SegmentedControl, TraitsSelector, MaturityDial } from "@/components/FormControls";
import { MultiPhotoCapture } from "@/components/MultiPhotoCapture";
import { LocationCapture, type LocationData } from "@/components/LocationCapture";
import { cn } from "@/lib/utils";
import type { SoybeanEntryLocal } from "@/lib/db";

// ─── Option sets ──────────────────────────────────────────────────────────────
const SB_TRAITS = ["XF", "XFS", "E", "ES", "RR", "LL", "VC"];
const SUPPLIERS = [
  { label: "Corn States", value: "Corn States" },
  { label: "GDM", value: "GDM" },
  { label: "Peterson", value: "Peterson" },
  { label: "Greenleaf", value: "Greenleaf" },
];
const PLANT_HEIGHTS = [
  { label: "S", value: "S" }, { label: "MS", value: "MS" },
  { label: "M", value: "M" }, { label: "MT", value: "MT" }, { label: "T", value: "T" },
];
const PLANT_HEIGHT_LABELS: Record<string, string> = { S: "Short", MS: "Med-Short", M: "Medium", MT: "Med-Tall", T: "Tall" };
const PLANT_TYPES = [
  { label: "M", value: "M" }, { label: "MB", value: "MB" },
  { label: "MU", value: "MU" }, { label: "B", value: "B" },
];
const PLANT_TYPE_LABELS: Record<string, string> = { M: "Medium", MB: "Med-Bush", MU: "Med-Upright", B: "Bush" };
const TOLERANCE = [{ label: "NR", value: "NR" }, { label: "R", value: "R" }, { label: "HR", value: "HR" }];
const TOL_LABELS: Record<string, string> = { NR: "Not Recommended", R: "Recommended", HR: "Highly Recommended" };
const EXCLUDER = [{ label: "No", value: "No" }, { label: "Yes", value: "Yes" }];
const GROWTH_HABIT = [{ label: "DET", value: "DET" }, { label: "IND", value: "IND" }];
const GROWTH_HABIT_LABELS: Record<string, string> = { DET: "Determinate", IND: "Indeterminate" };

// ─── Field definitions ────────────────────────────────────────────────────────
type FieldType = "rating" | "segment" | "maturity" | "traits" | "text" | "textarea" | "camera" | "multi-camera";

interface FieldDef {
  key: keyof SoybeanEntryLocal;
  label: string;
  type: FieldType;
  options?: { label: string; value: string }[];
  labelMap?: Record<string, string>;
}

const SECTIONS: { title: string; fields: FieldDef[] }[] = [
  {
    title: "Basic Info",
    fields: [
      { key: "supplier", label: "Supplier", type: "segment", options: SUPPLIERS },
      { key: "maturity", label: "Maturity Group", type: "maturity" },
      { key: "traits", label: "Traits", type: "traits" },
      { key: "plantHeight", label: "Plant Height", type: "segment", options: PLANT_HEIGHTS, labelMap: PLANT_HEIGHT_LABELS },
      { key: "plantType", label: "Plant Type", type: "segment", options: PLANT_TYPES, labelMap: PLANT_TYPE_LABELS },
      { key: "growthHabit", label: "Growth Habit", type: "segment", options: GROWTH_HABIT, labelMap: GROWTH_HABIT_LABELS },
    ],
  },
  {
    title: "Agronomic Traits",
    fields: [
      { key: "standability", label: "Standability", type: "rating" },
      { key: "stressTolerance", label: "Stress Tolerance", type: "rating" },
      { key: "emergence", label: "Emergence", type: "rating" },
    ],
  },
  {
    title: "SCN & PRR",
    fields: [
      { key: "scnSource", label: "SCN Source", type: "text" },
      { key: "prrGene", label: "PRR Gene", type: "text" },
      { key: "prrFieldTolerance", label: "PRR Field Tolerance", type: "rating" },
    ],
  },
  {
    title: "Environment",
    fields: [
      { key: "lowYieldEnv", label: "Low Yield Environment", type: "segment", options: TOLERANCE, labelMap: TOL_LABELS },
      { key: "highYieldEnv", label: "High Yield Environment", type: "segment", options: TOLERANCE, labelMap: TOL_LABELS },
      { key: "excluder", label: "Excluder", type: "segment", options: EXCLUDER },
    ],
  },
  {
    title: "Disease Ratings",
    fields: [
      { key: "ironDeficiencyChlorosis", label: "Iron Deficiency Chlorosis", type: "rating" },
      { key: "brownStemRot", label: "Brown Stem Rot", type: "rating" },
      { key: "suddenDeathSyndrome", label: "Sudden Death Syndrome", type: "rating" },
      { key: "soybeanWhiteMold", label: "Soybean White Mold", type: "rating" },
      { key: "frogeyeLeafSpot", label: "Frogeye Leaf Spot", type: "rating" },
      { key: "southernStemCanker", label: "Southern Stem Canker", type: "rating" },
      { key: "rootKnotNematode", label: "Root Knot Nematode", type: "rating" },
    ],
  },
  {
    title: "Photo & Notes",
    fields: [
      { key: "photoPaths", label: "Field Photos", type: "multi-camera" },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
  },
];

// ─── Inline Field Row ─────────────────────────────────────────────────────────
function FieldRow({ def, entry, onSave }: {
  def: FieldDef;
  entry: SoybeanEntryLocal;
  onSave: (key: keyof SoybeanEntryLocal, value: any) => Promise<void>;
}) {
  const rawValue = entry[def.key];
  const hasValue = rawValue !== null && rawValue !== undefined && rawValue !== "" && rawValue !== 0;

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<any>(rawValue ?? getDefault(def));
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    setSaving(true);
    await onSave(def.key, draft);
    setSaving(false);
    setEditing(false);
  };

  const handleCancel = () => {
    setDraft(rawValue ?? getDefault(def));
    setEditing(false);
  };

  return (
    <div className={cn(
      "border-b border-border/40 last:border-0 py-3 transition-all",
      editing && "bg-muted/30 -mx-5 px-5 rounded-lg border-transparent"
    )}>
      {editing ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">{def.label}</span>
            <div className="flex gap-1">
              <button onClick={handleCancel}
                className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
                <X size={16} />
              </button>
              <button onClick={handleSave} disabled={saving}
                className="p-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50">
                <Check size={16} />
              </button>
            </div>
          </div>
          <EditControl def={def} value={draft} onChange={setDraft} />
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 min-h-[2.5rem]">
          <span className="text-sm text-muted-foreground flex-shrink-0 w-40">{def.label}</span>
          {hasValue ? (
            <button onClick={() => { setDraft(rawValue ?? getDefault(def)); setEditing(true); }}
              className="flex-1 text-right">
              <DisplayValue def={def} value={rawValue} />
            </button>
          ) : (
            <button onClick={() => { setDraft(getDefault(def)); setEditing(true); }}
              className="flex items-center gap-1 text-sm text-primary font-medium hover:text-primary/80 transition-colors ml-auto">
              <Plus size={14} /> Add
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function getDefault(def: FieldDef): any {
  if (def.type === "rating") return 0;
  if (def.type === "maturity") return 3.0;
  if (def.type === "traits") return [];
  return "";
}

function DisplayValue({ def, value }: { def: FieldDef; value: any }) {
  if (def.type === "rating") {
    return (
      <span className="flex gap-0.5 justify-end">
        {Array.from({ length: 5 }).map((_, i) => (
          <span key={i} className={cn("w-3 h-3 rounded-full inline-block", i < Number(value) ? "bg-primary" : "bg-muted")} />
        ))}
        <span className="ml-2 text-sm font-bold tabular-nums">{value}</span>
      </span>
    );
  }
  if (def.type === "maturity") {
    return <span className="text-2xl font-black text-primary tabular-nums">{Number(value).toFixed(1)}</span>;
  }
  if (def.type === "traits") {
    const list: string[] = typeof value === "string" ? value.split(",") : value ?? [];
    return (
      <span className="flex flex-wrap gap-1 justify-end">
        {list.map((t) => (
          <span key={t} className="px-2 py-0.5 rounded-full border bg-card text-xs font-medium">{t}</span>
        ))}
      </span>
    );
  }
  if (def.type === "segment" && def.labelMap) {
    return <span className="font-semibold text-sm">{def.labelMap[value as string] ?? value}</span>;
  }
  if (def.type === "segment") {
    return <span className="font-semibold text-sm">{value}</span>;
  }
  if (def.type === "multi-camera") {
    const count = Array.isArray(value) ? value.length : 0;
    return <span className="flex items-center gap-1 text-sm font-medium text-primary"><Camera size={14} /> {count > 0 ? `${count} photo${count !== 1 ? "s" : ""}` : "No photos"}</span>;
  }
  if (def.type === "textarea") {
    return <span className="text-sm text-foreground text-right line-clamp-2 max-w-xs">{value}</span>;
  }
  return <span className="font-semibold text-sm">{String(value)}</span>;
}

function EditControl({ def, value, onChange }: { def: FieldDef; value: any; onChange: (v: any) => void }) {
  if (def.type === "rating") return <Rating value={value || 0} onChange={onChange} />;
  if (def.type === "maturity") return <MaturityDial value={value ?? 3.0} onChange={onChange} />;
  if (def.type === "traits") {
    const arr: string[] = typeof value === "string" ? value.split(",").filter(Boolean) : value ?? [];
    return <TraitsSelector options={SB_TRAITS} value={arr} onChange={(v) => onChange(v.join(","))} />;
  }
  if (def.type === "segment" && def.options) {
    return <SegmentedControl options={def.options} value={value || ""} onChange={onChange} />;
  }
  if (def.type === "multi-camera") return <MultiPhotoCapture value={Array.isArray(value) ? value : []} onChange={onChange} />;
  if (def.type === "textarea") {
    return (
      <Textarea value={value || ""} onChange={(e) => onChange(e.target.value)}
        className="min-h-[100px] text-base" placeholder="Add notes..." autoFocus />
    );
  }
  return <Input value={value || ""} onChange={(e) => onChange(e.target.value)} className="h-11 text-base" autoFocus />;
}

// ─── Location & Soil section ─────────────────────────────────────────────────
function LocationSection({
  entry,
  onSave,
}: {
  entry: SoybeanEntryLocal;
  onSave: (fields: Partial<SoybeanEntryLocal>) => Promise<void>;
}) {
  const hasData = !!(
    entry.location || entry.latitude != null || entry.city || entry.soilTexture
  );
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Partial<LocationData>>({
    location: entry.location || "",
    latitude: entry.latitude ?? null,
    longitude: entry.longitude ?? null,
    city: entry.city || "",
    state: entry.state || "",
    soilTexture: entry.soilTexture || "",
  });

  useEffect(() => {
    if (!editing) {
      setDraft({
        location: entry.location || "",
        latitude: entry.latitude ?? null,
        longitude: entry.longitude ?? null,
        city: entry.city || "",
        state: entry.state || "",
        soilTexture: entry.soilTexture || "",
      });
    }
  }, [entry, editing]);

  const handleSave = async () => {
    setSaving(true);
    await onSave({
      location: draft.location || null,
      latitude: draft.latitude ?? null,
      longitude: draft.longitude ?? null,
      city: draft.city || null,
      state: draft.state || null,
      soilTexture: draft.soilTexture || null,
    });
    setSaving(false);
    setEditing(false);
  };

  return (
    <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
      <div className="px-5 py-3 border-b bg-muted/30 flex items-center justify-between">
        <h2 className="font-bold text-sm uppercase tracking-wide text-muted-foreground">
          Location & Soil
        </h2>
        {!editing && (
          <button
            onClick={() => setEditing(true)}
            className="text-xs text-primary font-semibold hover:text-primary/80 transition-colors"
          >
            {hasData ? "Edit" : "+ Add"}
          </button>
        )}
      </div>

      {editing ? (
        <div className="p-5 space-y-4">
          <LocationCapture value={draft} onChange={setDraft} />
          <div className="flex gap-2 justify-end pt-2 border-t">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEditing(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving} className="gap-2">
              {saving ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Check size={14} />
              )}
              Save
            </Button>
          </div>
        </div>
      ) : hasData ? (
        <div className="px-5 py-3 space-y-0 divide-y divide-border/40">
          {entry.location && (
            <div className="flex justify-between py-2.5">
              <span className="text-sm text-muted-foreground">Name</span>
              <span className="font-semibold text-sm">{entry.location}</span>
            </div>
          )}
          {entry.latitude != null && entry.longitude != null && (
            <div className="flex justify-between py-2.5">
              <span className="text-sm text-muted-foreground">Coordinates</span>
              <span className="font-mono text-sm">
                {entry.latitude.toFixed(5)}, {entry.longitude.toFixed(5)}
              </span>
            </div>
          )}
          {(entry.city || entry.state) && (
            <div className="flex justify-between py-2.5">
              <span className="text-sm text-muted-foreground">City / State</span>
              <span className="font-semibold text-sm">
                {[entry.city, entry.state].filter(Boolean).join(", ")}
              </span>
            </div>
          )}
          {entry.soilTexture && (
            <div className="flex justify-between py-2.5">
              <span className="text-sm text-muted-foreground">Soil Texture</span>
              <span className="font-semibold text-sm text-primary">
                {entry.soilTexture}
              </span>
            </div>
          )}
        </div>
      ) : (
        <div className="px-5 py-4 text-sm text-muted-foreground italic">
          No location data — tap + Add to capture GPS.
        </div>
      )}
    </div>
  );
}

// ─── Main page ────────────────────────────────────────────────────────────────
export function SoybeanDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { data: entry, isLoading } = useLocalSoybeanEntry(id);
  const deleteMutation = useDeleteLocalSoybeanEntry();
  const saveMutation = useSaveLocalSoybeanEntry();
  const queryClient = useQueryClient();
  const importStartedRef = useRef(false);
  const [notFound, setNotFound] = useState(false);

  // If the entry isn't in local IDB (created on another device), fetch it from server and import
  useEffect(() => {
    if (!isLoading && !entry && id && !importStartedRef.current && !notFound) {
      importStartedRef.current = true;
      fetch(`/api/soybean-entries/local/${id}`)
        .then((r) => r.ok ? r.json() : null)
        .then(async (s: any) => {
          if (s?.localId) {
            await saveSoybeanEntry({
              localId: s.localId,
              serverId: s.id ?? null,
              serverUpdatedAt: s.updatedAt ?? null,
              syncStatus: "synced",
              crop: s.crop || "soybean",
              supplier: s.supplier ?? null,
              varietyName: s.varietyName,
              maturity: s.maturity ?? null,
              traits: s.traits ?? null,
              plantHeight: s.plantHeight ?? null,
              plantType: s.plantType ?? null,
              standability: s.standability ?? null,
              stressTolerance: s.stressTolerance ?? null,
              scnSource: s.scnSource ?? null,
              prrGene: s.prrGene ?? null,
              prrFieldTolerance: s.prrFieldTolerance ?? null,
              emergence: s.emergence ?? null,
              lowYieldEnv: s.lowYieldEnv ?? null,
              highYieldEnv: s.highYieldEnv ?? null,
              ironDeficiencyChlorosis: s.ironDeficiencyChlorosis ?? null,
              brownStemRot: s.brownStemRot ?? null,
              suddenDeathSyndrome: s.suddenDeathSyndrome ?? null,
              soybeanWhiteMold: s.soybeanWhiteMold ?? null,
              frogeyeLeafSpot: s.frogeyeLeafSpot ?? null,
              southernStemCanker: s.southernStemCanker ?? null,
              rootKnotNematode: s.rootKnotNematode ?? null,
              excluder: s.excluder ?? null,
              growthHabit: s.growthHabit ?? null,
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
            queryClient.invalidateQueries({ queryKey: ["local-soybean-entry", id] });
          } else {
            setNotFound(true);
          }
        })
        .catch(() => setNotFound(true));
    }
  }, [id, entry, isLoading, notFound, queryClient]);

  const handleSaveField = useCallback(
    async (key: keyof SoybeanEntryLocal, value: any) => {
      if (!entry) return;
      const updated: SoybeanEntryLocal = {
        ...entry,
        [key]: value === "" || value === 0 ? null : value,
        syncStatus: "pending",
        updatedAt: new Date().toISOString(),
      };
      await saveMutation.mutateAsync(updated);
    },
    [entry, saveMutation]
  );

  const handleSaveMultiple = useCallback(
    async (fields: Partial<SoybeanEntryLocal>) => {
      if (!entry) return;
      const updated: SoybeanEntryLocal = {
        ...entry,
        ...fields,
        syncStatus: "pending",
        updatedAt: new Date().toISOString(),
      };
      await saveMutation.mutateAsync(updated);
    },
    [entry, saveMutation]
  );

  const handleDelete = async () => {
    if (!entry) return;
    if (window.confirm("Delete this entry? This cannot be undone.")) {
      await deleteMutation.mutateAsync(entry.localId);
      setLocation("/soybeans");
    }
  };

  if (isLoading) {
    return <div className="flex items-center justify-center min-h-[60vh]"><div className="animate-pulse text-muted-foreground">Loading...</div></div>;
  }

  if (!entry && !notFound) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-pulse text-muted-foreground">Loading from server…</div>
      </div>
    );
  }

  if (!entry) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 p-8">
        <p className="text-muted-foreground">Entry not found.</p>
        <Button variant="outline" onClick={() => setLocation("/soybeans")}>Back</Button>
      </div>
    );
  }

  const pendingCount = SECTIONS.flatMap((s) => s.fields).filter((f) => {
    const v = entry[f.key];
    return v === null || v === undefined || v === "" || v === 0;
  }).length;

  return (
    <div className="flex flex-col min-h-[calc(100vh-96px)] bg-muted/30 pb-20">
      {/* Header */}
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
              {pendingCount > 0 && (
                <span>{pendingCount} field{pendingCount !== 1 ? "s" : ""} not rated</span>
              )}
            </div>
          </div>
        </div>
        <Button variant="ghost" size="icon" onClick={handleDelete}
          className="text-destructive hover:bg-destructive/10 flex-shrink-0">
          <Trash2 size={18} />
        </Button>
      </div>

      {/* Banner */}
      <div className="bg-primary/5 border-b px-6 py-4 flex items-center justify-between">
        <div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-0.5">
            {entry.supplier ? `${entry.supplier} · Soybean` : "Soybean Variety"}
          </div>
          <div className="text-2xl font-black tracking-tight">{entry.varietyName}</div>
        </div>
        {entry.maturity != null && (
          <div className="text-right">
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-0.5">Maturity</div>
            <div className="text-4xl font-black text-primary tabular-nums">{Number(entry.maturity).toFixed(1)}</div>
          </div>
        )}
      </div>

      {/* Sections */}
      <div className="flex-1 p-4 space-y-4 max-w-2xl mx-auto w-full">
        {SECTIONS.map((section) => (
          <div key={section.title} className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b bg-muted/30 flex items-center justify-between">
              <h2 className="font-bold text-sm uppercase tracking-wide text-muted-foreground">{section.title}</h2>
              <span className="text-xs text-muted-foreground">
                {section.fields.filter((f) => {
                  const v = entry[f.key];
                  return v !== null && v !== undefined && v !== "" && v !== 0;
                }).length}/{section.fields.length}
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
