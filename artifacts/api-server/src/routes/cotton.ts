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

const router: IRouter = Router();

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

  res.json(rows);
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
    .values({ ...parsed.data, syncStatus: "synced" })
    .returning();

  res.status(201).json(entry);
});

// Sync (bulk upsert) cotton entries from local device
router.post("/cotton-entries/sync", async (req, res): Promise<void> => {
  const parsed = SyncCottonEntriesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const ids: number[] = [];
  let errors = 0;

  for (const entry of parsed.data.entries) {
    try {
      if (entry.localId) {
        const existing = await db
          .select()
          .from(cottonEntriesTable)
          .where(eq(cottonEntriesTable.localId, entry.localId));

        if (existing.length > 0) {
          const [updated] = await db
            .update(cottonEntriesTable)
            .set({ ...entry, syncStatus: "synced", updatedAt: new Date() })
            .where(eq(cottonEntriesTable.localId, entry.localId))
            .returning();
          ids.push(updated.id);
          continue;
        }
      }

      const [inserted] = await db
        .insert(cottonEntriesTable)
        .values({ ...entry, syncStatus: "synced" })
        .returning();
      ids.push(inserted.id);
    } catch {
      errors++;
    }
  }

  res.json({ synced: ids.length, errors, ids });
});

// Export all entries
router.get("/cotton-entries/export", async (_req, res): Promise<void> => {
  const entries = await db.select().from(cottonEntriesTable).orderBy(cottonEntriesTable.createdAt);
  res.json({ entries, exportedAt: new Date().toISOString() });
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
      await db.insert(cottonEntriesTable).values({ ...entry, syncStatus: "synced" });
      imported++;
    } catch {
      // skip duplicates or invalid entries
    }
  }

  res.json({ imported });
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

  res.json(entry);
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
    .set({ ...parsed.data, updatedAt: new Date() })
    .where(eq(cottonEntriesTable.id, params.data.id))
    .returning();

  if (!entry) {
    res.status(404).json({ error: "Cotton entry not found" });
    return;
  }

  res.json(entry);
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
