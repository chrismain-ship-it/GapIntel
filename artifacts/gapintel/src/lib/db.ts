import { openDB, type DBSchema, type IDBPDatabase } from 'idb';

export type CornEntryLocal = {
  localId: string; // uuid
  crop: string;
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
  notes?: string | null;
  location?: string | null;

  syncStatus: "pending" | "synced" | "error";
  serverId: number | null;
  createdAt: string;
  updatedAt: string;
};

interface GapIntelDB extends DBSchema {
  cornEntries: {
    key: string;
    value: CornEntryLocal;
    indexes: {
      'by-syncStatus': string;
      'by-createdAt': string;
    };
  };
}

let dbPromise: Promise<IDBPDatabase<GapIntelDB>> | null = null;

async function getDB() {
  if (!dbPromise) {
    dbPromise = openDB<GapIntelDB>('GapIntelDB', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('cornEntries')) {
          const store = db.createObjectStore('cornEntries', { keyPath: 'localId' });
          store.createIndex('by-syncStatus', 'syncStatus');
          store.createIndex('by-createdAt', 'createdAt');
        }
      },
    });
  }
  return dbPromise;
}

export async function getAllCornEntries(): Promise<CornEntryLocal[]> {
  const db = await getDB();
  const tx = db.transaction('cornEntries', 'readonly');
  const store = tx.objectStore('cornEntries');
  const index = store.index('by-createdAt');
  
  // Sort descending (newest first)
  let cursor = await index.openCursor(null, 'prev');
  const entries: CornEntryLocal[] = [];
  while (cursor) {
    entries.push(cursor.value);
    cursor = await cursor.continue();
  }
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
  const store = tx.objectStore('cornEntries');
  const index = store.index('by-syncStatus');
  return index.getAll('pending');
}

export async function markAsSynced(localId: string, serverId: number): Promise<void> {
  const db = await getDB();
  const entry = await db.get('cornEntries', localId);
  if (entry) {
    entry.syncStatus = 'synced';
    entry.serverId = serverId;
    entry.updatedAt = new Date().toISOString();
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
  const store = tx.objectStore('cornEntries');
  
  for (const entry of entries) {
    await store.put(entry);
  }
  await tx.done;
}
