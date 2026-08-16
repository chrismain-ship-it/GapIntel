import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { 
  getAllCornEntries, 
  getCornEntry, 
  saveCornEntry, 
  deleteCornEntry, 
  getPendingEntries,
  markAsSynced,
  clearLocalData,
  importEntriesBulk,
  clearSoybeanLocalData,
  clearCottonLocalData,
} from "@/lib/db";

// Corn-only — used by Dashboard for filtering/display and sync
export function useLocalEntries() {
  return useQuery({
    queryKey: ["local-entries"],
    queryFn: getAllCornEntries,
  });
}

export function useLocalEntry(localId?: string) {
  return useQuery({
    queryKey: ["local-entry", localId],
    queryFn: () => (localId ? getCornEntry(localId) : null),
    enabled: !!localId
  });
}

export function useSaveLocalEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveCornEntry,
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ["local-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-pending-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-entry", id] });
    }
  });
}

export function useDeleteLocalEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCornEntry,
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ["local-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-pending-entries"] });
      queryClient.removeQueries({ queryKey: ["local-entry", id] });
    }
  });
}

// Corn-only — used by Dashboard for sync
export function useLocalPendingEntries() {
  return useQuery({
    queryKey: ["local-pending-entries"],
    queryFn: getPendingEntries,
  });
}

export function useMarkSynced() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ localId, serverId }: { localId: string, serverId: number }) => markAsSynced(localId, serverId),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["local-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-pending-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-entry", vars.localId] });
    }
  });
}

// Clears all three crop stores — used by Admin
export function useClearLocalData() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      await Promise.all([
        clearLocalData(),
        clearSoybeanLocalData(),
        clearCottonLocalData(),
      ]);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["local-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-pending-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-soybean-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-soybean-pending-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-cotton-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-cotton-pending-entries"] });
    }
  });
}

export function useImportLocalData() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: importEntriesBulk,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["local-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-pending-entries"] });
    }
  });
}
