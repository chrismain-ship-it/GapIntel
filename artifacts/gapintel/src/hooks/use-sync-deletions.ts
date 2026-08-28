import { useQuery } from "@tanstack/react-query";
import { getPendingDeletionIds } from "@/lib/db";

export const pendingDeletionQueryKey = ["pending-sync-deletions"] as const;

export function usePendingSyncDeletions() {
  const query = useQuery({
    queryKey: pendingDeletionQueryKey,
    networkMode: "always",
    queryFn: getPendingDeletionIds,
  });

  return new Set(query.data ?? []);
}