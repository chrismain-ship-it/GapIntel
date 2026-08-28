import { Link } from "wouter";
import { ArrowRight, CloudOff, Plus, RefreshCw, Wifi } from "lucide-react";
import { useListCornEntries, useListSoybeanEntries } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { useLocalPendingEntries } from "@/hooks/use-local-entries";
import { useLocalPendingSoybeanEntries } from "@/hooks/use-local-soybean-entries";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { usePendingSyncDeletions } from "@/hooks/use-sync-deletions";
import cornIcon from "@assets/Corn_1787870391481.png";
import soybeanIcon from "@assets/Soybean_1787870391484.png";

function CropCard({
  crop,
  label,
  description,
  count,
  pending,
  icon,
}: {
  crop: "corn" | "soybean";
  label: string;
  description: string;
  count: number;
  pending: number;
  icon: string;
}) {
  return (
    <Link href={`/locations/${crop}`}>
      <article className="group relative overflow-hidden rounded-2xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md">
        <div className="absolute -right-5 -top-8 h-32 w-32 rounded-full bg-primary/5 transition-transform group-hover:scale-110" />
        <div className="relative flex items-start justify-between gap-4">
          <div>
            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-muted">
              <img src={icon} alt="" className="h-11 w-11 object-contain" />
            </div>
            <h2 className="text-2xl font-bold tracking-tight">{label}</h2>
            <p className="mt-1 max-w-[16rem] text-sm leading-5 text-muted-foreground">{description}</p>
          </div>
          <ArrowRight className="mt-1 text-primary transition-transform group-hover:translate-x-1" size={22} />
        </div>
        <div className="relative mt-7 flex items-end justify-between border-t pt-4">
          <div>
            <p className="text-3xl font-black tabular-nums text-primary">{count}</p>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {count === 1 ? "product record" : "product records"}
            </p>
          </div>
          {pending > 0 && (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800">
              {pending} waiting to sync
            </span>
          )}
        </div>
      </article>
    </Link>
  );
}

export function Dashboard() {
  const online = useOnlineStatus();
  const { data: cornServerEntries = [] } = useListCornEntries();
  const { data: soybeanServerEntries = [] } = useListSoybeanEntries();
  const pendingDeletions = usePendingSyncDeletions();
  const cornEntries = cornServerEntries.filter(
    (entry) => !pendingDeletions.has(`corn:${entry.localId}`),
  );
  const soybeanEntries = soybeanServerEntries.filter(
    (entry) => !pendingDeletions.has(`soybean:${entry.localId}`),
  );
  const { data: pendingCorn = [] } = useLocalPendingEntries();
  const { data: pendingSoybean = [] } = useLocalPendingSoybeanEntries();
  const pendingCount = pendingCorn.length + pendingSoybean.length;

  return (
    <div className="min-h-[calc(100vh-96px)] bg-muted/30">
      <div className="mx-auto max-w-3xl px-4 pb-24 pt-6 sm:px-6">
        <div className="mb-6 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">Field workspace</p>
            <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">What are you scouting?</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Choose a crop to view locations and product observations.
            </p>
          </div>
          <div
            className={`flex shrink-0 items-center gap-2 rounded-full border px-3 py-2 text-xs font-bold ${
              online
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-amber-200 bg-amber-50 text-amber-800"
            }`}
            aria-live="polite"
          >
            {online ? <Wifi size={15} /> : <CloudOff size={15} />}
            {online ? "Online" : "Offline"}
          </div>
        </div>

        {pendingCount > 0 && (
          <div className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <div className="flex items-center gap-3">
              <RefreshCw size={17} />
              <span>
                <strong>{pendingCount}</strong> local {pendingCount === 1 ? "record is" : "records are"} waiting to sync.
              </span>
            </div>
            <span className="hidden text-xs font-semibold sm:inline">Your work is safe on this device.</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <CropCard
            crop="corn"
            label="Corn"
            description="Manage field locations, hybrids, and agronomic ratings."
            count={cornEntries.length}
            pending={pendingCorn.length}
            icon={cornIcon}
          />
          <CropCard
            crop="soybean"
            label="Soybean"
            description="Track varieties, characteristics, and field performance."
            count={soybeanEntries.length}
            pending={pendingSoybean.length}
            icon={soybeanIcon}
          />
        </div>

        <div className="mt-8 rounded-2xl border bg-card p-5 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Quick start</p>
              <h2 className="mt-1 text-lg font-bold">Add a field location</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Save coordinates locally first. You can continue even without service.
              </p>
            </div>
            <Plus className="hidden text-primary sm:block" size={24} />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Link href="/locations/corn/new">
              <Button variant="outline" className="h-11 w-full gap-2">
                <img src={cornIcon} alt="" className="h-6 w-6 object-contain" />
                Corn location
              </Button>
            </Link>
            <Link href="/locations/soybean/new">
              <Button variant="outline" className="h-11 w-full gap-2">
                <img src={soybeanIcon} alt="" className="h-6 w-6 object-contain" />
                Soybean location
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}