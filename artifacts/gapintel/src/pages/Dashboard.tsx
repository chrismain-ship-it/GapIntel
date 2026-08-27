import { Link, useLocation } from "wouter";
import { Plus, RefreshCcw, Search, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocalPendingEntries, useMarkSynced } from "@/hooks/use-local-entries";
import {
  useListCornEntries,
  useListSoybeanEntries,
  useListCottonEntries,
  useSyncCornEntries,
  getListCornEntriesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import cornIcon from "@assets/Corn_1787870391481.png";
import soybeanIcon from "@assets/Soybean_1787870391484.png";
import cottonIcon from "@assets/Cotton_1787870391481.png";

export function Dashboard() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  // Server data — shared across all users
  const { data: serverEntries = [], isLoading } = useListCornEntries();
  const { data: soybeanServerEntries = [] } = useListSoybeanEntries();
  const { data: cottonServerEntries = [] } = useListCottonEntries();

  // Local pending — offline writes not yet on the server
  const { data: pendingEntries = [] } = useLocalPendingEntries();
  const syncMutation = useSyncCornEntries();
  const markSynced = useMarkSynced();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [activeCrop, setActiveCrop] = useState("corn");

  // Which pending entries are NOT yet on the server (truly offline-only)
  const serverLocalIds = useMemo(
    () => new Set(serverEntries.map((e) => e.localId).filter(Boolean) as string[]),
    [serverEntries]
  );
  const localOnlyPending = useMemo(
    () => pendingEntries.filter((e) => !serverLocalIds.has(e.localId)),
    [pendingEntries, serverLocalIds]
  );

  // Merged display list: offline-only pending first, then server entries
  const allEntries = useMemo(
    () => [
      ...localOnlyPending.map((e) => ({
        localId: e.localId,
        hybridName: e.hybridName,
        rm: e.rm ?? null,
        location: e.location ?? null,
        traits: e.traits ?? null,
        syncStatus: e.syncStatus as string,
      })),
      ...serverEntries
        .filter((e) => e.localId)
        .map((e) => ({
          localId: e.localId!,
          hybridName: e.hybridName,
          rm: e.rm ?? null,
          location: e.location ?? null,
          traits: e.traits ?? null,
          syncStatus: (e.syncStatus ?? "synced") as string,
        })),
    ],
    [localOnlyPending, serverEntries]
  );

  const filteredEntries = allEntries.filter(
    (e) =>
      e.hybridName.toLowerCase().includes(search.toLowerCase()) ||
      (e.location && e.location.toLowerCase().includes(search.toLowerCase())),
  );

  const handleSync = async () => {
    if (localOnlyPending.length === 0) return;
    try {
      const entriesToSync = localOnlyPending.map((e) => ({
        localId: e.localId,
        crop: e.crop,
        supplier: e.supplier || undefined,
        hybridName: e.hybridName,
        traits: e.traits || undefined,
        rm: e.rm || undefined,
        plantHeight: e.plantHeight || undefined,
        earHeight: e.earHeight || undefined,
        earFlex: e.earFlex || undefined,
        emergence: e.emergence || undefined,
        earlyVigor: e.earlyVigor || undefined,
        rootRating: e.rootRating || undefined,
        stalkRating: e.stalkRating || undefined,
        staygreen: e.staygreen || undefined,
        testWeight: e.testWeight || undefined,
        droughtTolerance: e.droughtTolerance || undefined,
        drydown: e.drydown || undefined,
        dualPurpose: e.dualPurpose || undefined,
        greensnap: e.greensnap || undefined,
        gossWilt: e.gossWilt || undefined,
        grayLeafSpot: e.grayLeafSpot || undefined,
        anthracnose: e.anthracnose || undefined,
        nclb: e.nclb || undefined,
        southernRust: e.southernRust || undefined,
        tarSpot: e.tarSpot || undefined,
        earlyHarvest: e.earlyHarvest || undefined,
        lateHarvest: e.lateHarvest || undefined,
        highYieldEnv: e.highYieldEnv || undefined,
        lowYieldEnv: e.lowYieldEnv || undefined,
        highPhTolerance: e.highPhTolerance || undefined,
        photoPath: e.photoPath || undefined,
        photoPaths: e.photoPaths?.length ? e.photoPaths : undefined,
        notes: e.notes || undefined,
        location: e.location || undefined,
        latitude: e.latitude ?? undefined,
        longitude: e.longitude ?? undefined,
        city: e.city || undefined,
        state: e.state || undefined,
        soilTexture: e.soilTexture || undefined,
      }));

      const res = await syncMutation.mutateAsync({ data: { entries: entriesToSync } });

      if (res.ids && res.ids.length > 0) {
        for (let i = 0; i < localOnlyPending.length; i++) {
          if (res.ids[i]) {
            await markSynced.mutateAsync({
              localId: localOnlyPending[i].localId,
              serverId: res.ids[i],
            });
          }
        }
      }

      // Refresh server list so newly synced entries appear for all users
      queryClient.invalidateQueries({ queryKey: getListCornEntriesQueryKey() });
      toast({ title: "Sync Complete", description: `Successfully synced ${res.synced} entries.` });
    } catch {
      toast({
        title: "Sync Failed",
        description: "Could not reach server. Data is safe locally.",
        variant: "destructive",
      });
    }
  };

  const cropNav = [
    {
      id: "corn",
      label: "Corn",
      icon: <img src={cornIcon} alt="" className="h-7 w-7 object-contain" />,
      count: allEntries.length,
      pending: localOnlyPending.length,
      onClick: () => setActiveCrop("corn"),
    },
    {
      id: "soybeans",
      label: "Soybeans",
      icon: <img src={soybeanIcon} alt="" className="h-7 w-7 object-contain" />,
      count: soybeanServerEntries.length,
      pending: 0,
      onClick: () => setLocation("/soybeans"),
    },
    {
      id: "cotton",
      label: "Cotton",
      icon: <img src={cottonIcon} alt="" className="h-7 w-7 object-contain" />,
      count: cottonServerEntries.length,
      pending: 0,
      onClick: () => setLocation("/cotton"),
    },
  ];

  return (
    <div className="flex flex-col min-h-[calc(100vh-96px)] bg-muted/30">

      {/* ── Crop cards ── */}
      <div className="px-4 pt-4 pb-2 grid grid-cols-3 gap-3">
        {cropNav.map((crop) => {
          const isActive = activeCrop === crop.id && crop.id === "corn";
          return (
            <button
              key={crop.id}
              onClick={crop.onClick}
              className={cn(
                "rounded-xl border p-4 text-left transition-all shadow-sm",
                isActive
                  ? "bg-primary text-primary-foreground border-primary shadow-md"
                  : "bg-card hover:border-primary/40 hover:shadow-md",
              )}
            >
              <div className="flex items-center justify-between mb-3">
                <span className={cn(isActive ? "text-primary-foreground/70" : "text-muted-foreground")}>
                  {crop.icon}
                </span>
                {crop.pending > 0 && (
                  <span className={cn(
                    "text-[10px] font-bold rounded-full w-5 h-5 flex items-center justify-center",
                    isActive ? "bg-white/20 text-white" : "bg-amber-100 text-amber-700",
                  )}>
                    {crop.pending}
                  </span>
                )}
              </div>
              <div className={cn(
                "text-3xl font-black tabular-nums leading-none mb-1",
                isActive ? "text-primary-foreground" : "text-primary",
              )}>
                {crop.count}
              </div>
              <div className={cn(
                "text-xs font-semibold uppercase tracking-wider",
                isActive ? "text-primary-foreground/75" : "text-muted-foreground",
              )}>
                {crop.label}
              </div>
            </button>
          );
        })}
      </div>

      {/* ── Sync row ── */}
      <div className="px-4 py-2 flex justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={handleSync}
          disabled={localOnlyPending.length === 0 || syncMutation.isPending}
          className="gap-2 text-xs"
        >
          <RefreshCcw size={13} className={cn(syncMutation.isPending && "animate-spin")} />
          Sync Corn
          {localOnlyPending.length > 0 && (
            <span className="bg-primary text-primary-foreground text-[10px] rounded-full w-4 h-4 flex items-center justify-center">
              {localOnlyPending.length}
            </span>
          )}
        </Button>
      </div>

      {/* ── Entry list ── */}
      <div className="flex-1 px-4 pb-28 overflow-y-auto">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-card rounded-xl border animate-pulse" />
            ))}
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-4">
            <div className="w-20 h-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6">
              <img src={cornIcon} alt="" className="h-12 w-12 object-contain" />
            </div>
            <h3 className="text-xl font-semibold mb-2">No corn entries yet</h3>
            <p className="text-muted-foreground max-w-xs">
              Tap the + button to add your first field observation.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredEntries.map((entry) => (
              <Link key={entry.localId} href={`/corn/${entry.localId}`}>
                <div className="bg-card border rounded-xl p-4 shadow-sm hover:border-primary transition-colors flex items-center justify-between cursor-pointer group">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-bold text-lg truncate">{entry.hybridName}</h3>
                      {entry.syncStatus === "pending" ? (
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800">
                          Pending
                        </span>
                      ) : (
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-green-100 text-green-800">
                          Synced
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground mb-2">
                      <span className="font-medium bg-muted px-2 py-0.5 rounded">RM {entry.rm}</span>
                      <span className="truncate">{entry.location || "No location"}</span>
                    </div>
                    {entry.traits && (
                      <div className="flex flex-wrap gap-1">
                        {entry.traits.split(",").slice(0, 3).map((t) => (
                          <span key={t} className="text-[11px] px-2 py-0.5 rounded-full border bg-card">
                            {t}
                          </span>
                        ))}
                        {entry.traits.split(",").length > 3 && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full text-muted-foreground">
                            +{entry.traits.split(",").length - 3}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <ChevronRight
                    className="text-muted-foreground opacity-50 group-hover:opacity-100 group-hover:text-primary transition-all group-hover:translate-x-1 flex-shrink-0"
                    size={20}
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {/* ── Bottom bar: search + add ── */}
      <div className="bg-card border-t px-4 py-3 sticky bottom-0 z-50">
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
            <Input
              placeholder="Search hybrids or locations…"
              className="pl-10 h-12 text-base rounded-xl bg-muted/50 border-transparent focus-visible:bg-card focus-visible:border-primary"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Link href="/corn/new">
            <Button
              size="icon"
              className="h-12 w-12 rounded-full shadow-md bg-primary hover:bg-primary/90 text-primary-foreground flex-shrink-0"
            >
              <Plus size={22} />
            </Button>
          </Link>
        </div>
      </div>

    </div>
  );
}
