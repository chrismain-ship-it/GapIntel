import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import {
  legacySnapshotMatchesAllRatings,
  legacySnapshotMatchesProduct,
  legacySnapshotMatchesRating,
  legacySnapshotMatchesServer,
} from "./syncReconciliation";

export type SyncEntityType = "location" | "corn" | "soybean" | "cotton";
export type SyncQueueStatus = "pending" | "syncing" | "failed";

export type SyncConflict = {
  code: "SYNC_CONFLICT";
  serverEntityType: string;
  parentEntityType: SyncEntityType;
  parentLocalId: string;
  localId: string;
  expectedUpdatedAt?: string;
  currentRecord: Record<string, unknown> | null;
};

export type SyncQueueItem = {
  id: string;
  entityType: SyncEntityType;
  localId: string;
  recordUpdatedAt: string;
  expectedUpdatedAt?: string | null;
  legacyServerSnapshot?: Record<string, unknown> | null;
  operation: "upsert" | "delete";
  status: SyncQueueStatus;
  attempts: number;
  lastError: string | null;
  conflict?: SyncConflict | null;
  nextRetryAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SyncSummary = {
  pending: number;
  failed: number;
  syncing: number;
  lastError: string | null;
  conflicts: SyncConflict[];
};

type SyncMetadata = {
  lastSyncError?: string | null;
  syncAttempts?: number;
  lastSyncAttemptAt?: string | null;
  serverUpdatedAt?: string | null;
  normalizedServerUpdatedAt?: string | null;
  ratingRevisions?: Record<string, string>;
  locallyChangedFields?: string[];
  legacyServerSnapshot?: Record<string, unknown> | null;
};

export type PlotSourceRow = {
  sourceImportLocalId?: string;
  rowNumber: number;
  sheet?: string | null;
  plot?: string | null;
  block?: string | null;
  replicate?: string | null;
  row?: string | null;
  sourceName: string;
  raw: Record<string, string>;
};

export type ImportMetadata = {
  sourceImportLocalId: string;
  sourceFileName: string;
  sourceFileType: string;
  importConfidence: number | null;
  sourceRows: PlotSourceRow[];
};

// ─── Corn ─────────────────────────────────────────────────────────────────────
export type CornEntryLocal = SyncMetadata & {
  localId: string;
  crop: string;
  supplier?: string | null;
  hybridName: string;
  traits?: string | null;
  rm?: string | null;
  plantHeight?: string | null;
  earHeight?: string | null;
  earFlex?: string | null;
  emergence?: number | null;
  earlyVigor?: number | null;
  rootRating?: number | null;
  stalkRating?: number | null;
  staygreen?: number | null;
  testWeight?: number | null;
  droughtTolerance?: number | null;
  drydown?: number | null;
  dualPurpose?: string | null;
  greensnap?: number | null;
  gossWilt?: number | null;
  grayLeafSpot?: number | null;
  anthracnose?: number | null;
  nclb?: number | null;
  southernRust?: number | null;
  tarSpot?: number | null;
  earlyHarvest?: string | null;
  lateHarvest?: string | null;
  highYieldEnv?: string | null;
  lowYieldEnv?: string | null;
  highPhTolerance?: string | null;
  photoPath?: string | null;
  photoPaths?: string[];
  notes?: string | null;
  location?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  city?: string | null;
  state?: string | null;
  soilTexture?: string | null;
  locationLocalId?: string | null;
  sourceImportLocalId?: string | null;
  sourceFileName?: string | null;
  importConfidence?: number | null;
  sourceRows?: PlotSourceRow[];
  syncStatus: "pending" | "synced" | "error";
  serverId: number | null;
  createdAt: string;
  updatedAt: string;
};

// ─── Soybean ──────────────────────────────────────────────────────────────────
export type SoybeanEntryLocal = SyncMetadata & {
  localId: string;
  crop: string;
  supplier?: string | null;
  varietyName: string;
  maturity?: string | null;
  traits?: string | null;
  plantHeight?: string | null;
  plantType?: string | null;
  standability?: number | null;
  stressTolerance?: number | null;
  scnSource?: string | null;
  prrGene?: string | null;
  prrFieldTolerance?: number | null;
  emergence?: number | null;
  lowYieldEnv?: string | null;
  highYieldEnv?: string | null;
  ironDeficiencyChlorosis?: number | null;
  brownStemRot?: number | null;
  suddenDeathSyndrome?: number | null;
  soybeanWhiteMold?: number | null;
  frogeyeLeafSpot?: number | null;
  southernStemCanker?: number | null;
  rootKnotNematode?: number | null;
  excluder?: string | null;
  growthHabit?: string | null;
  photoPath?: string | null;
  photoPaths?: string[];
  notes?: string | null;
  location?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  city?: string | null;
  state?: string | null;
  soilTexture?: string | null;
  locationLocalId?: string | null;
  sourceImportLocalId?: string | null;
  sourceFileName?: string | null;
  importConfidence?: number | null;
  sourceRows?: PlotSourceRow[];
  syncStatus: "pending" | "synced" | "error";
  serverId: number | null;
  createdAt: string;
  updatedAt: string;
};

// ─── Cotton ───────────────────────────────────────────────────────────────────
export type CottonEntryLocal = SyncMetadata & {
  localId: string;
  crop: string;
  company?: string | null;
  varietyName: string;
  herbicidePkg?: string | null;
  btTraits?: string | null;
  maturity?: string | null;
  earlySeasonVigor?: number | null;
  plantHeight?: string | null;
  plantGrowthHabit?: number | null;
  determinacy?: string | null;
  firstFruitingBranch?: number | null;
  bollSize?: string | null;
  stormResistance?: number | null;
  pgrSensitivity?: string | null;
  ginTurnout?: number | null;
  stapleLengthIn?: number | null;
  stapleLength?: number | null;
  fiberStrength?: number | null;
  micronaire?: number | null;
  fiberUniformity?: number | null;
  loanValuePotential?: string | null;
  bacterialBlightResistance?: string | null;
  fusariumWiltTolerance?: string | null;
  fusariumWiltRace4Response?: string | null;
  verticilliumWiltTolerance?: number | null;
  targetSpotTolerance?: string | null;
  areolateMildewTolerance?: string | null;
  rootKnotNematode?: string | null;
  reniformNematode?: string | null;
  photoPath?: string | null;
  photoPaths?: string[];
  notes?: string | null;
  location?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  city?: string | null;
  state?: string | null;
  soilTexture?: string | null;
  locationLocalId?: string | null;
  syncStatus: "pending" | "synced" | "error";
  serverId: number | null;
  createdAt: string;
  updatedAt: string;
};

// ─── Locations ────────────────────────────────────────────────────────────────
export type LocationCrop = "corn" | "soybean";

export type LocationLocal = SyncMetadata & {
  localId: string;
  crop: LocationCrop;
  brandSupplierName: string;
  locationName: string;
  latitude: number | null;
  longitude: number | null;
  gpsAccuracyM?: number | null;
  observationDate?: string | null;
  observer?: string | null;
  county?: string | null;
  state?: string | null;
  locationNotes?: string | null;
  syncStatus: "local_only" | "pending" | "synced" | "failed";
  serverId: string | null;
  createdAt: string;
  updatedAt: string;
};

// ─── IDB Schema ───────────────────────────────────────────────────────────────
interface GapIntelDB extends DBSchema {
  cornEntries: {
    key: string;
    value: CornEntryLocal;
    indexes: { 'by-syncStatus': string; 'by-createdAt': string };
  };
  soybeanEntries: {
    key: string;
    value: SoybeanEntryLocal;
    indexes: { 'by-syncStatus': string; 'by-createdAt': string };
  };
  cottonEntries: {
    key: string;
    value: CottonEntryLocal;
    indexes: { 'by-syncStatus': string; 'by-createdAt': string };
  };
  locations: {
    key: string;
    value: LocationLocal;
    indexes: { 'by-crop': string; 'by-syncStatus': string; 'by-createdAt': string };
  };
  syncQueue: {
    key: string;
    value: SyncQueueItem;
    indexes: { 'by-status': string; 'by-entityType': string; 'by-updatedAt': string };
  };
}

let dbPromise: Promise<IDBPDatabase<GapIntelDB>> | null = null;

function queueId(entityType: SyncEntityType, localId: string) {
  return `${entityType}:${localId}`;
}

function createQueueItem(
  entityType: SyncEntityType,
  localId: string,
  recordUpdatedAt: string,
  operation: "upsert" | "delete" = "upsert",
  expectedUpdatedAt?: string | null,
  legacyServerSnapshot?: Record<string, unknown> | null,
): SyncQueueItem {
  const now = new Date().toISOString();
  return {
    id: queueId(entityType, localId),
    entityType,
    localId,
    recordUpdatedAt,
    expectedUpdatedAt,
    legacyServerSnapshot,
    operation,
    status: "pending",
    attempts: 0,
    lastError: null,
    conflict: null,
    nextRetryAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

function emitSyncChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("gapintel-sync-change"));
  }
}

