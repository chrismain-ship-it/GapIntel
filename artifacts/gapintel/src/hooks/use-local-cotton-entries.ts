import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getListCottonEntriesQueryKey } from "@workspace/api-client-react";
import { pendingDeletionQueryKey } from "@/hooks/use-sync-deletions";
import {
  getAllCottonEntries,
  getCottonEntry,
  saveCottonEntry,
  deleteCottonEntry,
  getPendingCottonEntries,
  markCottonAsSynced,
  type CottonEntryLocal,
} from "@/lib/db";

export function useLocalCottonEntries() {
  return useQuery({
    queryKey: ["local-cotton-entries"],
    networkMode: "always",
    queryFn: getAllCottonEntries,
  });
}

export function useLocalCottonEntry(localId?: string) {
  return useQuery({
    queryKey: ["local-cotton-entry", localId],
    networkMode: "always",
    queryFn: async () => (localId ? (await getCottonEntry(localId)) ?? null : null),
    enabled: !!localId,
  });
}

export function useSaveLocalCottonEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: saveCottonEntry,
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ["local-cotton-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-cotton-pending-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-cotton-entry", id] });
      queryClient.invalidateQueries({ queryKey: pendingDeletionQueryKey });
    },
  });
}

export function useDeleteLocalCottonEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: deleteCottonEntry,
    onSuccess: (_, id) => {
      queryClient.setQueryData<Array<{ localId?: string | null }>>(
        getListCottonEntriesQueryKey(),
        (entries) => entries?.filter((entry) => entry.localId !== id),
      );
      queryClient.invalidateQueries({ queryKey: ["local-cotton-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-cotton-pending-entries"] });
      queryClient.removeQueries({ queryKey: ["local-cotton-entry", id] });
      queryClient.invalidateQueries({ queryKey: pendingDeletionQueryKey });
    },
  });
}

export function useLocalPendingCottonEntries() {
  return useQuery({
    queryKey: ["local-cotton-pending-entries"],
    networkMode: "always",
    queryFn: getPendingCottonEntries,
  });
}

export function useMarkCottonSynced() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: ({ localId, serverId }: { localId: string; serverId: number }) =>
      markCottonAsSynced(localId, serverId),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["local-cotton-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-cotton-pending-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-cotton-entry", vars.localId] });
    },
  });
}
