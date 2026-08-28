import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, cottonEntriesTable } from "@workspace/db";
import {
  CreateCottonEntryBody,
  UpdateCottonEntryBody,
  UpdateCottonEntryParams,
  GetCottonEntryParams,
  DeleteCottonEntryParams,
  SyncCottonEntriesBody,
  ListCottonEntriesQueryParams,
  ImportCottonEntriesBody,
} from "@workspace/api-zod";
import { nextRevision, revisionPrecondition, sendSyncConflict } from "../lib/syncConflict";

const router: IRouter = Router();

function ser<T extends Record<string, any>>(data: T): T & { photoPaths: string | null } {
  const { photoPaths, ...rest } = data;
  return {
    ...rest,
    photoPaths: Array.isArray(photoPaths) && photoPaths.length ? JSON.stringify(photoPaths) : null,
  } as T & { photoPaths: string | null };
}
function des(row: Record<string, any>): Record<string, any> {
  return { ...row, photoPaths: row.photoPaths ? JSON.parse(row.photoPaths) : [] };
}

// List cotton entries
router.get("/cotton-entries", async (req, res): Promise<void> => {
  const query = ListCottonEntriesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  let rows = await db
    .select()
    .from(cottonEntriesTable)
    .orderBy(cottonEntriesTable.createdAt);

  if (query.data.search) {
    const search = query.data.search.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.varietyName.toLowerCase().includes(search) ||
        (r.company ?? "").toLowerCase().includes(search) ||
        (r.location ?? "").toLowerCase().includes(search),
    );
  }

  res.json(rows.map(des));
});

// Create cotton entry
router.post("/cotton-entries", async (req, res): Promise<void> => {
  const parsed = CreateCottonEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [entry] = await db
    .insert(cottonEntriesTable)
    .values({ ...ser(parsed.data), syncStatus: "synced" })
    .returning();

  res.status(201).json(des(entry));
});

// Sync (bulk upsert) cotton entries from local device
router.post("/cotton-entries/sync", async (req, res): Promise<void> => {
  const parsed = SyncCottonEntriesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const ids: number[] = [];
  const revisions: Record<string, string> = {};
  let errors = 0;

  for (const entry of parsed.data.entries) {
    try {
      const { expectedUpdatedAt, ...input } = entry;
      const values = { ...ser(input), syncStatus: "synced" };
      const query = db
        .insert(cottonEntriesTable)
        .values(values);
      const [upserted] = entry.localId
        ? await query
            .onConflictDoUpdate({
              target: cottonEntriesTable.localId,
              set: { ...values, updatedAt: nextRevision(cottonEntriesTable.updatedAt) },
              setWhere: revisionPrecondition(
                cottonEntriesTable.updatedAt,
                expectedUpdatedAt,
              ),
            })
            .returning()
        : await query.returning();
      if (!upserted && entry.localId) {
        const [current] = await db
          .select()
          .from(cottonEntriesTable)
          .where(eq(cottonEntriesTable.localId, entry.localId));
        sendSyncConflict(res, {
          entityType: "cotton",
          localId: entry.localId,
          expectedUpdatedAt: expectedUpdatedAt ?? undefined,
          currentRecord: current ? des(current) : null,
        });
        return;
      }
      ids.push(upserted.id);
      if (entry.localId) revisions[entry.localId] = upserted.updatedAt.toISOString();
    } catch {
      errors++;
    }
  }

  res.json({ synced: ids.length, errors, ids, revisions });
});

// Export all entries
router.get("/cotton-entries/export", async (_req, res): Promise<void> => {
  const entries = await db.select().from(cottonEntriesTable).orderBy(cottonEntriesTable.createdAt);
  res.json({ entries: entries.map(des), exportedAt: new Date().toISOString() });
});

// Import entries
router.post("/cotton-entries/import", async (req, res): Promise<void> => {
  const parsed = ImportCottonEntriesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  if (parsed.data.clearExisting) {
    await db.delete(cottonEntriesTable);
  }

  let imported = 0;
  for (const entry of parsed.data.entries) {
    try {
      await db.insert(cottonEntriesTable).values({ ...ser(entry), syncStatus: "synced" });
      imported++;
    } catch {
      // skip duplicates or invalid entries
    }
  }

  res.json({ imported });
});

// Get single cotton entry by localId (for cross-device detail view)
router.get("/cotton-entries/local/:localId", async (req, res): Promise<void> => {
  const { localId } = req.params;
  const [entry] = await db
    .select()
    .from(cottonEntriesTable)
    .where(eq(cottonEntriesTable.localId, localId));
  if (!entry) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(des(entry));
});

// Get single cotton entry
router.get("/cotton-entries/:id", async (req, res): Promise<void> => {
  const params = GetCottonEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [entry] = await db
    .select()
    .from(cottonEntriesTable)
    .where(eq(cottonEntriesTable.id, params.data.id));

  if (!entry) {
    res.status(404).json({ error: "Cotton entry not found" });
    return;
  }

  res.json(des(entry));
});

// Update cotton entry
router.patch("/cotton-entries/:id", async (req, res): Promise<void> => {
  const params = UpdateCottonEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateCottonEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [entry] = await db
    .update(cottonEntriesTable)
    .set({ ...ser(parsed.data as Record<string, any>), updatedAt: new Date() })
    .where(eq(cottonEntriesTable.id, params.data.id))
    .returning();

  if (!entry) {
    res.status(404).json({ error: "Cotton entry not found" });
    return;
  }

  res.json(des(entry));
});

// Delete cotton entry
router.delete("/cotton-entries/:id", async (req, res): Promise<void> => {
  const params = DeleteCottonEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [entry] = await db
    .delete(cottonEntriesTable)
    .where(eq(cottonEntriesTable.id, params.data.id))
    .returning();

  if (!entry) {
    res.status(404).json({ error: "Cotton entry not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