const LOCAL_METADATA_FIELDS = new Set([
  "serverId",
  "serverUpdatedAt",
  "normalizedServerUpdatedAt",
  "ratingRevisions",
  "locallyChangedFields",
  "legacyServerSnapshot",
  "syncStatus",
  "lastSyncError",
  "syncAttempts",
  "lastSyncAttemptAt",
  "createdAt",
  "updatedAt",
]);

function withTrackedLocalChanges<T extends Record<string, unknown>>(
  current: T | undefined,
  incoming: T,
): T {
  if (!current) return incoming;
  const changed = new Set(current.locallyChangedFields as string[] | undefined);
  for (const [key, value] of Object.entries(incoming)) {
    if (LOCAL_METADATA_FIELDS.has(key)) continue;
    if (JSON.stringify(value) !== JSON.stringify(current[key])) changed.add(key);
  }
  return {
    ...incoming,
    serverId: current.serverId ?? incoming.serverId,
    serverUpdatedAt: current.serverUpdatedAt ?? incoming.serverUpdatedAt,
    normalizedServerUpdatedAt:
      current.normalizedServerUpdatedAt ?? incoming.normalizedServerUpdatedAt,
    ratingRevisions: current.ratingRevisions ?? incoming.ratingRevisions,
    legacyServerSnapshot:
      current.legacyServerSnapshot ?? incoming.legacyServerSnapshot,
    locallyChangedFields: [...changed],
  };
}

function createLegacyServerSnapshot(record: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(record).filter(([key]) => !LOCAL_METADATA_FIELDS.has(key)),
  );
}

async function getDB() {
  if (!dbPromise) {
    let shouldMigrateLegacyQueue = false;
    let shouldCaptureLegacySnapshots = false;
    dbPromise = openDB<GapIntelDB>('GapIntelDB', 10, {
      upgrade(db, oldVersion) {
        shouldCaptureLegacySnapshots = oldVersion > 0 && oldVersion < 10;
        if (oldVersion < 1) {
          if (!db.objectStoreNames.contains('cornEntries')) {
            const store = db.createObjectStore('cornEntries', { keyPath: 'localId' });
            store.createIndex('by-syncStatus', 'syncStatus');
            store.createIndex('by-createdAt', 'createdAt');
          }
        }
        if (oldVersion < 2) {
          if (!db.objectStoreNames.contains('soybeanEntries')) {
            const store = db.createObjectStore('soybeanEntries', { keyPath: 'localId' });
            store.createIndex('by-syncStatus', 'syncStatus');
            store.createIndex('by-createdAt', 'createdAt');
          }
        }
        if (oldVersion < 3) {
          if (!db.objectStoreNames.contains('cottonEntries')) {
            const store = db.createObjectStore('cottonEntries', { keyPath: 'localId' });
            store.createIndex('by-syncStatus', 'syncStatus');
            store.createIndex('by-createdAt', 'createdAt');
          }
        }
        if (oldVersion < 4) {
          if (!db.objectStoreNames.contains('locations')) {
            const store = db.createObjectStore('locations', { keyPath: 'localId' });
            store.createIndex('by-crop', 'crop');
            store.createIndex('by-syncStatus', 'syncStatus');
            store.createIndex('by-createdAt', 'createdAt');
          }
        }
        if (oldVersion < 5 && !db.objectStoreNames.contains("syncQueue")) {
          shouldMigrateLegacyQueue = oldVersion > 0;
          const queue = db.createObjectStore("syncQueue", { keyPath: "id" });
          queue.createIndex("by-status", "status");
          queue.createIndex("by-entityType", "entityType");
          queue.createIndex("by-updatedAt", "updatedAt");
        }
        if (oldVersion >= 5 && oldVersion < 7) shouldMigrateLegacyQueue = true;
      },
    }).then(async (db) => {
      if (!shouldMigrateLegacyQueue && !shouldCaptureLegacySnapshots) return db;
      const stores: Array<{
        name: "locations" | "cornEntries" | "soybeanEntries" | "cottonEntries";
        type: SyncEntityType;
      }> = [
        { name: "locations", type: "location" },
        { name: "cornEntries", type: "corn" },
        { name: "soybeanEntries", type: "soybean" },
        { name: "cottonEntries", type: "cotton" },
      ];
      const tx = db.transaction(
        ["locations", "cornEntries", "soybeanEntries", "cottonEntries", "syncQueue"],
        "readwrite",
      );
      const queue = tx.objectStore("syncQueue");
      for (const store of stores) {
        const records = await tx.objectStore(store.name).getAll();
        for (const record of records) {
          const value = record as typeof record & {
            localId: string;
            syncStatus: string;
            updatedAt: string;
            serverUpdatedAt?: string | null;
            legacyServerSnapshot?: Record<string, unknown> | null;
          };
          if (
            shouldCaptureLegacySnapshots &&
            value.syncStatus === "synced" &&
            !value.serverUpdatedAt &&
            !value.legacyServerSnapshot
          ) {
            value.legacyServerSnapshot = createLegacyServerSnapshot(
              value as unknown as Record<string, unknown>,
            );
            await tx.objectStore(store.name).put(value);
          }
          if (shouldMigrateLegacyQueue && value.syncStatus !== "synced") {
            const item = createQueueItem(store.type, value.localId, value.updatedAt);
            if (value.syncStatus === "error" || value.syncStatus === "failed") {
              item.status = "failed";
            }
            await queue.put(item);
          }
        }
      }
      await tx.done;
      return db;
    });
  }
  return dbPromise;
}

