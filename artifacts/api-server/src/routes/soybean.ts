import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, soybeanEntriesTable } from "@workspace/db";
import {
  CreateSoybeanEntryBody,
  UpdateSoybeanEntryBody,
  UpdateSoybeanEntryParams,
  GetSoybeanEntryParams,
  DeleteSoybeanEntryParams,
  SyncSoybeanEntriesBody,
  ListSoybeanEntriesQueryParams,
  ImportSoybeanEntriesBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

function ser(data: Record<string, any>): Record<string, any> {
  const { photoPaths, ...rest } = data;
  return { ...rest, photoPaths: Array.isArray(photoPaths) && photoPaths.length ? JSON.stringify(photoPaths) : null };
}
function des(row: Record<string, any>): Record<string, any> {
  return { ...row, photoPaths: row.photoPaths ? JSON.parse(row.photoPaths) : [] };
}

// List soybean entries
router.get("/soybean-entries", async (req, res): Promise<void> => {
  const query = ListSoybeanEntriesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  let rows = await db
    .select()
    .from(soybeanEntriesTable)
    .orderBy(soybeanEntriesTable.createdAt);

  if (query.data.search) {
    const search = query.data.search.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.varietyName.toLowerCase().includes(search) ||
        (r.supplier ?? "").toLowerCase().includes(search) ||
        (r.traits ?? "").toLowerCase().includes(search),
    );
  }

  res.json(rows.map(des));
});

// Create soybean entry
router.post("/soybean-entries", async (req, res): Promise<void> => {
  const parsed = CreateSoybeanEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [entry] = await db
    .insert(soybeanEntriesTable)
    .values({ ...ser(parsed.data), syncStatus: "synced" })
    .returning();

  res.status(201).json(des(entry));
});

// Sync (bulk upsert) soybean entries from local device
router.post("/soybean-entries/sync", async (req, res): Promise<void> => {
  const parsed = SyncSoybeanEntriesBody.safeParse(req.body);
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
          .from(soybeanEntriesTable)
          .where(eq(soybeanEntriesTable.localId, entry.localId));

        if (existing.length > 0) {
          const [updated] = await db
            .update(soybeanEntriesTable)
            .set({ ...ser(entry as Record<string, any>), syncStatus: "synced", updatedAt: new Date() })
            .where(eq(soybeanEntriesTable.localId, entry.localId))
            .returning();
          ids.push(updated.id);
          continue;
        }
      }

      const [inserted] = await db
        .insert(soybeanEntriesTable)
        .values({ ...ser(entry as Record<string, any>), syncStatus: "synced" })
        .returning();
      ids.push(inserted.id);
    } catch {
      errors++;
    }
  }

  res.json({ synced: ids.length, errors, ids });
});

// Export all entries
router.get("/soybean-entries/export", async (_req, res): Promise<void> => {
  const entries = await db.select().from(soybeanEntriesTable).orderBy(soybeanEntriesTable.createdAt);
  res.json({ entries: entries.map(des), exportedAt: new Date().toISOString() });
});

// Import entries
router.post("/soybean-entries/import", async (req, res): Promise<void> => {
  const parsed = ImportSoybeanEntriesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  if (parsed.data.clearExisting) {
    await db.delete(soybeanEntriesTable);
  }

  let imported = 0;
  for (const entry of parsed.data.entries) {
    try {
      await db.insert(soybeanEntriesTable).values({ ...ser(entry as Record<string, any>), syncStatus: "synced" });
      imported++;
    } catch {
      // skip duplicates or invalid entries
    }
  }

  res.json({ imported });
});

// Get single soybean entry by localId (for cross-device detail view)
router.get("/soybean-entries/local/:localId", async (req, res): Promise<void> => {
  const { localId } = req.params;
  const [entry] = await db
    .select()
    .from(soybeanEntriesTable)
    .where(eq(soybeanEntriesTable.localId, localId));
  if (!entry) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(des(entry));
});

// Get single soybean entry
router.get("/soybean-entries/:id", async (req, res): Promise<void> => {
  const params = GetSoybeanEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [entry] = await db
    .select()
    .from(soybeanEntriesTable)
    .where(eq(soybeanEntriesTable.id, params.data.id));

  if (!entry) {
    res.status(404).json({ error: "Soybean entry not found" });
    return;
  }

  res.json(des(entry));
});

// Update soybean entry
router.patch("/soybean-entries/:id", async (req, res): Promise<void> => {
  const params = UpdateSoybeanEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateSoybeanEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [entry] = await db
    .update(soybeanEntriesTable)
    .set({ ...ser(parsed.data as Record<string, any>), updatedAt: new Date() })
    .where(eq(soybeanEntriesTable.id, params.data.id))
    .returning();

  if (!entry) {
    res.status(404).json({ error: "Soybean entry not found" });
    return;
  }

  res.json(des(entry));
});

// Delete soybean entry
router.delete("/soybean-entries/:id", async (req, res): Promise<void> => {
  const params = DeleteSoybeanEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [entry] = await db
    .delete(soybeanEntriesTable)
    .where(eq(soybeanEntriesTable.id, params.data.id))
    .returning();

  if (!entry) {
    res.status(404).json({ error: "Soybean entry not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
