import { AlertCircle, CloudOff, LoaderCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSyncStatus } from "@/providers/SyncProvider";

export function SyncStatusBar() {
  const {
    online,
    pending,
    failed,
    syncing,
    lastError,
    conflicts,
    refreshing,
    syncNow,
    retryFailed,
    resolveConflict,
  } = useSyncStatus();
  const active = pending + syncing;
  const conflict = conflicts[0];

  if (online && active === 0 && failed === 0) return null;

  const failedState = failed > 0;
  if (conflict) {
    const isRating = conflict.serverEntityType === "rating";
    const metric =
      isRating && typeof conflict.currentRecord?.metric === "string"
        ? ` “${conflict.currentRecord.metric}”`
        : "";
    return (
      <div
        className="border-b border-orange-300 bg-orange-50 px-4 py-3 text-sm text-orange-950"
        role="alert"
      >
        <div className="mx-auto flex max-w-5xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-start gap-2">
            <AlertCircle className="mt-0.5 shrink-0" size={18} />
            <div>
              <p className="font-semibold">This item changed on another device.</p>
              <p className="text-orange-800">
                {isRating
                  ? `Choose which value to keep for rating${metric}. Your local edit is still saved.`
                  : "Keep your local edit and merge it over the latest version, or reload the server version. Your local edit is preserved until you choose."}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={refreshing}
              onClick={() => void resolveConflict(conflict, "reload-server")}
            >
              Reload server
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={refreshing}
              onClick={() => void resolveConflict(conflict, "keep-local")}
            >
              Keep my edit
            </Button>
          </div>
        </div>
      </div>
    );
  }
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