type ServerRevisionRecord = {
  id: number;
  localId?: string | null;
  updatedAt: string;
  locationLocalId?: string | null;
};

export async function needsLegacyRevisionHydration(): Promise<boolean> {
  const db = await getDB();
  const tx = db.transaction(
    ["locations", "cornEntries", "soybeanEntries", "cottonEntries", "syncQueue"],
    "readonly",
  );
  for (const storeName of [
    "locations",
    "cornEntries",
    "soybeanEntries",
    "cottonEntries",
  ] as const) {
    const records = await tx.objectStore(storeName).getAll();
    if (records.some((record) =>
      Boolean(record.legacyServerSnapshot) &&
      (
        !record.serverUpdatedAt ||
        (
          storeName !== "locations" &&
          (!record.normalizedServerUpdatedAt || record.ratingRevisions == null)
        )
      ),
    )) {
      await tx.done;
      return true;
    }
  }
  const queuedDeletes = await tx.objectStore("syncQueue").getAll();
  if (queuedDeletes.some((item) =>
    item.operation === "delete" &&
    !item.expectedUpdatedAt &&
    Boolean(item.legacyServerSnapshot),
  )) {
    await tx.done;
    return true;
  }
  await tx.done;
  return false;
}

export async function hydrateLegacyServerRecords(input: {
  locations: ServerRevisionRecord[];
  corn: ServerRevisionRecord[];
  soybean: ServerRevisionRecord[];
  cotton: ServerRevisionRecord[];
  products: ServerRevisionRecord[];
  ratings: Array<
    ServerRevisionRecord & {
      productLocalId?: string;
      metric?: string;
      value?: number | null;
    }
  >;
}): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    ["locations", "cornEntries", "soybeanEntries", "cottonEntries", "syncQueue"],
    "readwrite",
  );
  const products = new Map(
    input.products
      .filter((record): record is ServerRevisionRecord & { localId: string } =>
        typeof record.localId === "string",
      )
      .map((record) => [record.localId, record]),
  );
  const ratingRecords = new Map<
    string,
    Map<string, ServerRevisionRecord & { metric: string; value?: number | null }>
  >();
  for (const rating of input.ratings) {
    if (!rating.productLocalId || !rating.metric) continue;
    const productRatings = ratingRecords.get(rating.productLocalId) ?? new Map();
    productRatings.set(rating.metric, { ...rating, metric: rating.metric });
    ratingRecords.set(rating.productLocalId, productRatings);
  }
  const groups = [
    { store: "locations", entityType: "location", records: input.locations },
    { store: "cornEntries", entityType: "corn", records: input.corn },
    { store: "soybeanEntries", entityType: "soybean", records: input.soybean },
    { store: "cottonEntries", entityType: "cotton", records: input.cotton },
  ] as const;
  const serverByEntity = new Map<string, ServerRevisionRecord>();
  for (const group of groups) {
    const store = tx.objectStore(group.store);
    for (const serverRecord of group.records) {
      if (!serverRecord.localId) continue;
      serverByEntity.set(queueId(group.entityType, serverRecord.localId), serverRecord);
      const current = await store.get(serverRecord.localId);
      const queued = await tx.objectStore("syncQueue").get(
        queueId(group.entityType, serverRecord.localId),
      );
      const hasCompleteRevisions =
        !current?.legacyServerSnapshot &&
        Boolean(current?.serverUpdatedAt) &&
        (
          group.store === "locations" ||
          (
            Boolean(current?.normalizedServerUpdatedAt) &&
            current?.ratingRevisions != null
          )
        );
      if (
        !current ||
        hasCompleteRevisions ||
        (
          queued &&
          !legacySnapshotMatchesServer(
            current.legacyServerSnapshot,
            serverRecord as unknown as Record<string, unknown>,
          )
        )
      ) {
        continue;
      }
      const normalized = products.get(serverRecord.localId);
      const preserveLocal = Boolean(queued);
      const changedFields = new Set(current.locallyChangedFields ?? []);
      const normalizedChanged = [
        "crop",
        "supplier",
        "company",
        "hybridName",
        "varietyName",
        "locationLocalId",
      ].some((field) => changedFields.has(field));
      const normalizedMatches = legacySnapshotMatchesProduct(
        current.legacyServerSnapshot,
        normalized as unknown as Record<string, unknown> | undefined,
      );
      const reconciledRatingRevisions: Record<string, string> = {};
      for (const [metric, rating] of ratingRecords.get(serverRecord.localId) ?? []) {
        if (
          !preserveLocal ||
          legacySnapshotMatchesRating(
            current.legacyServerSnapshot,
            rating as unknown as Record<string, unknown>,
          ) ||
          !changedFields.has(metric)
        ) {
          reconciledRatingRevisions[metric] = rating.updatedAt;
        }
      }
      await store.put({
        ...serverRecord,
        ...(preserveLocal ? current : {}),
        serverId:
          group.store === "locations" ? String(serverRecord.id) : serverRecord.id,
        serverUpdatedAt: serverRecord.updatedAt,
        normalizedServerUpdatedAt:
          group.store === "locations"
            ? undefined
            : !preserveLocal || normalizedMatches || !normalizedChanged
              ? normalized?.updatedAt ?? null
              : null,
        ratingRevisions:
          group.store === "locations" ? undefined : reconciledRatingRevisions,
        syncStatus: preserveLocal ? current.syncStatus : "synced",
        locallyChangedFields: preserveLocal ? current.locallyChangedFields : [],
        lastSyncError: null,
        legacyServerSnapshot: null,
      } as never);
    }
  }
  const queue = tx.objectStore("syncQueue");
  for (const item of await queue.getAll()) {
    if (
      item.operation !== "delete" ||
      item.expectedUpdatedAt ||
      !item.legacyServerSnapshot
    ) {
      continue;
    }
    const serverRecord = serverByEntity.get(item.id);
    const normalized = products.get(item.localId);
    const allRatingsMatch = legacySnapshotMatchesAllRatings(
      item.legacyServerSnapshot,
      [...(ratingRecords.get(item.localId)?.values() ?? [])] as Array<
        Record<string, unknown>
      >,
    );
    // A legacy location snapshot cannot represent every resource that the
    // server cascades (for example photos). Require an explicit conflict choice
    // rather than silently hydrating a destructive delete.
    const locationChildrenMatch = item.entityType !== "location";
    if (
      serverRecord &&
      legacySnapshotMatchesServer(
        item.legacyServerSnapshot,
        serverRecord as unknown as Record<string, unknown>,
      ) &&
      locationChildrenMatch &&
      (
        item.entityType === "location" ||
        (
          legacySnapshotMatchesProduct(
            item.legacyServerSnapshot,
            normalized as unknown as Record<string, unknown> | undefined,
          ) &&
          allRatingsMatch
        )
      )
    ) {
      await queue.put({
        ...item,
        expectedUpdatedAt: serverRecord.updatedAt,
        legacyServerSnapshot: null,
        updatedAt: new Date().toISOString(),
      });
    }
  }
  await tx.done;
  emitSyncChange();
}

