import { useParams, useLocation } from "wouter";
import { useLocalEntry, useDeleteLocalEntry, useSaveLocalEntry } from "@/hooks/use-local-entries";
import { useState, useCallback, useEffect, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { saveCornEntry } from "@/lib/db";
import { ChevronLeft, Trash2, Plus, Check, X, Camera, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Rating, SegmentedControl, TraitsSelector, RMDial } from "@/components/FormControls";
import { MultiPhotoCapture } from "@/components/MultiPhotoCapture";
import { LocationCapture, type LocationData } from "@/components/LocationCapture";
import { cn } from "@/lib/utils";
import type { CornEntryLocal } from "@/lib/db";

// ─── Option sets (match CornForm) ────────────────────────────────────────────
const CORN_SUPPLIERS = [
  { label: "Corn States", value: "Corn States" },
  { label: "Thurston", value: "Thurston Genetics" },
  { label: "GDM", value: "GDM" },
  { label: "Peterson", value: "Peterson" },
  { label: "Greenleaf", value: "Greenleaf" },
  { label: "IFSI", value: "IFSI" },
];
const TRAITS = ["Conv","RR","LL","LRE","PCE","T","VT2P","VT4P","SS","SSP","DS","V","DV","AA","GT/LL","Q","Vorceed"];
const HEIGHTS = [{ label:"S", value:"S" },{ label:"M", value:"M" },{ label:"MT", value:"MT" },{ label:"T", value:"T" }];
const EAR_HEIGHTS = [{ label:"L", value:"L" },{ label:"M", value:"M" },{ label:"MT", value:"MT" },{ label:"T", value:"T" }];
const EAR_FLEX = [{ label:"D", value:"D" },{ label:"F", value:"F" },{ label:"SF", value:"SF" },{ label:"SD", value:"SD" }];
const TOLERANCE = [{ label:"NR", value:"NR" },{ label:"R", value:"R" },{ label:"HR", value:"HR" }];

// ─── Label maps ───────────────────────────────────────────────────────────────
const HEIGHT_LABELS: Record<string,string> = { S:"Short", M:"Medium", MT:"Med-Tall", T:"Tall" };
const EAR_HEIGHT_LABELS: Record<string,string> = { L:"Low", M:"Medium", MT:"Med-Tall", T:"High" };
const EAR_FLEX_LABELS: Record<string,string> = { D:"Determinate", F:"Flex", SF:"Semi-Flex", SD:"Semi-Det" };
const TOL_LABELS: Record<string,string> = { NR:"Not Recommended", R:"Recommended", HR:"Highly Recommended" };

type FieldType = "rating" | "segment" | "rm" | "traits" | "text" | "textarea" | "camera" | "multi-camera";

interface FieldDef {
  key: keyof CornEntryLocal;
  label: string;
  type: FieldType;
  options?: { label: string; value: string }[];
  labelMap?: Record<string, string>;
  min?: number;
  max?: number;
}

// ─── All field definitions in section groups ───────────────────────────────
const SECTIONS: { title: string; fields: FieldDef[] }[] = [
  {
    title: "Basic Info",
    fields: [
      { key: "supplier", label: "Supplier", type: "segment", options: CORN_SUPPLIERS },
      { key: "rm", label: "Relative Maturity (RM)", type: "rm", min: 78, max: 122 },
      { key: "traits", label: "Traits", type: "traits" },
      { key: "plantHeight", label: "Plant Height", type: "segment", options: HEIGHTS, labelMap: HEIGHT_LABELS },
      { key: "earHeight", label: "Ear Height", type: "segment", options: EAR_HEIGHTS, labelMap: EAR_HEIGHT_LABELS },
      { key: "earFlex", label: "Ear Flex", type: "segment", options: EAR_FLEX, labelMap: EAR_FLEX_LABELS },
    ],
  },
  {
    title: "Agronomic Traits",
    fields: [
      { key: "emergence", label: "Emergence", type: "rating" },
      { key: "earlyVigor", label: "Early Season Vigor", type: "rating" },
      { key: "rootRating", label: "Root Rating", type: "rating" },
      { key: "stalkRating", label: "Stalk Rating", type: "rating" },
      { key: "staygreen", label: "Staygreen", type: "rating" },
      { key: "testWeight", label: "Test Weight", type: "rating" },
      { key: "droughtTolerance", label: "Drought Tolerance", type: "rating" },
      { key: "drydown", label: "Drydown", type: "rating" },
    ],
  },
  {
    title: "Disease Ratings",
    fields: [
      { key: "dualPurpose", label: "Dual Purpose", type: "segment", options: TOLERANCE, labelMap: TOL_LABELS },
      { key: "greensnap", label: "Greensnap", type: "rating" },
      { key: "gossWilt", label: "Goss's Wilt", type: "rating" },
      { key: "grayLeafSpot", label: "Gray Leaf Spot", type: "rating" },
      { key: "anthracnose", label: "Anthracnose", type: "rating" },
      { key: "nclb", label: "NCLB", type: "rating" },
      { key: "southernRust", label: "Southern Rust", type: "rating" },
      { key: "tarSpot", label: "Tar Spot", type: "rating" },
    ],
  },
  {
    title: "Harvest & Environment",
    fields: [
      { key: "earlyHarvest", label: "Early Harvest", type: "segment", options: TOLERANCE, labelMap: TOL_LABELS },
      { key: "lateHarvest", label: "Late Harvest", type: "segment", options: TOLERANCE, labelMap: TOL_LABELS },
      { key: "highYieldEnv", label: "High Yield Environment", type: "segment", options: TOLERANCE, labelMap: TOL_LABELS },
      { key: "lowYieldEnv", label: "Low Yield Environment", type: "segment", options: TOLERANCE, labelMap: TOL_LABELS },
      { key: "highPhTolerance", label: "High pH Tolerance", type: "segment", options: TOLERANCE, labelMap: TOL_LABELS },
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
function FieldRow({
  def,
  entry,
  onSave,
}: {
  def: FieldDef;
  entry: CornEntryLocal;
  onSave: (key: keyof CornEntryLocal, value: any) => Promise<void>;
}) {
  const rawValue = entry[def.key];
  const hasValue =
    rawValue !== null &&
    rawValue !== undefined &&
    rawValue !== "" &&
    rawValue !== 0;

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

  const handleStartEdit = () => {
    setDraft(rawValue ?? getDefault(def));
    setEditing(true);
  };

  return (
    <div
      data-testid={`field-row-${String(def.key)}`}
      className={cn(
        "border-b border-border/40 last:border-0 py-3 transition-all",
        editing && "bg-muted/30 -mx-5 px-5 rounded-lg border-transparent"
      )}
    >
      {editing ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-foreground">{def.label}</span>
            <div className="flex gap-1">
              <button
                onClick={handleCancel}
                className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                aria-label="Cancel"
              >
                <X size={16} />
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="p-1.5 rounded-md bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-50"
                aria-label="Save"
              >
                <Check size={16} />
              </button>
            </div>
          </div>
          <EditControl def={def} value={draft} onChange={setDraft} />
        </div>
      ) : (
        <div className="flex items-center justify-between gap-3 min-h-[2.5rem]">
          <span className="text-sm text-muted-foreground flex-shrink-0 w-36">{def.label}</span>
          {hasValue ? (
            <button
              onClick={handleStartEdit}
              className="flex-1 text-right group"
              aria-label={`Edit ${def.label}`}
            >
              <DisplayValue def={def} value={rawValue} />
            </button>
          ) : (
            <button
              onClick={handleStartEdit}
              data-testid={`add-${String(def.key)}`}
              className="flex items-center gap-1 text-sm text-primary font-medium hover:text-primary/80 transition-colors ml-auto"
            >
              <Plus size={14} />
              Add
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function getDefault(def: FieldDef): any {
  if (def.type === "rating") return 0;
  if (def.type === "rm") return def.min ?? 78;
  if (def.type === "traits") return [];
  return "";
}

function DisplayValue({ def, value }: { def: FieldDef; value: any }) {
  if (def.type === "rating") {
    return (
      <span className="flex gap-0.5 justify-end">
        {Array.from({ length: 5 }).map((_, i) => (
          <span
            key={i}
            className={cn(
              "w-3 h-3 rounded-full inline-block",
              i < Number(value) ? "bg-primary" : "bg-muted"
            )}
          />
        ))}
        <span className="ml-2 text-sm font-bold tabular-nums">{value}</span>
      </span>
    );
  }
  if (def.type === "rm") {
    return <span className="text-2xl font-black text-primary tabular-nums">{value}</span>;
  }
  if (def.type === "traits") {
    const list: string[] = typeof value === "string" ? value.split(",") : value ?? [];
    return (
      <span className="flex flex-wrap gap-1 justify-end">
        {list.map((t) => (
          <span key={t} className="px-2 py-0.5 rounded-full border bg-card text-xs font-medium">
            {t}
          </span>
        ))}
      </span>
    );
  }
  if (def.type === "segment" && def.labelMap) {
    return <span className="font-semibold text-sm">{def.labelMap[value as string] ?? value}</span>;
  }
  if (def.type === "multi-camera") {
    const count = Array.isArray(value) ? value.length : 0;
    return (
      <span className="flex items-center gap-1 text-sm font-medium text-primary">
        <Camera size={14} /> {count > 0 ? `${count} photo${count !== 1 ? "s" : ""}` : "No photos"}
      </span>
    );
  }
  if (def.type === "textarea") {
    return (
      <span className="text-sm text-foreground text-right line-clamp-2 max-w-xs">{value}</span>
    );
  }
  return <span className="font-semibold text-sm">{String(value)}</span>;
}

function EditControl({
  def,
  value,
  onChange,
}: {
  def: FieldDef;
  value: any;
  onChange: (v: any) => void;
}) {
  if (def.type === "rating") {
    return <Rating value={value || 0} onChange={onChange} />;
  }
  if (def.type === "rm") {
    return <RMDial value={value || (def.min ?? 78)} onChange={onChange} min={def.min} max={def.max} />;
  }
  if (def.type === "traits") {
    const arr: string[] = typeof value === "string" ? value.split(",").filter(Boolean) : value ?? [];
    return (
      <TraitsSelector
        options={TRAITS}
        value={arr}
        onChange={(v) => onChange(v.join(","))}
      />
    );
  }
  if (def.type === "segment" && def.options) {
    return <SegmentedControl options={def.options} value={value || ""} onChange={onChange} />;
  }
  if (def.type === "multi-camera") {
    return <MultiPhotoCapture value={Array.isArray(value) ? value : []} onChange={onChange} />;
  }
  if (def.type === "textarea") {
    return (
      <Textarea
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
        className="min-h-[100px] text-base"
        placeholder="Add notes..."
        autoFocus
      />
    );
  }
  return (
    <Input
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
      className="h-11 text-base"
      autoFocus
    />
  );
}

// ─── Location & Soil section ─────────────────────────────────────────────────
function LocationSection({
  entry,
  onSave,
}: {
  entry: CornEntryLocal;
  onSave: (fields: Partial<CornEntryLocal>) => Promise<void>;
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
export function EntryDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { data: entry, isLoading } = useLocalEntry(id);
  const deleteMutation = useDeleteLocalEntry();
  const saveMutation = useSaveLocalEntry();
  const queryClient = useQueryClient();
  const importStartedRef = useRef(false);
  const [notFound, setNotFound] = useState(false);

  // If the entry isn't in local IDB (created on another device), fetch it from server and import
  useEffect(() => {
    if (!isLoading && !entry && id && !importStartedRef.current && !notFound) {
      importStartedRef.current = true;
      fetch(`/api/corn-entries/local/${id}`)
        .then((r) => r.ok ? r.json() : null)
        .then(async (s: any) => {
          if (s?.localId) {
            await saveCornEntry({
              localId: s.localId,
              serverId: s.id ?? null,
              serverUpdatedAt: s.updatedAt ?? null,
              syncStatus: "synced",
              crop: s.crop || "corn",
              supplier: s.supplier ?? null,
              hybridName: s.hybridName,
              traits: s.traits ?? null,
              rm: s.rm ?? null,
              plantHeight: s.plantHeight ?? null,
              earHeight: s.earHeight ?? null,
              earFlex: s.earFlex ?? null,
              emergence: s.emergence ?? null,
              earlyVigor: s.earlyVigor ?? null,
              rootRating: s.rootRating ?? null,
              stalkRating: s.stalkRating ?? null,
              staygreen: s.staygreen ?? null,
              testWeight: s.testWeight ?? null,
              droughtTolerance: s.droughtTolerance ?? null,
              drydown: s.drydown ?? null,
              dualPurpose: s.dualPurpose ?? null,
              greensnap: s.greensnap ?? null,
              gossWilt: s.gossWilt ?? null,
              grayLeafSpot: s.grayLeafSpot ?? null,
              anthracnose: s.anthracnose ?? null,
              nclb: s.nclb ?? null,
              southernRust: s.southernRust ?? null,
              tarSpot: s.tarSpot ?? null,
              earlyHarvest: s.earlyHarvest ?? null,
              lateHarvest: s.lateHarvest ?? null,
              highYieldEnv: s.highYieldEnv ?? null,
              lowYieldEnv: s.lowYieldEnv ?? null,
              highPhTolerance: s.highPhTolerance ?? null,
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
            queryClient.invalidateQueries({ queryKey: ["local-entry", id] });
          } else {
            setNotFound(true);
          }
        })
        .catch(() => setNotFound(true));
    }
  }, [id, entry, isLoading, notFound, queryClient]);

  const handleSaveField = useCallback(
    async (key: keyof CornEntryLocal, value: any) => {
      if (!entry) return;
      const updated: CornEntryLocal = {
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
    async (fields: Partial<CornEntryLocal>) => {
      if (!entry) return;
      const updated: CornEntryLocal = {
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
      setLocation("/");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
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
        <Button variant="outline" onClick={() => setLocation("/")}>Back to Dashboard</Button>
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
            <h1 className="text-lg font-bold truncate">{entry.hybridName}</h1>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              {entry.syncStatus === "pending" ? (
                <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 font-bold uppercase">
                  Pending sync
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 font-bold uppercase">
                  Synced
                </span>
              )}
              {pendingCount > 0 && (
                <span className="text-muted-foreground">{pendingCount} field{pendingCount !== 1 ? "s" : ""} not rated</span>
              )}
            </div>
          </div>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleDelete}
          className="text-destructive hover:bg-destructive/10 flex-shrink-0"
          data-testid="delete-entry"
        >
          <Trash2 size={18} />
        </Button>
      </div>

      {/* Hybrid name banner */}
      <div className="bg-primary/5 border-b px-6 py-4 flex items-center justify-between">
        <div>
          <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-0.5">Corn Hybrid</div>
          <div className="text-2xl font-black tracking-tight">{entry.hybridName}</div>
        </div>
        {entry.rm ? (
          <div className="text-right">
            <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mb-0.5">RM</div>
            <div className="text-4xl font-black text-primary tabular-nums">{entry.rm}</div>
          </div>
        ) : null}
      </div>

      {/* Sections */}
      <div className="flex-1 p-4 space-y-4 max-w-2xl mx-auto w-full">
        {SECTIONS.map((section) => (
          <div key={section.title} className="bg-card rounded-xl border shadow-sm overflow-hidden">
            <div className="px-5 py-3 border-b bg-muted/30 flex items-center justify-between">
              <h2 className="font-bold text-sm uppercase tracking-wide text-muted-foreground">
                {section.title}
              </h2>
              <span className="text-xs text-muted-foreground">
                {section.fields.filter((f) => {
                  const v = entry[f.key];
                  return v !== null && v !== undefined && v !== "" && v !== 0;
                }).length}
                /{section.fields.length}
              </span>
            </div>
            <div className="px-5 divide-y divide-border/40">
              {section.fields.map((def) => (
                <FieldRow
                  key={String(def.key)}
                  def={def}
                  entry={entry}
                  onSave={handleSaveField}
                />
              ))}
            </div>
          </div>
        ))}

        <LocationSection entry={entry} onSave={handleSaveMultiple} />
      </div>
    </div>
  );
}
