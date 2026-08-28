import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  getSyncSummary,
  resolveSyncConflict,
  type SyncConflict,
  type SyncSummary,
} from "@/lib/db";
import {
  drainSyncQueue,
  pullServerLocations,
  retryAllFailedSyncs,
  syncQueryKeys,
} from "@/lib/sync";

type SyncContextValue = SyncSummary & {
  online: boolean;
  refreshing: boolean;
  syncNow: () => Promise<void>;
  retryFailed: () => Promise<void>;
  resolveConflict: (
    conflict: SyncConflict,
    resolution: "keep-local" | "reload-server",
  ) => Promise<void>;
};

const EMPTY_SUMMARY: SyncSummary = {
  pending: 0,
  failed: 0,
  syncing: 0,
  lastError: null,
  conflicts: [],
};

const SyncContext = createContext<SyncContextValue>({
  ...EMPTY_SUMMARY,
  online: true,
  refreshing: false,
  syncNow: async () => undefined,
  retryFailed: async () => undefined,
  resolveConflict: async () => undefined,
});

export function SyncProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [summary, setSummary] = useState<SyncSummary>(EMPTY_SUMMARY);
  const [online, setOnline] = useState(() =>
    typeof navigator === "undefined" ? true : navigator.onLine,
  );
  const [refreshing, setRefreshing] = useState(false);

  const refreshSummary = useCallback(async () => {
    setSummary(await getSyncSummary());
  }, []);

  const refreshQueries = useCallback(async () => {
    await Promise.all([
      ...syncQueryKeys.map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      queryClient.invalidateQueries({ queryKey: ["local-locations"] }),
      queryClient.invalidateQueries({ queryKey: ["local-location"] }),
      queryClient.invalidateQueries({ queryKey: ["local-entries"] }),
      queryClient.invalidateQueries({ queryKey: ["local-pending-entries"] }),
      queryClient.invalidateQueries({ queryKey: ["local-soybean-entries"] }),
      queryClient.invalidateQueries({ queryKey: ["local-soybean-pending-entries"] }),
      queryClient.invalidateQueries({ queryKey: ["local-cotton-entries"] }),
      queryClient.invalidateQueries({ queryKey: ["local-cotton-pending-entries"] }),
    ]);
  }, [queryClient]);

  const syncNow = useCallback(async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      setOnline(false);
      await refreshSummary();
      return;
    }
    setRefreshing(true);
    try {
      await drainSyncQueue();
      await pullServerLocations();
      await refreshQueries();
    } finally {
      await refreshSummary();
      setRefreshing(false);
    }
  }, [refreshQueries, refreshSummary]);

  const retryFailed = useCallback(async () => {
    setRefreshing(true);
    try {
      await retryAllFailedSyncs();
      await pullServerLocations();
      await refreshQueries();
    } finally {
      await refreshSummary();
      setRefreshing(false);
    }
  }, [refreshQueries, refreshSummary]);

  const resolveConflict = useCallback(
    async (conflict: SyncConflict, resolution: "keep-local" | "reload-server") => {
      setRefreshing(true);
      try {
        await resolveSyncConflict(conflict, resolution);
        if (resolution === "keep-local" || conflict.serverEntityType === "rating") {
          await drainSyncQueue();
        }
        await refreshQueries();
      } finally {
        await refreshSummary();
        setRefreshing(false);
      }
    },
    [refreshQueries, refreshSummary],
  );

  useEffect(() => {
    void refreshSummary();
    void syncNow();

    const handleOnline = () => {
      setOnline(true);
      void syncNow();
    };
    const handleOffline = () => setOnline(false);
    const handleVisibility = () => {
      if (document.visibilityState === "visible") void syncNow();
    };
    const handleQueueChange = () => {
      void refreshSummary();
      if (navigator.onLine) void syncNow();
    };
    const interval = window.setInterval(() => {
      if (navigator.onLine) void syncNow();
      else void refreshSummary();
    }, 30_000);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("gapintel-sync-change", handleQueueChange);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("gapintel-sync-change", handleQueueChange);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [refreshSummary, syncNow]);

  const value = useMemo(
    () => ({ ...summary, online, refreshing, syncNow, retryFailed, resolveConflict }),
    [online, refreshing, resolveConflict, retryFailed, summary, syncNow],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSyncStatus() {
  return useContext(SyncContext);
}