// ─── Location CRUD ────────────────────────────────────────────────────────────
export async function getAllLocations(crop?: LocationCrop): Promise<LocationLocal[]> {
  const db = await getDB();
  const tx = db.transaction("locations", "readonly");
  const index = tx.objectStore("locations").index("by-createdAt");
  let cursor = await index.openCursor(null, "prev");
  const locations: LocationLocal[] = [];
  while (cursor) {
    if (!crop || cursor.value.crop === crop) locations.push(cursor.value);
    cursor = await cursor.continue();
  }
  return locations;
}

export async function getLocation(localId: string): Promise<LocationLocal | undefined> {
  const db = await getDB();
  return db.get("locations", localId);
}

export async function saveLocation(location: LocationLocal): Promise<string> {
  const db = await getDB();
  const tx = db.transaction(["locations", "syncQueue"], "readwrite");
  const store = tx.objectStore("locations");
  const value = withTrackedLocalChanges(
    await store.get(location.localId),
    location as LocationLocal & Record<string, unknown>,
  ) as LocationLocal;
  await store.put(value);
  if (location.syncStatus !== "synced") {
    await tx.objectStore("syncQueue").put(createQueueItem("location", location.localId, location.updatedAt));
  }
  await tx.done;
  emitSyncChange();
  return location.localId;
}

export async function deleteLocation(localId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["locations", "syncQueue"], "readwrite");
  const location = await tx.objectStore("locations").get(localId);
  await tx.objectStore("locations").delete(localId);
  if (location) {
    await tx.objectStore("syncQueue").put(
      createQueueItem(
        "location",
        localId,
        new Date().toISOString(),
        "delete",
        location.serverUpdatedAt,
        location.legacyServerSnapshot,
      ),
    );
  } else {
    await tx.objectStore("syncQueue").delete(queueId("location", localId));
  }
  await tx.done;
  emitSyncChange();
}

export async function getPendingLocations(): Promise<LocationLocal[]> {
  const db = await getDB();
  const tx = db.transaction("locations", "readonly");
  const store = tx.objectStore("locations");
  const [pending, localOnly, failed] = await Promise.all([
    store.index("by-syncStatus").getAll("pending"),
    store.index("by-syncStatus").getAll("local_only"),
    store.index("by-syncStatus").getAll("failed"),
  ]);
  return [...pending, ...localOnly, ...failed];
}

export async function markLocationAsSynced(
  localId: string,
  serverId: number,
  expectedUpdatedAt?: string,
  serverUpdatedAt?: string,
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["locations", "syncQueue"], "readwrite");
  const location = await tx.objectStore("locations").get(localId);
  if (location && expectedUpdatedAt && location.updatedAt !== expectedUpdatedAt) {
    await tx.objectStore("syncQueue").put(createQueueItem("location", localId, location.updatedAt));
  } else {
    if (location) {
      location.syncStatus = "synced";
      location.serverId = String(serverId);
      location.serverUpdatedAt = serverUpdatedAt ?? location.serverUpdatedAt ?? null;
      location.locallyChangedFields = [];
      location.legacyServerSnapshot = null;
      location.lastSyncError = null;
      location.updatedAt = new Date().toISOString();
      await tx.objectStore("locations").put(location);
    }
    await tx.objectStore("syncQueue").delete(queueId("location", localId));
  }
  await tx.done;
  emitSyncChange();
}

export type ServerLocationLike = Omit<LocationLocal, "serverId" | "syncStatus"> & {
  id: number;
  syncStatus?: string;
};

export async function mergeServerLocations(locations: ServerLocationLike[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["locations", "syncQueue"], "readwrite");
  const store = tx.objectStore("locations");
  for (const location of locations) {
    const queued = await tx.objectStore("syncQueue").get(queueId("location", location.localId));
    if (queued?.operation === "delete") continue;
    const current = await store.get(location.localId);
    if (current && current.syncStatus !== "synced") continue;
    await store.put({
      ...location,
      serverId: String(location.id),
      serverUpdatedAt: location.updatedAt,
      syncStatus: "synced",
      lastSyncError: null,
    });
  }
  await tx.done;
}

// ─── Corn CRUD ────────────────────────────────────────────────────────────────
export async function getAllCornEntries(): Promise<CornEntryLocal[]> {
  const db = await getDB();
  const tx = db.transaction('cornEntries', 'readonly');
  const index = tx.objectStore('cornEntries').index('by-createdAt');
  let cursor = await index.openCursor(null, 'prev');
  const entries: CornEntryLocal[] = [];
  while (cursor) { entries.push(cursor.value); cursor = await cursor.continue(); }
  return entries;
}

