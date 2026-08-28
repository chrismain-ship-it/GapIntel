import {
  getListCornEntriesQueryKey,
  getListCottonEntriesQueryKey,
  getListLocationsQueryKey,
  getListProductsQueryKey,
  getListSoybeanEntriesQueryKey,
  listLocations,
  deleteSyncedRecord,
  syncCornEntries,
  syncCottonEntries,
  syncLocations,
  syncPhotos,
  syncProducts,
  syncRatings,
  syncSourceImports,
  syncSourceRows,
  syncSoybeanEntries,
} from "@workspace/api-client-react";
import {
  getSyncEntity,
  getSyncQueueItems,
  discardSyncItem,
  markAsSynced,
  markCottonAsSynced,
  markLocationAsSynced,
  markSoybeanAsSynced,
  markSyncItemFailed,
  markSyncItemSyncing,
  mergeServerLocations,
  retryFailedSyncItems,
  type CornEntryLocal,
  type CottonEntryLocal,
  type LocationLocal,
  type PlotSourceRow,
  type SoybeanEntryLocal,
  type SyncQueueItem,
} from "@/lib/db";

export const syncQueryKeys = [
  getListLocationsQueryKey(),
  getListProductsQueryKey(),
  getListCornEntriesQueryKey(),
  getListSoybeanEntriesQueryKey(),
  getListCottonEntriesQueryKey(),
] as const;

let activeDrain: Promise<void> | null = null;

type SyncResponse = { synced: number; errors: number; ids?: number[] };

function confirmedId(result: SyncResponse, expected: number, label: string) {
  if (result.errors > 0 || result.synced !== expected || result.ids?.length !== expected) {
    throw new Error(`${label} sync was not fully confirmed by the server.`);
  }
  return result.ids[0];
}

function withoutNullish<T extends Record<string, unknown>>(value: T) {
  return Object.fromEntries(
    Object.entries(value).filter(([, field]) => field !== null && field !== undefined),
  );
}

function productName(item: CornEntryLocal | SoybeanEntryLocal | CottonEntryLocal) {
  if ("hybridName" in item) return item.hybridName;
  return item.varietyName;
}

function productSupplier(item: CornEntryLocal | SoybeanEntryLocal | CottonEntryLocal) {
  if ("company" in item) return item.company;
  return "supplier" in item ? item.supplier : null;
}

const CLIENT_FIELDS = new Set([
  "serverId",
  "syncStatus",
  "lastSyncError",
  "syncAttempts",
  "lastSyncAttemptAt",
  "createdAt",
  "updatedAt",
]);

function apiPayload<T extends Record<string, unknown>>(value: T) {
  return withoutNullish(
    Object.fromEntries(Object.entries(value).filter(([key]) => !CLIENT_FIELDS.has(key))),
  );
}

function ratingRows(item: CornEntryLocal | SoybeanEntryLocal | CottonEntryLocal) {
  const ignored = new Set([
    ...CLIENT_FIELDS,
    "localId",
    "crop",
    "supplier",
    "company",
    "hybridName",
    "varietyName",
    "traits",
    "rm",
    "maturity",
    "photoPath",
    "photoPaths",
    "notes",
    "location",
    "locationLocalId",
    "latitude",
    "longitude",
    "city",
    "state",
    "soilTexture",
    "sourceImportLocalId",
    "sourceFileName",
    "importConfidence",
    "sourceRows",
  ]);
  return Object.entries(item)
    .filter(([key, value]) => !ignored.has(key) && typeof value === "number")
    .map(([metric, value]) => ({
      localId: `${item.localId}:rating:${metric}`,
      productLocalId: item.localId,
      locationLocalId: item.locationLocalId ?? undefined,
      metric,
      value: Number(value),
    }));
}

