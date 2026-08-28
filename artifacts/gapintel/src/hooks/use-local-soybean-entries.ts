import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getListSoybeanEntriesQueryKey } from "@workspace/api-client-react";
import { pendingDeletionQueryKey } from "@/hooks/use-sync-deletions";
import {
  getAllSoybeanEntries,
  getSoybeanEntry,
  saveSoybeanEntry,
  deleteSoybeanEntry,
  getPendingSoybeanEntries,
  markSoybeanAsSynced,
  type SoybeanEntryLocal,
  saveImportedSoybeanEntries,
} from "@/lib/db";

export function useLocalSoybeanEntries() {
  return useQuery({
    queryKey: ["local-soybean-entries"],
    networkMode: "always",
    queryFn: getAllSoybeanEntries,
  });
}

export function useLocalSoybeanEntry(localId?: string) {
  return useQuery({
    queryKey: ["local-soybean-entry", localId],
    networkMode: "always",
    queryFn: async () => (localId ? (await getSoybeanEntry(localId)) ?? null : null),
    enabled: !!localId,
  });
}

export function useSaveLocalSoybeanEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: saveSoybeanEntry,
    onSuccess: (id) => {
      queryClient.invalidateQueries({ queryKey: ["local-soybean-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-soybean-pending-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-soybean-entry", id] });
      queryClient.invalidateQueries({ queryKey: pendingDeletionQueryKey });
    },
  });
}

export function useDeleteLocalSoybeanEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: deleteSoybeanEntry,
    onSuccess: (_, id) => {
      queryClient.setQueryData<Array<{ localId?: string | null }>>(
        getListSoybeanEntriesQueryKey(),
        (entries) => entries?.filter((entry) => entry.localId !== id),
      );
      queryClient.invalidateQueries({ queryKey: ["local-soybean-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-soybean-pending-entries"] });
      queryClient.removeQueries({ queryKey: ["local-soybean-entry", id] });
      queryClient.invalidateQueries({ queryKey: pendingDeletionQueryKey });
    },
  });
}

export function useLocalPendingSoybeanEntries() {
  return useQuery({
    queryKey: ["local-soybean-pending-entries"],
    networkMode: "always",
    queryFn: getPendingSoybeanEntries,
  });
}

export function useMarkSoybeanSynced() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: ({ localId, serverId }: { localId: string; serverId: number }) =>
      markSoybeanAsSynced(localId, serverId),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["local-soybean-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-soybean-pending-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-soybean-entry", vars.localId] });
    },
  });
}

export function useSaveImportedSoybeanEntries() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: saveImportedSoybeanEntries,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["local-soybean-entries"] });
      queryClient.invalidateQueries({ queryKey: ["local-soybean-pending-entries"] });
    },
  });
}