export async function getCornEntry(localId: string): Promise<CornEntryLocal | undefined> {
  const db = await getDB();
  return db.get('cornEntries', localId);
}

export async function saveCornEntry(entry: CornEntryLocal): Promise<string> {
  const db = await getDB();
  const tx = db.transaction(["cornEntries", "syncQueue"], "readwrite");
  const store = tx.objectStore("cornEntries");
  const value = withTrackedLocalChanges(
    await store.get(entry.localId),
    entry as CornEntryLocal & Record<string, unknown>,
  ) as CornEntryLocal;
  await store.put(value);
  if (entry.syncStatus !== "synced") {
    await tx.objectStore("syncQueue").put(createQueueItem("corn", entry.localId, entry.updatedAt));
  }
  await tx.done;
  emitSyncChange();
  return entry.localId;
}

function normalizedImportPart(value: unknown) {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

function importedProductKey(
  locationLocalId: string | null | undefined,
  name: string,
  traits: string | null | undefined,
  rm: string | number | null | undefined,
) {
  return [
    normalizedImportPart(locationLocalId),
    normalizedImportPart(name),
    normalizedImportPart(traits),
    normalizedImportPart(rm),
  ].join("|");
}

function mergeSourceRows(current: PlotSourceRow[] = [], incoming: PlotSourceRow[] = []) {
  const rows = new Map<string, PlotSourceRow>();
  for (const row of [...current, ...incoming]) {
    const key = `${row.sourceImportLocalId ?? ""}|${row.sourceName}|${row.sheet ?? ""}|${row.rowNumber}|${JSON.stringify(row.raw)}`;
    rows.set(key, row);
  }
  return [...rows.values()];
}

function retainSourceImport(rows: PlotSourceRow[] = [], sourceImportLocalId?: string | null) {
  return rows.map((row) => ({
    ...row,
    sourceImportLocalId: row.sourceImportLocalId || sourceImportLocalId || undefined,
  }));
}

export async function saveImportedCornEntries(entries: CornEntryLocal[]): Promise<number> {
  const db = await getDB();
  const tx = db.transaction(["cornEntries", "syncQueue"], "readwrite");
  const store = tx.objectStore("cornEntries");
  const existing = await store.getAll();
  const byKey = new Map(
    existing.map((entry) => [
      importedProductKey(entry.locationLocalId, entry.hybridName, entry.traits, entry.rm),
      entry,
    ]),
  );
  for (const entry of entries) {
    const key = importedProductKey(entry.locationLocalId, entry.hybridName, entry.traits, entry.rm);
    const current = byKey.get(key);
    const value = current
      ? {
          ...current,
          sourceImportLocalId: entry.sourceImportLocalId,
          sourceFileName: entry.sourceFileName,
          importConfidence: Math.max(current.importConfidence ?? 0, entry.importConfidence ?? 0),
          sourceRows: mergeSourceRows(
            retainSourceImport(current.sourceRows, current.sourceImportLocalId),
            retainSourceImport(entry.sourceRows, entry.sourceImportLocalId),
          ),
          syncStatus: "pending" as const,
          updatedAt: entry.updatedAt,
        }
      : entry;
    await store.put(value);
    await tx.objectStore("syncQueue").put(createQueueItem("corn", value.localId, value.updatedAt));
    byKey.set(key, value);
  }
  await tx.done;
  emitSyncChange();
  return entries.length;
}

export async function deleteCornEntry(localId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["cornEntries", "syncQueue"], "readwrite");
  const entry = await tx.objectStore("cornEntries").get(localId);
  await tx.objectStore("cornEntries").delete(localId);
  if (entry) {
    await tx.objectStore("syncQueue").put(
      createQueueItem(
        "corn",
        localId,
        new Date().toISOString(),
        "delete",
        entry.serverUpdatedAt,
        entry.legacyServerSnapshot,
      ),
    );
  } else {
    await tx.objectStore("syncQueue").delete(queueId("corn", localId));
  }
  await tx.done;
  emitSyncChange();
}

export async function getPendingEntries(): Promise<CornEntryLocal[]> {
  const db = await getDB();
  const tx = db.transaction('cornEntries', 'readonly');
  const store = tx.objectStore("cornEntries");
  const [pending, errors] = await Promise.all([
    store.index("by-syncStatus").getAll("pending"),
    store.index("by-syncStatus").getAll("error"),
  ]);
  return [...pending, ...errors];
}

export async function markAsSynced(
  localId: string,
  serverId: number,
  expectedUpdatedAt?: string,
  serverUpdatedAt?: string,
  normalizedServerUpdatedAt?: string,
  ratingRevisions?: Record<string, string>,
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["cornEntries", "syncQueue"], "readwrite");
  const entry = await tx.objectStore("cornEntries").get(localId);
  if (entry && expectedUpdatedAt && entry.updatedAt !== expectedUpdatedAt) {
    await tx.objectStore("syncQueue").put(createQueueItem("corn", localId, entry.updatedAt));
  } else {
    if (entry) {
      entry.syncStatus = 'synced'; entry.serverId = serverId; entry.updatedAt = new Date().toISOString();
      entry.serverUpdatedAt = serverUpdatedAt ?? entry.serverUpdatedAt ?? null;
      entry.normalizedServerUpdatedAt =
        normalizedServerUpdatedAt ?? entry.normalizedServerUpdatedAt ?? null;
      entry.ratingRevisions = { ...entry.ratingRevisions, ...ratingRevisions };
      entry.locallyChangedFields = [];
      entry.legacyServerSnapshot = null;
      entry.lastSyncError = null;
      await tx.objectStore("cornEntries").put(entry);
    }
    await tx.objectStore("syncQueue").delete(queueId("corn", localId));
  }
  await tx.done;
  emitSyncChange();
}

export async function clearLocalData(): Promise<void> {
  const db = await getDB();
  await db.clear('cornEntries');
}

