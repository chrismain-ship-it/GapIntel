import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

export type SyncEntityType = "location" | "corn" | "soybean" | "cotton";
export type SyncQueueStatus = "pending" | "syncing" | "failed";

export type SyncQueueItem = {
  id: string;
  entityType: SyncEntityType;
  localId: string;
  recordUpdatedAt: string;
  operation: "upsert" | "delete";
  status: SyncQueueStatus;
  attempts: number;
  lastError: string | null;
  nextRetryAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SyncSummary = {
  pending: number;
  failed: number;
  syncing: number;
  lastError: string | null;
};

type SyncMetadata = {
  lastSyncError?: string | null;
  syncAttempts?: number;
  lastSyncAttemptAt?: string | null;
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
): SyncQueueItem {
  const now = new Date().toISOString();
  return {
    id: queueId(entityType, localId),
    entityType,
    localId,
    recordUpdatedAt,
    operation,
    status: "pending",
    attempts: 0,
    lastError: null,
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

async function getDB() {
  if (!dbPromise) {
    let shouldMigrateLegacyQueue = false;
    dbPromise = openDB<GapIntelDB>('GapIntelDB', 7, {
      upgrade(db, oldVersion) {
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
      if (!shouldMigrateLegacyQueue) return db;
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
          const value = record as { localId: string; syncStatus: string; updatedAt: string };
          if (value.syncStatus === "synced") continue;
          const item = createQueueItem(store.type, value.localId, value.updatedAt);
          if (value.syncStatus === "error" || value.syncStatus === "failed") item.status = "failed";
          await queue.put(item);
        }
      }
      await tx.done;
      return db;
    });
  }
  return dbPromise;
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
  await tx.objectStore("locations").put(location);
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
      createQueueItem("location", localId, new Date().toISOString(), "delete"),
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
  await tx.objectStore("cornEntries").put(entry);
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
      createQueueItem("corn", localId, new Date().toISOString(), "delete"),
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

export async function markAsSynced(localId: string, serverId: number, expectedUpdatedAt?: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["cornEntries", "syncQueue"], "readwrite");
  const entry = await tx.objectStore("cornEntries").get(localId);
  if (entry && expectedUpdatedAt && entry.updatedAt !== expectedUpdatedAt) {
    await tx.objectStore("syncQueue").put(createQueueItem("corn", localId, entry.updatedAt));
  } else {
    if (entry) {
      entry.syncStatus = 'synced'; entry.serverId = serverId; entry.updatedAt = new Date().toISOString();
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
  await tx.objectStore("soybeanEntries").put(entry);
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
      createQueueItem("soybean", localId, new Date().toISOString(), "delete"),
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
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["soybeanEntries", "syncQueue"], "readwrite");
  const entry = await tx.objectStore("soybeanEntries").get(localId);
  if (entry && expectedUpdatedAt && entry.updatedAt !== expectedUpdatedAt) {
    await tx.objectStore("syncQueue").put(createQueueItem("soybean", localId, entry.updatedAt));
  } else {
    if (entry) {
      entry.syncStatus = 'synced'; entry.serverId = serverId; entry.updatedAt = new Date().toISOString();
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
  await tx.objectStore("cottonEntries").put(entry);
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
      createQueueItem("cotton", localId, new Date().toISOString(), "delete"),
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
): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(["cottonEntries", "syncQueue"], "readwrite");
  const entry = await tx.objectStore("cottonEntries").get(localId);
  if (entry && expectedUpdatedAt && entry.updatedAt !== expectedUpdatedAt) {
    await tx.objectStore("syncQueue").put(createQueueItem("cotton", localId, entry.updatedAt));
  } else {
    if (entry) {
      entry.syncStatus = 'synced'; entry.serverId = serverId; entry.updatedAt = new Date().toISOString();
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

export async function markSyncItemFailed(item: SyncQueueItem, error: string): Promise<void> {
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
    await tx.objectStore("syncQueue").put(
      createQueueItem(item.entityType, item.localId, entity.updatedAt),
    );
    await tx.done;
    emitSyncChange();
    return;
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
    status: "failed",
    attempts,
    lastError: error,
    nextRetryAt: new Date(now.getTime() + retryDelayMs).toISOString(),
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
    await tx.store.put({
      ...item,
      status: "pending",
      nextRetryAt: null,
      updatedAt: new Date().toISOString(),
    });
  }
  await tx.done;
  emitSyncChange();
}
