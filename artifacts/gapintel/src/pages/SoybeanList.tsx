import { Link } from "wouter";
import { Plus, RefreshCcw, Search, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  useLocalPendingSoybeanEntries,
  useMarkSoybeanSynced,
} from "@/hooks/use-local-soybean-entries";
import {
  useListSoybeanEntries,
  useSyncSoybeanEntries,
  getListSoybeanEntriesQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import soybeanIcon from "@assets/Soybean_1787870391484.png";
import { usePendingSyncDeletions } from "@/hooks/use-sync-deletions";

export function SoybeanList() {
  const queryClient = useQueryClient();
  const { data: rawServerEntries = [], isLoading } = useListSoybeanEntries();
  const pendingDeletions = usePendingSyncDeletions();
  const serverEntries = rawServerEntries.filter(
    (entry) => !pendingDeletions.has(`soybean:${entry.localId}`),
  );
  const { data: pendingEntries = [] } = useLocalPendingSoybeanEntries();
  const syncMutation = useSyncSoybeanEntries();
  const markSynced = useMarkSoybeanSynced();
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
        maturity: e.maturity ?? null,
        supplier: e.supplier ?? null,
        location: e.location ?? null,
        traits: e.traits ?? null,
        syncStatus: e.syncStatus as string,
      })),
      ...serverEntries
        .filter((e) => e.localId)
        .map((e) => ({
          localId: e.localId!,
          varietyName: e.varietyName,
          maturity: e.maturity ?? null,
          supplier: e.supplier ?? null,
          location: e.location ?? null,
          traits: e.traits ?? null,
          syncStatus: (e.syncStatus ?? "synced") as string,
        })),
    ],
    [localOnlyPending, serverEntries]
  );

  const filtered = entries.filter(
    (e) =>
      e.varietyName.toLowerCase().includes(search.toLowerCase()) ||
      (e.supplier && e.supplier.toLowerCase().includes(search.toLowerCase())) ||
      (e.location && e.location.toLowerCase().includes(search.toLowerCase()))
  );

  const handleSync = async () => {
    if (localOnlyPending.length === 0) return;
    try {
      const entriesToSync = localOnlyPending.map((e) => ({
        localId: e.localId,
        crop: e.crop,
        varietyName: e.varietyName,
        supplier: e.supplier || undefined,
        maturity: e.maturity || undefined,
        traits: e.traits || undefined,
        plantHeight: e.plantHeight || undefined,
        plantType: e.plantType || undefined,
        standability: e.standability || undefined,
        stressTolerance: e.stressTolerance || undefined,
        scnSource: e.scnSource || undefined,
        prrGene: e.prrGene || undefined,
        prrFieldTolerance: e.prrFieldTolerance || undefined,
        emergence: e.emergence || undefined,
        lowYieldEnv: e.lowYieldEnv || undefined,
        highYieldEnv: e.highYieldEnv || undefined,
        ironDeficiencyChlorosis: e.ironDeficiencyChlorosis || undefined,
        brownStemRot: e.brownStemRot || undefined,
        suddenDeathSyndrome: e.suddenDeathSyndrome || undefined,
        soybeanWhiteMold: e.soybeanWhiteMold || undefined,
        frogeyeLeafSpot: e.frogeyeLeafSpot || undefined,
        southernStemCanker: e.southernStemCanker || undefined,
        rootKnotNematode: e.rootKnotNematode || undefined,
        excluder: e.excluder || undefined,
        growthHabit: e.growthHabit || undefined,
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
            await markSynced.mutateAsync({ localId: localOnlyPending[i].localId, serverId: res.ids[i] });
          }
        }
      }

      queryClient.invalidateQueries({ queryKey: getListSoybeanEntriesQueryKey() });
      toast({ title: "Sync Complete", description: `Synced ${res.synced} entries.` });
    } catch {
      toast({ title: "Sync Failed", description: "Data is safe locally.", variant: "destructive" });
    }
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-96px)] bg-muted/30">
      <div className="bg-card border-b p-4 sticky top-24 z-40">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-xl font-bold tracking-tight">Soybeans</h1>
          <Button variant="outline" size="sm" onClick={handleSync}
            disabled={localOnlyPending.length === 0 || syncMutation.isPending} className="gap-2">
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
            placeholder="Search varieties, suppliers..."
            className="pl-10 h-12 text-base rounded-xl bg-muted/50 border-transparent focus-visible:bg-card focus-visible:border-primary"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="flex-1 p-4">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-24 bg-card rounded-xl border animate-pulse" />)}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-4">
            <div className="w-20 h-20 bg-primary/10 text-primary rounded-full flex items-center justify-center mb-6">
              <img src={soybeanIcon} alt="" className="h-12 w-12 object-contain" />
            </div>
            <h3 className="text-xl font-semibold mb-2">No soybean entries yet</h3>
            <p className="text-muted-foreground mb-8 max-w-xs">
              Tap the button below to add your first soybean observation.
            </p>
          </div>
        ) : (
          <div className="space-y-3 pb-24">
            {filtered.map((entry) => (
              <Link key={entry.localId} href={`/soybeans/${entry.localId}`}>
                <div className="bg-card border rounded-xl p-4 shadow-sm hover:border-primary transition-colors flex items-center justify-between cursor-pointer group">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-bold text-lg truncate">{entry.varietyName}</h3>
                      {entry.syncStatus === "pending" ? (
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">Pending</span>
                      ) : (
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300">Synced</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-sm text-muted-foreground mb-1">
                      {entry.maturity != null && (
                        <span className="font-medium bg-muted px-2 py-0.5 rounded">MG {Number(entry.maturity).toFixed(1)}</span>
                      )}
                      {entry.supplier && <span className="font-medium">{entry.supplier}</span>}
                      {entry.location && <span className="truncate">{entry.location}</span>}
                    </div>
                    {entry.traits && (
                      <div className="flex flex-wrap gap-1">
                        {entry.traits.split(",").slice(0, 4).map((t) => (
                          <span key={t} className="text-[11px] px-2 py-0.5 rounded-full border bg-card">{t}</span>
                        ))}
                        {entry.traits.split(",").length > 4 && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full text-muted-foreground">
                            +{entry.traits.split(",").length - 4}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <ChevronRight className="text-muted-foreground opacity-50 group-hover:opacity-100 group-hover:text-primary transition-all group-hover:translate-x-1" size={20} />
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="fixed bottom-6 right-6 z-50">
        <Link href="/soybeans/new">
          <Button size="icon" className="h-16 w-16 rounded-full shadow-xl shadow-primary/25 bg-primary hover:bg-primary/90 text-primary-foreground">
            <Plus size={28} />
          </Button>
        </Link>
      </div>
    </div>
  );
}