export async function importEntriesBulk(entries: CornEntryLocal[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('cornEntries', 'readwrite');
  for (const entry of entries) await tx.objectStore('cornEntries').put(entry);
  await tx.done;
}

// ─── Soybean CRUD ─────────────────────────────────────────────────────────────
export async function getAllSoybeanEntries(): Promise<SoybeanEntryLocal[]> {
  const db = await getDB();
  const tx = db.transaction('soybeanEntries', 'readonly');
  const index = tx.objectStore('soybeanEntries').index('by-createdAt');
  let cursor = await index.openCursor(null, 'prev');
  const entries: SoybeanEntryLocal[] = [];
  while (cursor) { entries.push(cursor.value); cursor = await cursor.continue(); }
  return entries;
}

export async function getSoybeanEntry(localId: string): Promise<SoybeanEntryLocal | undefined> {
  const db = await getDB();
  return db.get('soybeanEntries', localId);
}

export async function saveSoybeanEntry(entry: SoybeanEntryLocal): Promise<string> {
  const db = await getDB();
  const tx = db.transaction(["soybeanEntries", "syncQueue"], "readwrite");
  const store = tx.objectStore("soybeanEntries");
  const value = withTrackedLocalChanges(
    await store.get(entry.localId),
    entry as SoybeanEntryLocal & Record<string, unknown>,
  ) as SoybeanEntryLocal;
  await store.put(value);
  if (entry.syncStatus !== "synced") {
    await tx.objectStore("syncQueue").put(createQueueItem("soybean", entry.localId, entry.updatedAt));
  }
  await tx.done;
  emitSyncChange();
  return entry.localId;
}

export async function saveImportedSoybeanEntries(entries: SoybeanEntryLocal[]): Promise<number> {
  const db = await getDB();
  const tx = db.transaction(["soybeanEntries", "syncQueue"], "readwrite");
  const store = tx.objectStore("soybeanEntries");
  const existing = await store.getAll();
  const byKey = new Map(
    existing.map((entry) => [
      importedProductKey(entry.locationLocalId, entry.varietyName, entry.traits, entry.maturity),
      entry,
    ]),
  );
  for (const entry of entries) {
    const key = importedProductKey(entry.locationLocalId, entry.varietyName, entry.traits, entry.maturity);
    const current = byKey.get(key);
    const value = current
      ? {
          ...current,
          sourceImportLocalId: entry.sourceImportLocalId,
          sourceFileName: entry.sourceFileName,
          importConfidence: Math.max(current.importConfidence ?? 0, entry.importConfidence ?? 0),
          sourceRows: mergeSourceRows(
            retainSourceImport(current.sourceRows, current.sourceImportLocalId),
            retainSourceImport(entry.sourceRows, entry.sourceImportLocalId),
          ),
          syncStatus: "pending" as const,
          updatedAt: entry.updatedAt,
        }
      : entry;
    await store.put(value);
    await tx.objectStore("syncQueue").put(createQueueItem("soybean", value.localId, value.updatedAt));
    byKey.set(key, value);
  }
  await tx.done;
  emitSyncChange();
  return entries.length;
}

export async function deleteSoybeanEntry(localId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["soybeanEntries", "syncQueue"], "readwrite");
  const entry = await tx.objectStore("soybeanEntries").get(localId);
  await tx.objectStore("soybeanEntries").delete(localId);
  if (entry) {
    await tx.objectStore("syncQueue").put(
      createQueueItem(
        "soybean",
        localId,
        new Date().toISOString(),
        "delete",
        entry.serverUpdatedAt,
        entry.legacyServerSnapshot,
      ),
    );
  } else {
    await tx.objectStore("syncQueue").delete(queueId("soybean", localId));
  }
  await tx.done;
  emitSyncChange();
}

export async function getPendingSoybeanEntries(): Promise<SoybeanEntryLocal[]> {
  const db = await getDB();
  const tx = db.transaction('soybeanEntries', 'readonly');
  const store = tx.objectStore("soybeanEntries");
  const [pending, errors] = await Promise.all([
    store.index("by-syncStatus").getAll("pending"),
    store.index("by-syncStatus").getAll("error"),
  ]);
  return [...pending, ...errors];
}

export async function markSoybeanAsSynced(
  localId: string,
  serverId: number,
  expectedUpdatedAt?: string,
  serverUpdatedAt?: string,
  normalizedServerUpdatedAt?: string,
  ratingRevisions?: Record<string, string>,
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["soybeanEntries", "syncQueue"], "readwrite");
  const entry = await tx.objectStore("soybeanEntries").get(localId);
  if (entry && expectedUpdatedAt && entry.updatedAt !== expectedUpdatedAt) {
    await tx.objectStore("syncQueue").put(createQueueItem("soybean", localId, entry.updatedAt));
  } else {
    if (entry) {
      entry.syncStatus = 'synced'; entry.serverId = serverId; entry.updatedAt = new Date().toISOString();
      entry.serverUpdatedAt = serverUpdatedAt ?? entry.serverUpdatedAt ?? null;
      entry.normalizedServerUpdatedAt =
        normalizedServerUpdatedAt ?? entry.normalizedServerUpdatedAt ?? null;
      entry.ratingRevisions = { ...entry.ratingRevisions, ...ratingRevisions };
      entry.locallyChangedFields = [];
      entry.legacyServerSnapshot = null;
      entry.lastSyncError = null;
      await tx.objectStore("soybeanEntries").put(entry);
    }
    await tx.objectStore("syncQueue").delete(queueId("soybean", localId));
  }
  await tx.done;
  emitSyncChange();
}

export async function clearSoybeanLocalData(): Promise<void> {
  const db = await getDB();
  await db.clear('soybeanEntries');
}

export async function importSoybeanEntriesBulk(entries: SoybeanEntryLocal[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('soybeanEntries', 'readwrite');
  for (const entry of entries) await tx.objectStore('soybeanEntries').put(entry);
  await tx.done;
}

// ─── Cotton CRUD ──────────────────────────────────────────────────────────────
export async function getAllCottonEntries(): Promise<CottonEntryLocal[]> {
  const db = await getDB();
  const tx = db.transaction('cottonEntries', 'readonly');
  const index = tx.objectStore('cottonEntries').index('by-createdAt');
  let cursor = await index.openCursor(null, 'prev');
  const entries: CottonEntryLocal[] = [];
  while (cursor) { entries.push(cursor.value); cursor = await cursor.continue(); }
  return entries;
}

export async function getCottonEntry(localId: string): Promise<CottonEntryLocal | undefined> {
  const db = await getDB();
  return db.get('cottonEntries', localId);
}

export async function saveCottonEntry(entry: CottonEntryLocal): Promise<string> {
  const db = await getDB();
  const tx = db.transaction(["cottonEntries", "syncQueue"], "readwrite");
  const store = tx.objectStore("cottonEntries");
  const value = withTrackedLocalChanges(
    await store.get(entry.localId),
    entry as CottonEntryLocal & Record<string, unknown>,
  ) as CottonEntryLocal;
  await store.put(value);
  if (entry.syncStatus !== "synced") {
    await tx.objectStore("syncQueue").put(createQueueItem("cotton", entry.localId, entry.updatedAt));
  }
  await tx.done;
  emitSyncChange();
  return entry.localId;
}

export async function deleteCottonEntry(localId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["cottonEntries", "syncQueue"], "readwrite");
  const entry = await tx.objectStore("cottonEntries").get(localId);
  await tx.objectStore("cottonEntries").delete(localId);
  if (entry) {
    await tx.objectStore("syncQueue").put(
      createQueueItem(
        "cotton",
        localId,
        new Date().toISOString(),
        "delete",
        entry.serverUpdatedAt,
        entry.legacyServerSnapshot,
      ),
    );
  } else {
    await tx.objectStore("syncQueue").delete(queueId("cotton", localId));
  }
  await tx.done;
  emitSyncChange();
}

