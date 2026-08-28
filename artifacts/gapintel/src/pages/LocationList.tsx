import { useMemo, useState } from "react";
import { Link, useParams } from "wouter";
import { CalendarDays, CheckCircle2, ChevronRight, MapPin, Plus, Search } from "lucide-react";
import { useListCornEntries, useListSoybeanEntries } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocalLocations, type LocationCrop, type LocationLocal } from "@/hooks/use-local-locations";
import { useLocalPendingEntries } from "@/hooks/use-local-entries";
import { useLocalPendingSoybeanEntries } from "@/hooks/use-local-soybean-entries";
import { usePendingSyncDeletions } from "@/hooks/use-sync-deletions";
import cornIcon from "@assets/Corn_1787870391481.png";
import soybeanIcon from "@assets/Soybean_1787870391484.png";

type LocationStatus = LocationLocal["syncStatus"];

type LocationCardModel = {
  id: string;
  name: string;
  brand: string;
  createdAt: string;
  productCount: number;
  completedCount: number;
  status: LocationStatus;
};

const statusLabel: Record<LocationStatus, string> = {
  local_only: "Offline only",
  pending: "Pending",
  synced: "Synced",
  failed: "Sync error",
};

const statusClass: Record<LocationStatus, string> = {
  local_only: "bg-slate-100 text-slate-700",
  pending: "bg-amber-100 text-amber-800",
  synced: "bg-emerald-100 text-emerald-800",
  failed: "bg-red-100 text-red-700",
};

function hasObservationData(entry: Record<string, unknown>) {
  const ignored = new Set([
    "id",
    "localId",
    "crop",
    "supplier",
    "company",
    "hybridName",
    "varietyName",
    "traits",
    "rm",
    "maturity",
    "location",
    "latitude",
    "longitude",
    "city",
    "state",
    "soilTexture",
    "createdAt",
    "updatedAt",
    "syncStatus",
    "serverId",
  ]);
  return Object.entries(entry).some(([key, value]) => {
    if (ignored.has(key)) return false;
    if (Array.isArray(value)) return value.length > 0;
    return value !== null && value !== undefined && value !== "" && value !== 0;
  });
}

