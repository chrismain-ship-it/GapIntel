import { Link, useLocation } from "wouter";
import { Plus, RefreshCcw, Search, Sprout, ChevronRight, Wheat, Leaf } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocalEntries, useLocalPendingEntries, useMarkSynced } from "@/hooks/use-local-entries";
import { useLocalSoybeanEntries } from "@/hooks/use-local-soybean-entries";
import { useLocalCottonEntries } from "@/hooks/use-local-cotton-entries";
import { useSyncCornEntries } from "@workspace/api-client-react";
import { useState } from "react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";

const CROP_ICONS: Record<string, React.ReactNode> = {
  corn: <Wheat size={20} />,
  soybeans: <Sprout size={20} />,
  cotton: <Leaf size={20} />,
};

export function Dashboard() {
  const [, setLocation] = useLocation();
  const { data: entries = [], isLoading } = useLocalEntries();
  const { data: pendingEntries = [] } = useLocalPendingEntries();
  const { data: soybeanEntries = [] } = useLocalSoybeanEntries();
  const { data: cottonEntries = [] } = useLocalCottonEntries();
  const syncMutation = useSyncCornEntries();
  const markSynced = useMarkSynced();
  const { toast } = useToast();

  const [search, setSearch] = useState("");
  const [activeCrop, setActiveCrop] = useState("corn");

  const filteredEntries = entries.filter(
    (e) =>
      e.hybridName.toLowerCase().includes(search.toLowerCase()) ||
      (e.location && e.location.toLowerCase().includes(search.toLowerCase())),
  );

  const handleSync = async () => {
    if (pendingEntries.length === 0) return;
    try {
      const entriesToSync = pendingEntries.map((e) => ({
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
        for (let i = 0; i < pendingEntries.length; i++) {
          if (res.ids[i]) {
            await markSynced.mutateAsync({
              localId: pendingEntries[i].localId,
              serverId: res.ids[i],
            });
          }
        }
      }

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
      count: entries.filter((e) => e.crop === "corn").length,
      pending: pendingEntries.length,
      onClick: () => setActiveCrop("corn"),
    },
    {
      id: "soybeans",
      label: "Soybeans",
      count: soybeanEntries.length,
      pending: 0,
      onClick: () => setLocation("/soybeans"),
    },
    {
      id: "cotton",
      label: "Cotton",
      count: cottonEntries.length,
      pending: 0,
      onClick: () => setLocation("/cotton"),
    },
  ];

  return (
    <div className="flex flex-col min-h-[calc(100vh-96px)] bg-muted/30">

    {/* ── Two-column body ── */}
    <div className="flex flex-1 min-h-0">

      {/* ── Left Sidebar ── */}
      <aside className="w-48 bg-card border-r flex-shrink-0 sticky top-24 self-start h-[calc(100vh-96px)] flex flex-col">
        <div className="px-3 pt-4 pb-2">
          <p className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground px-2 mb-2">
            Crops
          </p>
          <div className="space-y-1">
            {cropNav.map((crop) => {
              const isActive = activeCrop === crop.id && crop.id === "corn";
              return (
                <button
                  key={crop.id}
                  onClick={crop.onClick}
                  className={cn(
                    "w-full rounded-xl px-3 py-3 text-left transition-all group",
                    isActive
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "hover:bg-muted text-foreground",
                  )}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className={cn("transition-colors", isActive ? "text-primary-foreground/80" : "text-muted-foreground")}>
                      {CROP_ICONS[crop.id]}
                    </span>
                    {crop.pending > 0 && (
                      <span className={cn(
                        "text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center",
                        isActive ? "bg-white/20 text-white" : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300",
                      )}>
                        {crop.pending}
                      </span>
                    )}
                  </div>
                  <div className={cn(
                    "text-2xl font-black leading-none tabular-nums",
                    isActive ? "text-primary-foreground" : "text-primary",
                  )}>
                    {crop.count}
                  </div>
                  <div className={cn(
                    "text-[11px] font-semibold uppercase tracking-wide mt-0.5",
                    isActive ? "text-primary-foreground/75" : "text-muted-foreground",
                  )}>
                    {crop.label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Spacer + sync button at bottom */}
        <div className="mt-auto px-3 pb-4">
          <Button
            variant="outline"
            size="sm"
            onClick={handleSync}
            disabled={pendingEntries.length === 0 || syncMutation.isPending}
            className="w-full gap-2 text-xs"
          >
            <RefreshCcw size={13} className={cn(syncMutation.isPending && "animate-spin")} />
            Sync Corn
            {pendingEntries.length > 0 && (
              <span className="bg-primary text-primary-foreground text-[10px] rounded-full w-4 h-4 flex items-center justify-center ml-auto">
                {pendingEntries.length}
              </span>
            )}
          </Button>
        </div>
      </aside>

      {/* ── Main Content ── */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Entry list */}
        <div className="flex-1 p-4 pb-24 overflow-y-auto">
          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-24 bg-card rounded-xl border animate-pulse" />
              ))}
            </div>
          ) : filteredEntries.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center px-4">
              <div className="w-20 h-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6">
                <Sprout size={40} />
              </div>
              <h3 className="text-xl font-semibold mb-2">No corn entries yet</h3>
              <p className="text-muted-foreground mb-8 max-w-xs">
                Tap the + button to add your first field observation.
              </p>
            </div>
          ) : (
            <div className="space-y-3 pb-24">
              {filteredEntries.map((entry) => (
                <Link key={entry.localId} href={`/corn/${entry.localId}`}>
                  <div className="bg-card border rounded-xl p-4 shadow-sm hover:border-primary transition-colors flex items-center justify-between cursor-pointer group">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-bold text-lg truncate">{entry.hybridName}</h3>
                        {entry.syncStatus === "pending" ? (
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                            Pending
                          </span>
                        ) : (
                          <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">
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
      </div>

    </div>{/* end two-column */}

    {/* ── Bottom search bar — full width across sidebar + content ── */}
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