export async function getPendingCottonEntries(): Promise<CottonEntryLocal[]> {
  const db = await getDB();
  const tx = db.transaction('cottonEntries', 'readonly');
  const store = tx.objectStore("cottonEntries");
  const [pending, errors] = await Promise.all([
    store.index("by-syncStatus").getAll("pending"),
    store.index("by-syncStatus").getAll("error"),
  ]);
  return [...pending, ...errors];
}

export async function markCottonAsSynced(
  localId: string,
  serverId: number,
  expectedUpdatedAt?: string,
  serverUpdatedAt?: string,
  normalizedServerUpdatedAt?: string,
  ratingRevisions?: Record<string, string>,
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["cottonEntries", "syncQueue"], "readwrite");
  const entry = await tx.objectStore("cottonEntries").get(localId);
  if (entry && expectedUpdatedAt && entry.updatedAt !== expectedUpdatedAt) {
    await tx.objectStore("syncQueue").put(createQueueItem("cotton", localId, entry.updatedAt));
  } else {
    if (entry) {
      entry.syncStatus = 'synced'; entry.serverId = serverId; entry.updatedAt = new Date().toISOString();
      entry.serverUpdatedAt = serverUpdatedAt ?? entry.serverUpdatedAt ?? null;
      entry.normalizedServerUpdatedAt =
        normalizedServerUpdatedAt ?? entry.normalizedServerUpdatedAt ?? null;
      entry.ratingRevisions = { ...entry.ratingRevisions, ...ratingRevisions };
      entry.locallyChangedFields = [];
      entry.legacyServerSnapshot = null;
      entry.lastSyncError = null;
      await tx.objectStore("cottonEntries").put(entry);
    }
    await tx.objectStore("syncQueue").delete(queueId("cotton", localId));
  }
  await tx.done;
  emitSyncChange();
}

export async function clearCottonLocalData(): Promise<void> {
  const db = await getDB();
  await db.clear('cottonEntries');
}

export async function importCottonEntriesBulk(entries: CottonEntryLocal[]): Promise<void> {
  const db = await getDB();
  const tx = db.transaction('cottonEntries', 'readwrite');
  for (const entry of entries) await tx.objectStore('cottonEntries').put(entry);
  await tx.done;
}

// ─── Background sync queue ────────────────────────────────────────────────────
export async function getSyncQueueItems(includeFailed = false): Promise<SyncQueueItem[]> {
  const db = await getDB();
  const all = await db.getAllFromIndex("syncQueue", "by-updatedAt");
  const now = Date.now();
  return all
    .filter((item) => {
      if (item.status === "syncing") return false;
      if (item.conflict) return false;
      if (item.status === "failed" && !includeFailed) return false;
      return !item.nextRetryAt || new Date(item.nextRetryAt).getTime() <= now;
    })
    .sort((a, b) => {
      if (a.entityType === "location" && b.entityType !== "location") return -1;
      if (a.entityType !== "location" && b.entityType === "location") return 1;
      return a.createdAt.localeCompare(b.createdAt);
    });
}

export async function getPendingDeletionIds(): Promise<string[]> {
  const db = await getDB();
  const all = await db.getAll("syncQueue");
  return all
    .filter((item) => item.operation === "delete")
    .map((item) => `${item.entityType}:${item.localId}`);
}

export async function getSyncSummary(): Promise<SyncSummary> {
  const db = await getDB();
  const all = await db.getAll("syncQueue");
  return {
    pending: all.filter((item) => item.status === "pending").length,
    failed: all.filter((item) => item.status === "failed").length,
    syncing: all.filter((item) => item.status === "syncing").length,
    lastError:
      all
        .filter((item) => item.lastError)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0]?.lastError ?? null,
    conflicts: all.flatMap((item) => (item.conflict ? [item.conflict] : [])),
  };
}

export async function getSyncEntity(item: SyncQueueItem) {
  const db = await getDB();
  switch (item.entityType) {
    case "location":
      return db.get("locations", item.localId);
    case "corn":
      return db.get("cornEntries", item.localId);
    case "soybean":
      return db.get("soybeanEntries", item.localId);
    case "cotton":
      return db.get("cottonEntries", item.localId);
  }
}

export async function updatePendingSyncRevisions(
  entityType: SyncEntityType,
  localId: string,
  revisions: {
    serverUpdatedAt?: string;
    normalizedServerUpdatedAt?: string;
    ratingRevisions?: Record<string, string>;
  },
): Promise<void> {
  const db = await getDB();
  const storeName =
    entityType === "location"
      ? "locations"
      : (`${entityType}Entries` as
          | "cornEntries"
          | "soybeanEntries"
          | "cottonEntries");
  const tx = db.transaction(storeName, "readwrite");
  const entity = await tx.store.get(localId);
  if (entity) {
    if (revisions.serverUpdatedAt) entity.serverUpdatedAt = revisions.serverUpdatedAt;
    if (revisions.normalizedServerUpdatedAt) {
      entity.normalizedServerUpdatedAt = revisions.normalizedServerUpdatedAt;
    }
    if (revisions.ratingRevisions) {
      entity.ratingRevisions = {
        ...entity.ratingRevisions,
        ...revisions.ratingRevisions,
      };
    }
    await tx.store.put(entity as never);
  }
  await tx.done;
}

export async function markSyncItemSyncing(item: SyncQueueItem): Promise<boolean> {
  const db = await getDB();
  const tx = db.transaction("syncQueue", "readwrite");
  const current = await tx.store.get(item.id);
  if (!current || current.recordUpdatedAt !== item.recordUpdatedAt) {
    await tx.done;
    return false;
  }
  await tx.store.put({
    ...item,
    status: "syncing",
    updatedAt: new Date().toISOString(),
  });
  await tx.done;
  emitSyncChange();
  return true;
}

