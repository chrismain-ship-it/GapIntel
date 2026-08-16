import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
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
    queryFn: getAllCottonEntries,
  });
}

export function useLocalCottonEntry(localId?: string) {
  return useQuery({
    queryKey: ["local-cotton-entry", localId],
    queryFn: () => (localId ? getCottonEntry(localId) : null),
    enabled: !!localId,
  });
}

export function useSaveLocalCottonEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveCottonEntry,
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ["local-cotton-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-cotton-pending-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-cotton-entry", id] });
    },
  });
}

export function useDeleteLocalCottonEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteCottonEntry,
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ["local-cotton-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-cotton-pending-entries"] });
      queryClient.removeQueries({ queryKey: ["local-cotton-entry", id] });
    },
  });
}

export function useLocalPendingCottonEntries() {
  return useQuery({
    queryKey: ["local-cotton-pending-entries"],
    queryFn: getPendingCottonEntries,
  });
}

export function useMarkCottonSynced() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ localId, serverId }: { localId: string; serverId: number }) =>
      markCottonAsSynced(localId, serverId),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["local-cotton-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-cotton-pending-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-cotton-entry", vars.localId] });
    },
  });
}
