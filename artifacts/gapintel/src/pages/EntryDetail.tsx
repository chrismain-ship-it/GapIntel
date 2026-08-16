import { useParams, useLocation } from "wouter";
import { useLocalEntry, useDeleteLocalEntry } from "@/hooks/use-local-entries";
import { useState } from "react";
import { ChevronLeft, Edit2, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CornForm } from "@/pages/CornForm";

export function EntryDetail() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { data: entry, isLoading } = useLocalEntry(id);
  const deleteMutation = useDeleteLocalEntry();
  const [isEditing, setIsEditing] = useState(false);

  if (isLoading) {
    return <div className="p-8 text-center">Loading entry...</div>;
  }

  if (!entry) {
    return <div className="p-8 text-center text-muted-foreground">Entry not found</div>;
  }

  if (isEditing) {
    return (
      <div className="relative">
        <Button 
          variant="ghost" 
          className="absolute top-4 right-20 z-50 text-muted-foreground"
          onClick={() => setIsEditing(false)}
        >
          Cancel
        </Button>
        <CornForm existingEntry={entry} />
      </div>
    );
  }

  const handleDelete = async () => {
    if (window.confirm("Are you sure you want to delete this entry?")) {
      await deleteMutation.mutateAsync(entry.localId);
      setLocation("/");
    }
  };

  return (
    <div className="flex flex-col min-h-[calc(100vh-56px)] bg-muted/30 pb-20">
      <div className="bg-card border-b p-4 sticky top-14 z-40 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => window.history.back()}>
            <ChevronLeft size={20} />
          </Button>
          <h1 className="text-xl font-bold truncate pr-4">{entry.hybridName}</h1>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setIsEditing(true)}>
            <Edit2 size={16} />
          </Button>
          <Button variant="destructive" size="icon" onClick={handleDelete}>
            <Trash2 size={16} />
          </Button>
        </div>
      </div>

      <div className="p-4 space-y-6 max-w-2xl mx-auto w-full">
        <div className="bg-card p-6 rounded-xl border shadow-sm">
          <div className="flex items-center justify-between mb-4 border-b pb-4">
            <div>
              <div className="text-sm text-muted-foreground uppercase font-semibold tracking-wider">Hybrid</div>
              <div className="text-3xl font-bold">{entry.hybridName}</div>
            </div>
            <div className="text-right">
              <div className="text-sm text-muted-foreground uppercase font-semibold tracking-wider">RM</div>
              <div className="text-4xl font-black text-primary tabular-nums">{entry.rm || '-'}</div>
            </div>
          </div>
          
          <div className="space-y-4 pt-2">
            <div>
              <div className="text-sm text-muted-foreground uppercase tracking-wider mb-1">Status</div>
              <div className="font-medium flex items-center gap-2">
                {entry.syncStatus === 'pending' ? (
                  <span className="px-2.5 py-1 rounded bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300 text-sm font-bold">Pending Sync</span>
                ) : (
                  <span className="px-2.5 py-1 rounded bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300 text-sm font-bold">Synced</span>
                )}
              </div>
            </div>

            {entry.location && (
              <div>
                <div className="text-sm text-muted-foreground uppercase tracking-wider mb-1">Location</div>
                <div className="font-medium text-lg">{entry.location}</div>
              </div>
            )}
            
            {entry.traits && (
              <div>
                <div className="text-sm text-muted-foreground uppercase tracking-wider mb-2">Traits</div>
                <div className="flex flex-wrap gap-2">
                  {entry.traits.split(',').map(t => (
                    <span key={t} className="px-3 py-1 rounded-full border bg-muted/50 font-medium">
                      {t}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {entry.photoPath && (
          <div className="bg-card p-2 rounded-xl border shadow-sm">
            <img 
              src={`/api/storage/objects/${entry.photoPath}`} 
              alt="Field capture" 
              className="w-full h-auto rounded-lg"
            />
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-card p-5 rounded-xl border shadow-sm space-y-4">
            <h3 className="font-bold text-lg border-b pb-2">Agronomics</h3>
            <div className="space-y-2">
              <Row label="Plant Height" value={entry.plantHeight} />
              <Row label="Ear Height" value={entry.earHeight} />
              <Row label="Ear Flex" value={entry.earFlex} />
              <Row label="Emergence" value={entry.emergence} isRating />
              <Row label="Early Vigor" value={entry.earlyVigor} isRating />
              <Row label="Root Rating" value={entry.rootRating} isRating />
              <Row label="Stalk Rating" value={entry.stalkRating} isRating />
              <Row label="Staygreen" value={entry.staygreen} isRating />
              <Row label="Test Weight" value={entry.testWeight} isRating />
              <Row label="Drought Tol" value={entry.droughtTolerance} isRating />
              <Row label="Drydown" value={entry.drydown} isRating />
            </div>
          </div>

          <div className="space-y-6">
            <div className="bg-card p-5 rounded-xl border shadow-sm space-y-4">
              <h3 className="font-bold text-lg border-b pb-2">Diseases</h3>
              <div className="space-y-2">
                <Row label="Greensnap" value={entry.greensnap} isRating />
                <Row label="Goss Wilt" value={entry.gossWilt} isRating />
                <Row label="Gray Leaf Spot" value={entry.grayLeafSpot} isRating />
                <Row label="Anthracnose" value={entry.anthracnose} isRating />
                <Row label="NCLB" value={entry.nclb} isRating />
                <Row label="Southern Rust" value={entry.southernRust} isRating />
                <Row label="Tar Spot" value={entry.tarSpot} isRating />
              </div>
            </div>

            <div className="bg-card p-5 rounded-xl border shadow-sm space-y-4">
              <h3 className="font-bold text-lg border-b pb-2">Environment</h3>
              <div className="space-y-2">
                <Row label="Dual Purpose" value={entry.dualPurpose} />
                <Row label="Early Harvest" value={entry.earlyHarvest} />
                <Row label="Late Harvest" value={entry.lateHarvest} />
                <Row label="High Yield Env" value={entry.highYieldEnv} />
                <Row label="Low Yield Env" value={entry.lowYieldEnv} />
                <Row label="High pH Tol." value={entry.highPhTolerance} />
              </div>
            </div>
          </div>
        </div>

        {entry.notes && (
          <div className="bg-card p-5 rounded-xl border shadow-sm space-y-2">
            <h3 className="font-bold text-lg border-b pb-2">Notes</h3>
            <p className="whitespace-pre-wrap text-muted-foreground">{entry.notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, isRating }: { label: string, value: any, isRating?: boolean }) {
  if (value === null || value === undefined || value === "") return null;
  return (
    <div className="flex justify-between items-center py-1 border-b border-border/50 last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-semibold">
        {isRating ? (
          <div className="flex gap-0.5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className={`w-3 h-3 rounded-full ${i < Number(value) ? 'bg-primary' : 'bg-muted'}`} />
            ))}
          </div>
        ) : value}
      </span>
    </div>
  );
}
