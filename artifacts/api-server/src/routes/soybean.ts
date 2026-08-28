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
import { nextRevision, revisionPrecondition, sendSyncConflict } from "../lib/syncConflict";

const router: IRouter = Router();

const soybeanRatingFields = new Set([
  "plantHeight", "plantType", "standability", "stressTolerance", "emergence",
  "scnSource", "prrGene", "prrFieldTolerance", "ironDeficiencyChlorosis",
  "brownStemRot", "suddenDeathSyndrome", "soybeanWhiteMold", "frogeyeLeafSpot",
  "lowYieldEnv", "highYieldEnv", "southernStemCanker", "rootKnotNematode",
  "excluder", "growthHabit",
]);

function ser<T extends Record<string, any>>(
  data: T,
): Omit<T, "photoPaths" | "ratingStatuses"> & {
  photoPaths: string | null;
  ratingStatuses: string | null;
} {
  const { photoPaths, ratingStatuses, ...rest } = data;
  const suppliedStatuses =
    ratingStatuses && typeof ratingStatuses === "object" && !Array.isArray(ratingStatuses)
      ? ratingStatuses
      : {};
  const statuses = Object.fromEntries(
    Object.entries(suppliedStatuses).filter(
      ([field, status]) =>
        soybeanRatingFields.has(field) &&
        (status === "not_observed" || status === "not_applicable"),
    ),
  );
  const clearedRatings = Object.fromEntries(Object.keys(statuses).map((field) => [field, null]));
  return {
    ...rest,
    ...clearedRatings,
    photoPaths: Array.isArray(photoPaths) && photoPaths.length ? JSON.stringify(photoPaths) : null,
    ratingStatuses: Object.keys(statuses).length ? JSON.stringify(statuses) : null,
  } as Omit<T, "photoPaths" | "ratingStatuses"> & {
    photoPaths: string | null;
    ratingStatuses: string | null;
  };
}
function des(row: Record<string, any>): Record<string, any> {
  return {
    ...row,
    photoPaths: row.photoPaths ? JSON.parse(row.photoPaths) : [],
    ratingStatuses: row.ratingStatuses ? JSON.parse(row.ratingStatuses) : {},
  };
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
  const revisions: Record<string, string> = {};
  let errors = 0;

  for (const entry of parsed.data.entries) {
    try {
      const { expectedUpdatedAt, ...input } = entry;
      const values = { ...ser(input), syncStatus: "synced" };
      const query = db
        .insert(soybeanEntriesTable)
        .values(values);
      const [upserted] = entry.localId
        ? await query
            .onConflictDoUpdate({
              target: soybeanEntriesTable.localId,
              set: { ...values, updatedAt: nextRevision(soybeanEntriesTable.updatedAt) },
              setWhere: revisionPrecondition(
                soybeanEntriesTable.updatedAt,
                expectedUpdatedAt,
              ),
            })
            .returning()
        : await query.returning();
      if (!upserted && entry.localId) {
        const [current] = await db
          .select()
          .from(soybeanEntriesTable)
          .where(eq(soybeanEntriesTable.localId, entry.localId));
        sendSyncConflict(res, {
          entityType: "soybean",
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
      await db.insert(soybeanEntriesTable).values({ ...ser(entry), syncStatus: "synced" });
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