export async function markSyncItemFailed(
  item: SyncQueueItem,
  error: string,
  conflict?: SyncConflict,
): Promise<void> {
  const db = await getDB();
  const attempts = item.attempts + 1;
  const now = new Date();
  const retryDelayMs = Math.min(5 * 60_000, 5_000 * 2 ** Math.min(attempts - 1, 6));
  const tx = db.transaction(
    ["syncQueue", item.entityType === "location" ? "locations" : `${item.entityType}Entries`],
    "readwrite",
  );
  const entityStore =
    item.entityType === "location"
      ? tx.objectStore("locations")
      : item.entityType === "corn"
        ? tx.objectStore("cornEntries")
        : item.entityType === "soybean"
          ? tx.objectStore("soybeanEntries")
          : tx.objectStore("cottonEntries");
  const entity = await entityStore.get(item.localId);
  if (entity && entity.updatedAt !== item.recordUpdatedAt) {
    if (!conflict) {
      await tx.objectStore("syncQueue").put(
        createQueueItem(item.entityType, item.localId, entity.updatedAt),
      );
      await tx.done;
      emitSyncChange();
      return;
    }
  }
  if (entity) {
    entity.syncStatus = item.entityType === "location" ? "failed" : "error";
    entity.lastSyncError = error;
    entity.syncAttempts = attempts;
    entity.lastSyncAttemptAt = now.toISOString();
    await entityStore.put(entity as never);
  }
  await tx.objectStore("syncQueue").put({
    ...item,
    recordUpdatedAt: entity?.updatedAt ?? item.recordUpdatedAt,
    status: "failed",
    attempts,
    lastError: error,
    conflict: conflict ?? null,
    nextRetryAt: conflict ? null : new Date(now.getTime() + retryDelayMs).toISOString(),
    updatedAt: now.toISOString(),
  });
  await tx.done;
  emitSyncChange();
}

export async function discardSyncItem(item: SyncQueueItem): Promise<void> {
  const db = await getDB();
  const current = await db.get("syncQueue", item.id);
  if (current?.recordUpdatedAt === item.recordUpdatedAt) {
    await db.delete("syncQueue", item.id);
    emitSyncChange();
  }
}

export async function retryFailedSyncItems(): Promise<void> {
  const db = await getDB();
  const failed = await db.getAllFromIndex("syncQueue", "by-status", "failed");
  const tx = db.transaction("syncQueue", "readwrite");
  for (const item of failed) {
    if (item.conflict) continue;
    await tx.store.put({
      ...item,
      status: "pending",
      nextRetryAt: null,
      conflict: null,
      updatedAt: new Date().toISOString(),
    });
  }
  await tx.done;
  emitSyncChange();
}

export async function resolveSyncConflict(
  conflict: SyncConflict,
  resolution: "keep-local" | "reload-server",
): Promise<void> {
  const db = await getDB();
  const storeName =
    conflict.parentEntityType === "location"
      ? "locations"
      : (`${conflict.parentEntityType}Entries` as
          | "cornEntries"
          | "soybeanEntries"
          | "cottonEntries");
  const tx = db.transaction([storeName, "syncQueue"], "readwrite");
  const store = tx.objectStore(storeName);
  const entity = (await store.get(conflict.parentLocalId)) as
    | LocationLocal
    | CornEntryLocal
    | SoybeanEntryLocal
    | CottonEntryLocal
    | undefined;
  const current = conflict.currentRecord;
  const currentUpdatedAt =
    typeof current?.updatedAt === "string" ? current.updatedAt : undefined;

  if (!current || !currentUpdatedAt) {
    await tx.objectStore("syncQueue").delete(
      queueId(conflict.parentEntityType, conflict.parentLocalId),
    );
    await tx.done;
    emitSyncChange();
    return;
  }

  if (!entity) {
    if (resolution === "keep-local") {
      await tx.objectStore("syncQueue").put(
        createQueueItem(
          conflict.parentEntityType,
          conflict.parentLocalId,
          new Date().toISOString(),
          "delete",
          currentUpdatedAt,
        ),
      );
    } else {
      await store.put({
        ...current,
        localId: conflict.parentLocalId,
        serverId: typeof current.id === "number" ? current.id : null,
        serverUpdatedAt: currentUpdatedAt,
        syncStatus: "synced",
        lastSyncError: null,
        locallyChangedFields: [],
      } as never);
      await tx.objectStore("syncQueue").delete(
        queueId(conflict.parentEntityType, conflict.parentLocalId),
      );
    }
    await tx.done;
    emitSyncChange();
    return;
  }

  if (conflict.serverEntityType === "rating") {
    const metric = typeof current.metric === "string" ? current.metric : "";
    if (metric) {
      entity.ratingRevisions = {
        ...entity.ratingRevisions,
        [metric]: currentUpdatedAt,
      };
      if (resolution === "reload-server") {
        (entity as unknown as Record<string, unknown>)[metric] = current.value ?? null;
        entity.locallyChangedFields = entity.locallyChangedFields?.filter(
          (field) => field !== metric,
        );
      }
    }
    entity.syncStatus = "pending";
    entity.lastSyncError = null;
    entity.updatedAt = new Date().toISOString();
    await store.put(entity as never);
    await tx.objectStore("syncQueue").put(
      createQueueItem(conflict.parentEntityType, conflict.parentLocalId, entity.updatedAt),
    );
  } else if (resolution === "keep-local") {
    if (conflict.serverEntityType === "product") {
      entity.normalizedServerUpdatedAt = currentUpdatedAt;
    } else {
      const merged = {
        ...entity,
        ...current,
      } as typeof entity;
      for (const field of entity.locallyChangedFields ?? []) {
        (merged as unknown as Record<string, unknown>)[field] =
          (entity as unknown as Record<string, unknown>)[field];
      }
      Object.assign(entity, merged, {
        serverUpdatedAt: currentUpdatedAt,
        serverId: typeof current.id === "number" ? current.id : entity.serverId,
      });
    }
    entity.syncStatus = "pending";
    entity.lastSyncError = null;
    entity.updatedAt = new Date().toISOString();
    await store.put(entity as never);
    await tx.objectStore("syncQueue").put(
      createQueueItem(conflict.parentEntityType, conflict.parentLocalId, entity.updatedAt),
    );
  } else {
    const reloaded = {
      ...entity,
      ...current,
      localId: conflict.parentLocalId,
      serverId: typeof current.id === "number" ? current.id : entity.serverId,
      serverUpdatedAt: currentUpdatedAt,
      syncStatus: "synced",
      lastSyncError: null,
      locallyChangedFields: [],
    } as typeof entity;
    await store.put(reloaded as never);
    await tx.objectStore("syncQueue").delete(
      queueId(conflict.parentEntityType, conflict.parentLocalId),
    );
  }

  await tx.done;
  emitSyncChange();
}
