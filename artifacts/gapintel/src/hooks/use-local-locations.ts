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

export function useLocalLocations(crop?: LocationCrop) {
  return useQuery({
    queryKey: ["local-locations", crop ?? "all"],
    queryFn: () => getAllLocations(crop),
  });
}

export function useLocalLocation(localId?: string) {
  return useQuery({
    queryKey: ["local-location", localId],
    queryFn: () => (localId ? getLocation(localId) : undefined),
    enabled: Boolean(localId),
  });
}

export function usePendingLocations() {
  return useQuery({
    queryKey: ["local-pending-locations"],
    queryFn: getPendingLocations,
  });
}

export function useSaveLocalLocation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: saveLocation,
    onSuccess: (_, location) => {
      queryClient.invalidateQueries({ queryKey: ["local-locations"] });
      queryClient.invalidateQueries({ queryKey: ["local-location", location] });
      queryClient.invalidateQueries({ queryKey: ["local-pending-locations"] });
    },
  });
}

export function useDeleteLocalLocation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deleteLocation,
    onSuccess: (_, localId) => {
      queryClient.invalidateQueries({ queryKey: ["local-locations"] });
      queryClient.removeQueries({ queryKey: ["local-location", localId] });
      queryClient.invalidateQueries({ queryKey: ["local-pending-locations"] });
    },
  });
}

export type { LocationCrop, LocationLocal };