export function LocationList() {
  const params = useParams<{ crop: string }>();
  const crop: LocationCrop = params.crop === "soybean" ? "soybean" : "corn";
  const [search, setSearch] = useState("");
  const { data: localLocations = [], isLoading: locationsLoading } = useLocalLocations(crop);
  const { data: cornServer = [], isLoading: cornLoading } = useListCornEntries();
  const { data: soybeanServer = [], isLoading: soybeanLoading } = useListSoybeanEntries();
  const { data: cornPending = [] } = useLocalPendingEntries();
  const { data: soybeanPending = [] } = useLocalPendingSoybeanEntries();
  const pendingDeletions = usePendingSyncDeletions();

  const icon = crop === "corn" ? cornIcon : soybeanIcon;
  const cropLabel = crop === "corn" ? "Corn" : "Soybean";
  const serverEntries: Record<string, any>[] = (crop === "corn" ? cornServer : soybeanServer)
    .filter((entry) => !pendingDeletions.has(`${crop}:${entry.localId}`));
  const pendingEntries: Record<string, any>[] = crop === "corn" ? cornPending : soybeanPending;
  const isLoading = locationsLoading || (crop === "corn" ? cornLoading : soybeanLoading);

  const locations = useMemo(() => {
    const cards = new Map<string, LocationCardModel>();
    const idsByName = new Map<string, string>();

    for (const location of localLocations) {
      cards.set(location.localId, {
        id: location.localId,
        name: location.locationName,
        brand: location.brandSupplierName,
        createdAt: location.createdAt,
        productCount: 0,
        completedCount: 0,
        status: location.syncStatus,
      });
      idsByName.set(location.locationName.trim().toLowerCase(), location.localId);
    }

    const serverIds = new Set(serverEntries.map((entry) => entry.localId).filter(Boolean));
    const allEntries = [
      ...pendingEntries.filter((entry) => !serverIds.has(entry.localId)),
      ...serverEntries,
    ];

    for (const entry of allEntries) {
      const name = String(entry.location || "Unassigned location").trim();
      const nameKey = name.toLowerCase();
      const stableLocationId = typeof entry.locationLocalId === "string" ? entry.locationLocalId : null;
      const cardId = stableLocationId && cards.has(stableLocationId)
        ? stableLocationId
        : idsByName.get(nameKey);
      const existing = cardId ? cards.get(cardId) : undefined;
      const entryStatus: LocationStatus = entry.syncStatus === "pending" ? "pending" : "synced";
      const brand = String(entry.supplier || entry.company || "No brand listed");
      const createdAt = String(entry.createdAt || new Date().toISOString());

      if (existing) {
        existing.productCount += 1;
        if (hasObservationData(entry)) existing.completedCount += 1;
        if (entryStatus === "pending" && existing.status === "synced") existing.status = "pending";
      } else {
        const legacyId = `legacy-${encodeURIComponent(name)}`;
        cards.set(legacyId, {
          id: legacyId,
          name,
          brand,
          createdAt,
          productCount: 1,
          completedCount: hasObservationData(entry) ? 1 : 0,
          status: entryStatus,
        });
        idsByName.set(nameKey, legacyId);
      }
    }

    return Array.from(cards.values())
      .filter(
        (location) =>
          location.name.toLowerCase().includes(search.toLowerCase()) ||
          location.brand.toLowerCase().includes(search.toLowerCase()),
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [localLocations, pendingEntries, search, serverEntries]);

  return (
    <div className="min-h-[calc(100vh-96px)] bg-muted/30 pb-28">
      <section className="sticky top-24 z-40 border-b bg-card/95 px-4 py-4 backdrop-blur">
        <div className="mx-auto max-w-3xl">
          <div className="mb-4 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-muted">
                <img src={icon} alt="" className="h-9 w-9 object-contain" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">{cropLabel}</p>
                <h1 className="text-2xl font-black tracking-tight">Field locations</h1>
              </div>
            </div>
            <Link href={`/locations/${crop}/new`}>
              <Button className="hidden gap-2 sm:flex">
                <Plus size={18} />
                New location
              </Button>
            </Link>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search locations or brands"
              className="h-12 rounded-xl bg-muted/60 pl-10 text-base"
            />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-3xl px-4 py-5">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-36 animate-pulse rounded-2xl border bg-card" />
            ))}
          </div>
        ) : locations.length === 0 ? (
          <div className="flex flex-col items-center px-4 py-20 text-center">
            <div className="mb-5 flex h-24 w-24 items-center justify-center rounded-3xl bg-primary/10">
              <img src={icon} alt="" className="h-16 w-16 object-contain" />
            </div>
            <h2 className="text-2xl font-bold">No {cropLabel.toLowerCase()} locations yet</h2>
            <p className="mt-2 max-w-sm text-muted-foreground">
              Create a location first, then add or import product records for that field.
            </p>
            <Link href={`/locations/${crop}/new`}>
              <Button className="mt-6 h-12 gap-2 px-6">
                <Plus size={20} />
                Add first location
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {locations.map((location) => (
              <Link key={location.id} href={`/locations/${crop}/${location.id}`}>
                <article className="group rounded-2xl border bg-card p-4 shadow-sm transition-all hover:border-primary/50 hover:shadow-md">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <MapPin className="shrink-0 text-primary" size={18} />
                        <h2 className="truncate text-lg font-bold">{location.name}</h2>
                      </div>
                      <p className="mt-1 truncate pl-6 text-sm font-medium text-muted-foreground">{location.brand}</p>
                    </div>
                    <ChevronRight className="mt-1 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" size={20} />
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-3 border-t pt-4 sm:grid-cols-4">
                    <div>
                      <p className="text-xl font-black text-primary">{location.productCount}</p>
                      <p className="text-xs text-muted-foreground">Products</p>
                    </div>
                    <div>
                      <p className="flex items-center gap-1 text-xl font-black">
                        {location.completedCount}
                        <CheckCircle2 size={15} className="text-emerald-600" />
                      </p>
                      <p className="text-xs text-muted-foreground">Started</p>
                    </div>
                    <div className="col-span-2 flex items-end justify-between gap-3 sm:col-span-1 sm:block">
                      <p className="flex items-center gap-1.5 text-sm font-semibold">
                        <CalendarDays size={14} />
                        {new Date(location.createdAt).toLocaleDateString()}
                      </p>
                      <p className="text-xs text-muted-foreground">Created</p>
                    </div>
                    <div className="col-span-2 flex justify-end sm:col-span-1 sm:items-start">
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusClass[location.status]}`}>
                        {statusLabel[location.status]}
                      </span>
                    </div>
                  </div>
                </article>
              </Link>
            ))}
          </div>
        )}
      </div>

      <Link href={`/locations/${crop}/new`}>
        <Button
          size="icon"
          aria-label={`Add ${cropLabel} location`}
          className="fixed bottom-6 right-6 z-50 h-16 w-16 rounded-full shadow-xl shadow-primary/25 sm:hidden"
        >
          <Plus size={28} />
        </Button>
      </Link>
    </div>
  );
}