import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteLocation,
  getAllLocations,
  getLocation,
  getPendingLocations,
  saveLocation,
  type LocationCrop,
  type LocationLocal,
} from "@/lib/db";
import { pendingDeletionQueryKey } from "@/hooks/use-sync-deletions";

export function useLocalLocations(crop?: LocationCrop) {
  return useQuery({
    queryKey: ["local-locations", crop ?? "all"],
    networkMode: "always",
    queryFn: () => getAllLocations(crop),
  });
}

export function useLocalLocation(localId?: string) {
  return useQuery({
    queryKey: ["local-location", localId],
    networkMode: "always",
    queryFn: async () => (localId ? (await getLocation(localId)) ?? null : null),
    enabled: Boolean(localId),
  });
}

export function usePendingLocations() {
  return useQuery({
    queryKey: ["local-pending-locations"],
    networkMode: "always",
    queryFn: getPendingLocations,
  });
}

export function useSaveLocalLocation() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: saveLocation,
    onSuccess: (_, location) => {
      queryClient.invalidateQueries({ queryKey: ["local-locations"] });
      queryClient.invalidateQueries({ queryKey: ["local-location", location.localId] });
      queryClient.invalidateQueries({ queryKey: ["local-pending-locations"] });
      queryClient.invalidateQueries({ queryKey: pendingDeletionQueryKey });
    },
  });
}

export function useDeleteLocalLocation() {
  const queryClient = useQueryClient();
  return useMutation({
    networkMode: "always",
    mutationFn: deleteLocation,
    onSuccess: (_, localId) => {
      queryClient.invalidateQueries({ queryKey: ["local-locations"] });
      queryClient.removeQueries({ queryKey: ["local-location", localId] });
      queryClient.invalidateQueries({ queryKey: ["local-pending-locations"] });
      queryClient.invalidateQueries({ queryKey: pendingDeletionQueryKey });
    },
  });
}

export type { LocationCrop, LocationLocal };