async function syncProduct(item: CornEntryLocal | SoybeanEntryLocal | CottonEntryLocal) {
  const payload = apiPayload(item as unknown as Record<string, unknown>);
  let serverId: number | undefined;

  if (item.crop === "corn") {
    const result = await syncCornEntries({
      entries: [payload as unknown as Parameters<typeof syncCornEntries>[0]["entries"][number]],
    });
    serverId = confirmedId(result, 1, "Product");
  } else if (item.crop === "soybean") {
    const result = await syncSoybeanEntries({
      entries: [payload as unknown as Parameters<typeof syncSoybeanEntries>[0]["entries"][number]],
    });
    serverId = confirmedId(result, 1, "Product");
  } else {
    const result = await syncCottonEntries({
      entries: [payload as unknown as Parameters<typeof syncCottonEntries>[0]["entries"][number]],
    });
    serverId = confirmedId(result, 1, "Product");
  }

  const normalized = await syncProducts({
    entries: [
      {
        localId: item.localId,
        crop: item.crop,
        name: productName(item),
        supplier: productSupplier(item) ?? undefined,
        locationLocalId: item.locationLocalId ?? undefined,
      },
    ],
  });
  confirmedId(normalized, 1, "Normalized product");

  const importData = item as typeof item & {
    sourceImportLocalId?: string | null;
    sourceFileName?: string | null;
    sourceRows?: PlotSourceRow[];
  };
  if (importData.sourceImportLocalId && importData.sourceFileName) {
    const sourcesByImport = new Map<string, PlotSourceRow[]>();
    for (const source of importData.sourceRows ?? []) {
      const importId = source.sourceImportLocalId || importData.sourceImportLocalId;
      sourcesByImport.set(importId, [...(sourcesByImport.get(importId) ?? []), source]);
    }
    if (sourcesByImport.size === 0) sourcesByImport.set(importData.sourceImportLocalId, []);
    const importEntries = [...sourcesByImport].map(([localId, sources]) => {
      const sourceName = sources[0]?.sourceName || importData.sourceFileName as string;
      return {
        localId,
        sourceName,
        sourceType: sourceName.split(".").pop()?.toLowerCase() || "unknown",
        importedAt: item.createdAt,
        metadata: JSON.stringify({
          crop: item.crop,
          locationLocalId: item.locationLocalId ?? null,
        }),
      };
    });
    const importResult = await syncSourceImports({
      entries: importEntries,
    });
    confirmedId(importResult, importEntries.length, "Source import");

    if (importData.sourceRows?.length) {
      const sourceEntries = importData.sourceRows.map((source, index) => ({
        localId: `${source.sourceImportLocalId || importData.sourceImportLocalId}:${item.localId}:${source.sheet || "default"}:${source.rowNumber}:${index}`,
        sourceImportLocalId: source.sourceImportLocalId || importData.sourceImportLocalId as string,
        productLocalId: item.localId,
        rowNumber: source.rowNumber,
        payload: JSON.stringify({
          sourceName: source.sourceName,
          sheet: source.sheet,
          plot: source.plot,
          block: source.block,
          replicate: source.replicate,
          row: source.row,
          raw: source.raw,
        }),
      }));
      const sourceResult = await syncSourceRows({ entries: sourceEntries });
      confirmedId(sourceResult, sourceEntries.length, "Source row");
    }
  }

  const ratings = ratingRows(item);
  if (ratings.length) {
    const result = await syncRatings({ entries: ratings });
    confirmedId(result, ratings.length, "Rating");
  }

  const paths = item.photoPaths?.length
    ? item.photoPaths
    : item.photoPath
      ? [item.photoPath]
      : [];
  if (paths.length) {
    const photos = paths.map((objectPath, index) => ({
        localId: `${item.localId}:photo:${index}`,
        productLocalId: item.localId,
        locationLocalId: item.locationLocalId ?? undefined,
        objectPath,
      }));
    const result = await syncPhotos({ entries: photos });
    confirmedId(result, photos.length, "Photo");
  }

  return serverId;
}

async function syncOne(item: SyncQueueItem) {
  if (!(await markSyncItemSyncing(item))) return;
  if (item.operation === "delete") {
    try {
      await deleteSyncedRecord(item.entityType, item.localId);
      await discardSyncItem(item);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown delete sync error";
      await markSyncItemFailed(item, message);
      throw error;
    }
    return;
  }
  const entity = await getSyncEntity(item);
  if (!entity) {
    await discardSyncItem(item);
    return;
  }

  try {
    if (item.entityType === "location") {
      const location = entity as LocationLocal;
      const result = await syncLocations({
        entries: [
          {
            localId: location.localId,
            crop: location.crop,
            brandSupplierName: location.brandSupplierName,
            locationName: location.locationName,
            latitude: location.latitude,
            longitude: location.longitude,
            gpsAccuracyM: location.gpsAccuracyM ?? null,
            observationDate: location.observationDate ?? null,
            observer: location.observer ?? null,
            county: location.county ?? null,
            state: location.state ?? null,
            locationNotes: location.locationNotes ?? null,
          },
        ],
      });
      const serverId = confirmedId(result, 1, "Location");
      await markLocationAsSynced(location.localId, serverId, item.recordUpdatedAt);
      return;
    }

    const serverId = await syncProduct(
      entity as CornEntryLocal | SoybeanEntryLocal | CottonEntryLocal,
    );
    if (item.entityType === "corn") {
      await markAsSynced(item.localId, serverId, item.recordUpdatedAt);
    }
    if (item.entityType === "soybean") {
      await markSoybeanAsSynced(item.localId, serverId, item.recordUpdatedAt);
    }
    if (item.entityType === "cotton") {
      await markCottonAsSynced(item.localId, serverId, item.recordUpdatedAt);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown sync error";
    await markSyncItemFailed(item, message);
  }
}

export function drainSyncQueue() {
  if (activeDrain) return activeDrain;
  activeDrain = (async () => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    const queue = await getSyncQueueItems(true);
    for (const item of queue) await syncOne(item);
  })().finally(() => {
    activeDrain = null;
  });
  return activeDrain;
}

export async function retryAllFailedSyncs() {
  await retryFailedSyncItems();
  await drainSyncQueue();
}

export async function pullServerLocations() {
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  const locations = await listLocations();
  await mergeServerLocations(
    locations.map((location) => ({
      ...location,
      serverId: undefined,
      syncStatus: undefined,
    })),
  );
}