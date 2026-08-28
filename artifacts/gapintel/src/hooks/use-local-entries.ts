import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getListCornEntriesQueryKey } from "@workspace/api-client-react";
import { pendingDeletionQueryKey } from "@/hooks/use-sync-deletions";
import { 
  getAllCornEntries, 
  getCornEntry, 
  saveCornEntry, 
  deleteCornEntry, 
  getPendingEntries,
  markAsSynced,
  clearLocalData,
  importEntriesBulk,
  saveImportedCornEntries,
  clearSoybeanLocalData,
  clearCottonLocalData,
} from "@/lib/db";

// Corn-only — used by Dashboard for filtering/display and sync
export function useLocalEntries() {
  return useQuery({
    queryKey: ["local-entries"],
    networkMode: "always",
    queryFn: getAllCornEntries,
  });
}

export function useLocalEntry(localId?: string) {
  return useQuery({
    queryKey: ["local-entry", localId],
    networkMode: "always",
    queryFn: async () => (localId ? (await getCornEntry(localId)) ?? null : null),
    enabled: !!localId
  });
}

export function useSaveLocalEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: saveCornEntry,
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ["local-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-pending-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-entry", id] });
      queryClient.invalidateQueries({ queryKey: pendingDeletionQueryKey });
    }
  });
}

export function useDeleteLocalEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: deleteCornEntry,
    onSuccess: (_, id) => {
      queryClient.setQueryData<Array<{ localId?: string | null }>>(
        getListCornEntriesQueryKey(),
        (entries) => entries?.filter((entry) => entry.localId !== id),
      );
      queryClient.invalidateQueries({ queryKey: ["local-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-pending-entries"] });
      queryClient.removeQueries({ queryKey: ["local-entry", id] });
      queryClient.invalidateQueries({ queryKey: pendingDeletionQueryKey });
    }
  });
}

// Corn-only — used by Dashboard for sync
export function useLocalPendingEntries() {
  return useQuery({
    queryKey: ["local-pending-entries"],
    networkMode: "always",
    queryFn: getPendingEntries,
  });
}

export function useMarkSynced() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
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
    networkMode: "always",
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
    networkMode: "always",
    mutationFn: importEntriesBulk,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["local-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-pending-entries"] });
    }
  });
}

export function useSaveImportedCornEntries() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: saveImportedCornEntries,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["local-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-pending-entries"] });
    },
  });
}
