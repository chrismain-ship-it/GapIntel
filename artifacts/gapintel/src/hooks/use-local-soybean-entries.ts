import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getAllSoybeanEntries,
  getSoybeanEntry,
  saveSoybeanEntry,
  deleteSoybeanEntry,
  getPendingSoybeanEntries,
  markSoybeanAsSynced,
  type SoybeanEntryLocal,
} from "@/lib/db";

export function useLocalSoybeanEntries() {
  return useQuery({
    queryKey: ["local-soybean-entries"],
    queryFn: getAllSoybeanEntries,
  });
}

export function useLocalSoybeanEntry(localId?: string) {
  return useQuery({
    queryKey: ["local-soybean-entry", localId],
    queryFn: () => (localId ? getSoybeanEntry(localId) : null),
    enabled: !!localId,
  });
}

export function useSaveLocalSoybeanEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveSoybeanEntry,
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ["local-soybean-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-soybean-pending-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-soybean-entry", id] });
    },
  });
}

export function useDeleteLocalSoybeanEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteSoybeanEntry,
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: ["local-soybean-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-soybean-pending-entries"] });
      queryClient.removeQueries({ queryKey: ["local-soybean-entry", id] });
    },
  });
}

export function useLocalPendingSoybeanEntries() {
  return useQuery({
    queryKey: ["local-soybean-pending-entries"],
    queryFn: getPendingSoybeanEntries,
  });
}

export function useMarkSoybeanSynced() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ localId, serverId }: { localId: string; serverId: number }) =>
      markSoybeanAsSynced(localId, serverId),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["local-soybean-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-soybean-pending-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-soybean-entry", vars.localId] });
    },
  });
}
