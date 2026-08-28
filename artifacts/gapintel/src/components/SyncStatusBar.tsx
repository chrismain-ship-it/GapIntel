import { AlertCircle, CloudOff, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSyncStatus } from "@/providers/SyncProvider";

export function SyncStatusBar() {
  const { online, pending, failed, syncing, lastError, refreshing, syncNow, retryFailed } =
    useSyncStatus();
  const active = pending + syncing;

  if (online && active === 0 && failed === 0) return null;

  const failedState = failed > 0;
  return (
    <div
      className={`border-b px-4 py-2 text-sm ${
        failedState
          ? "border-red-200 bg-red-50 text-red-900"
          : online
            ? "border-amber-200 bg-amber-50 text-amber-900"
            : "border-slate-200 bg-slate-100 text-slate-800"
      }`}
      role="status"
      aria-live="polite"
    >
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          {failedState ? (
            <AlertCircle className="shrink-0" size={17} />
          ) : online ? (
            <LoaderCircle className="shrink-0 animate-spin" size={17} />
          ) : (
            <CloudOff className="shrink-0" size={17} />
          )}
          <span className="truncate">
            {failedState
              ? `${failed} item${failed === 1 ? "" : "s"} could not sync${lastError ? `: ${lastError}` : "."}`
              : online
                ? `Syncing ${active} saved item${active === 1 ? "" : "s"}…`
                : `${pending + failed} item${pending + failed === 1 ? "" : "s"} saved on this device.`}
          </span>
        </div>
        {online && (
          <Button
            type="button"
            size="sm"
            variant={failedState ? "destructive" : "outline"}
            disabled={refreshing}
            onClick={() => void (failedState ? retryFailed() : syncNow())}
            className="h-8 shrink-0 gap-1.5"
          >
            <RefreshCw size={14} className={refreshing ? "animate-spin" : ""} />
            {failedState ? "Retry" : "Sync now"}
          </Button>
        )}
      </div>
    </div>
  );
}