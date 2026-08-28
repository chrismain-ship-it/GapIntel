import { Link, useLocation } from "wouter";
import { Plus, RefreshCcw, Search, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useLocalPendingCottonEntries, useMarkCottonSynced } from "@/hooks/use-local-cotton-entries";
import {
  useListCottonEntries,
  useSyncCottonEntries,
  getListCottonEntriesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import cottonIcon from "@assets/Cotton_1787870391481.png";
import { usePendingSyncDeletions } from "@/hooks/use-sync-deletions";

export function CottonList() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const { data: rawServerEntries = [], isLoading } = useListCottonEntries();
  const pendingDeletions = usePendingSyncDeletions();
  const serverEntries = rawServerEntries.filter(
    (entry) => !pendingDeletions.has(`cotton:${entry.localId}`),
  );
  const { data: pendingEntries = [] } = useLocalPendingCottonEntries();
  const syncMutation = useSyncCottonEntries();
  const markSynced = useMarkCottonSynced();
  const { toast } = useToast();
  const [search, setSearch] = useState("");

  const serverLocalIds = useMemo(
    () => new Set(serverEntries.map((e) => e.localId).filter(Boolean) as string[]),
    [serverEntries]
  );
  const localOnlyPending = useMemo(
    () => pendingEntries.filter((e) => !serverLocalIds.has(e.localId)),
    [pendingEntries, serverLocalIds]
  );
  const entries = useMemo(
    () => [
      ...localOnlyPending.map((e) => ({
        localId: e.localId,
        varietyName: e.varietyName,
        company: e.company ?? null,
        maturity: e.maturity ?? null,
        location: e.location ?? null,
        herbicidePkg: e.herbicidePkg ?? null,
        btTraits: e.btTraits ?? null,
        syncStatus: e.syncStatus as string,
      })),
      ...serverEntries
        .filter((e) => e.localId)
        .map((e) => ({
          localId: e.localId!,
          varietyName: e.varietyName,
          company: e.company ?? null,
          maturity: e.maturity ?? null,
          location: e.location ?? null,
          herbicidePkg: e.herbicidePkg ?? null,
          btTraits: e.btTraits ?? null,
          syncStatus: (e.syncStatus ?? "synced") as string,
        })),
    ],
    [localOnlyPending, serverEntries]
  );

  const filteredEntries = entries.filter(
    (e) =>
      e.varietyName.toLowerCase().includes(search.toLowerCase()) ||
      (e.company && e.company.toLowerCase().includes(search.toLowerCase())) ||
      (e.location && e.location.toLowerCase().includes(search.toLowerCase())),
  );

  const handleSync = async () => {
    if (localOnlyPending.length === 0) return;
    try {
      const entriesToSync = localOnlyPending.map((e) => ({
        localId: e.localId,
        crop: e.crop,
        company: e.company || undefined,
        varietyName: e.varietyName,
        herbicidePkg: e.herbicidePkg || undefined,
        btTraits: e.btTraits || undefined,
        maturity: e.maturity || undefined,
        earlySeasonVigor: e.earlySeasonVigor ?? undefined,
        plantHeight: e.plantHeight || undefined,
        plantGrowthHabit: e.plantGrowthHabit ?? undefined,
        determinacy: e.determinacy || undefined,
        firstFruitingBranch: e.firstFruitingBranch ?? undefined,
        bollSize: e.bollSize || undefined,
        stormResistance: e.stormResistance ?? undefined,
        pgrSensitivity: e.pgrSensitivity || undefined,
        ginTurnout: e.ginTurnout ?? undefined,
        stapleLengthIn: e.stapleLengthIn ?? undefined,
        stapleLength: e.stapleLength ?? undefined,
        fiberStrength: e.fiberStrength ?? undefined,
        micronaire: e.micronaire ?? undefined,
        fiberUniformity: e.fiberUniformity ?? undefined,
        loanValuePotential: e.loanValuePotential || undefined,
        bacterialBlightResistance: e.bacterialBlightResistance || undefined,
        fusariumWiltTolerance: e.fusariumWiltTolerance || undefined,
        fusariumWiltRace4Response: e.fusariumWiltRace4Response || undefined,
        verticilliumWiltTolerance: e.verticilliumWiltTolerance ?? undefined,
        targetSpotTolerance: e.targetSpotTolerance || undefined,
        areolateMildewTolerance: e.areolateMildewTolerance || undefined,
        rootKnotNematode: e.rootKnotNematode || undefined,
        reniformNematode: e.reniformNematode || undefined,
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

      queryClient.invalidateQueries({ queryKey: getListCottonEntriesQueryKey() });
      toast({ title: "Sync Complete", description: `Synced ${res.synced} entries.` });
    } catch {
      toast({
        title: "Sync Failed",
        description: "Could not reach server. Data is safe locally.",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-96px)] bg-muted/30">
      <div className="bg-card border-b p-4 sticky top-24 z-40">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold">Cotton</h1>
          <Button
            variant="outline"
            size="sm"
            onClick={handleSync}
            disabled={localOnlyPending.length === 0 || syncMutation.isPending}
            className="gap-2"
          >
            <RefreshCcw size={16} className={cn(syncMutation.isPending && "animate-spin")} />
            Sync
            {localOnlyPending.length > 0 && (
              <span className="bg-primary text-primary-foreground text-xs rounded-full w-5 h-5 flex items-center justify-center">
                {localOnlyPending.length}
              </span>
            )}
          </Button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} />
          <Input
            placeholder="Search varieties or locations…"
            className="pl-10 h-12 text-base rounded-xl bg-muted/50 border-transparent focus-visible:bg-card focus-visible:border-primary"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="flex-1 p-4">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-24 bg-card rounded-xl border animate-pulse" />
            ))}
          </div>
        ) : filteredEntries.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-4">
            <div className="w-20 h-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6">
              <img src={cottonIcon} alt="" className="h-12 w-12 object-contain" />
            </div>
            <h3 className="text-xl font-semibold mb-2">No cotton entries yet</h3>
            <p className="text-muted-foreground mb-8 max-w-xs">
              Tap the button below to add your first cotton observation.
            </p>
          </div>
        ) : (
          <div className="space-y-3 pb-24">
            {filteredEntries.map((entry) => (
              <Link key={entry.localId} href={`/cotton/${entry.localId}`}>
                <div className="bg-card border rounded-xl p-4 shadow-sm hover:border-primary transition-colors flex items-center justify-between cursor-pointer group">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-bold text-lg truncate">{entry.varietyName}</h3>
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
                    <div className="flex items-center gap-3 text-sm text-muted-foreground">
                      {entry.company && (
                        <span className="font-medium bg-muted px-2 py-0.5 rounded">{entry.company}</span>
                      )}
                      {entry.maturity && <span>{entry.maturity}</span>}
                      <span className="truncate">{entry.location || "No location"}</span>
                    </div>
                    {(entry.herbicidePkg || entry.btTraits) && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {entry.herbicidePkg && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full border bg-card">{entry.herbicidePkg}</span>
                        )}
                        {entry.btTraits && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full border bg-card">{entry.btTraits}</span>
                        )}
                      </div>
                    )}
                  </div>
                  <ChevronRight
                    className="text-muted-foreground opacity-50 group-hover:opacity-100 group-hover:text-primary transition-all group-hover:translate-x-1"
                    size={20}
                  />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="fixed bottom-6 right-6 z-50">
        <Button
          size="icon"
          onClick={() => setLocation("/cotton/new")}
          className="h-16 w-16 rounded-full shadow-xl shadow-primary/25 bg-primary hover:bg-primary/90 text-primary-foreground"
        >
          <Plus size={28} />
        </Button>
      </div>
    </div>
  );
}
