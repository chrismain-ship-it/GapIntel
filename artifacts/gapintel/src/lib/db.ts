import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

// ─── Corn ─────────────────────────────────────────────────────────────────────
export type CornEntryLocal = {
  localId: string;
  crop: string;
  supplier?: string | null;
  hybridName: string;
  traits?: string | null;
  rm?: number | null;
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
  syncStatus: "pending" | "synced" | "error";
  serverId: number | null;
  createdAt: string;
  updatedAt: string;
};

// ─── Soybean ──────────────────────────────────────────────────────────────────
export type SoybeanEntryLocal = {
  localId: string;
  crop: string;
  supplier?: string | null;
  varietyName: string;
  maturity?: number | null;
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
  syncStatus: "pending" | "synced" | "error";
  serverId: number | null;
  createdAt: string;
  updatedAt: string;
};

// ─── Cotton ───────────────────────────────────────────────────────────────────
export type CottonEntryLocal = {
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
  syncStatus: "pending" | "synced" | "error";
  serverId: number | null;
  createdAt: string;
  updatedAt: string;
};

// ─── Locations ────────────────────────────────────────────────────────────────
export type LocationCrop = "corn" | "soybean";

export type LocationLocal = {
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
}

let dbPromise: Promise<IDBPDatabase<GapIntelDB>> | null = null;

async function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<GapIntelDB>('GapIntelDB', 4, {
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
      },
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
  await db.put("locations", location);
  return location.localId;
}

export async function deleteLocation(localId: string): Promise<void> {
  const db = await getDB();
  await db.delete("locations", localId);
}

export async function getPendingLocations(): Promise<LocationLocal[]> {
  const db = await getDB();
  const tx = db.transaction("locations", "readonly");
  const pending = await tx.objectStore("locations").index("by-syncStatus").getAll("pending");
  return pending;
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
  await db.put('cornEntries', entry);
  return entry.localId;
}

export async function deleteCornEntry(localId: string): Promise<void> {
  const db = await getDB();
  await db.delete('cornEntries', localId);
}

export async function getPendingEntries(): Promise<CornEntryLocal[]> {
  const db = await getDB();
  const tx = db.transaction('cornEntries', 'readonly');
  return tx.objectStore('cornEntries').index('by-syncStatus').getAll('pending');
}

export async function markAsSynced(localId: string, serverId: number): Promise<void> {
  const db = await getDB();
  const entry = await db.get('cornEntries', localId);
  if (entry) {
    entry.syncStatus = 'synced'; entry.serverId = serverId; entry.updatedAt = new Date().toISOString();
    await db.put('cornEntries', entry);
  }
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
  await db.put('soybeanEntries', entry);
  return entry.localId;
}

export async function deleteSoybeanEntry(localId: string): Promise<void> {
  const db = await getDB();
  await db.delete('soybeanEntries', localId);
}

export async function getPendingSoybeanEntries(): Promise<SoybeanEntryLocal[]> {
  const db = await getDB();
  const tx = db.transaction('soybeanEntries', 'readonly');
  return tx.objectStore('soybeanEntries').index('by-syncStatus').getAll('pending');
}

export async function markSoybeanAsSynced(localId: string, serverId: number): Promise<void> {
  const db = await getDB();
  const entry = await db.get('soybeanEntries', localId);
  if (entry) {
    entry.syncStatus = 'synced'; entry.serverId = serverId; entry.updatedAt = new Date().toISOString();
    await db.put('soybeanEntries', entry);
  }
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
  await db.put('cottonEntries', entry);
  return entry.localId;
}

export async function deleteCottonEntry(localId: string): Promise<void> {
  const db = await getDB();
  await db.delete('cottonEntries', localId);
}

export async function getPendingCottonEntries(): Promise<CottonEntryLocal[]> {
  const db = await getDB();
  const tx = db.transaction('cottonEntries', 'readonly');
  return tx.objectStore('cottonEntries').index('by-syncStatus').getAll('pending');
}

export async function markCottonAsSynced(localId: string, serverId: number): Promise<void> {
  const db = await getDB();
  const entry = await db.get('cottonEntries', localId);
  if (entry) {
    entry.syncStatus = 'synced'; entry.serverId = serverId; entry.updatedAt = new Date().toISOString();
    await db.put('cottonEntries', entry);
  }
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
