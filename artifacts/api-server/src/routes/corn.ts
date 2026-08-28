import { Router, type IRouter } from "express";
import { eq, like, or } from "drizzle-orm";
import { db, cornEntriesTable } from "@workspace/db";
import {
  CreateCornEntryBody,
  UpdateCornEntryBody,
  UpdateCornEntryParams,
  GetCornEntryParams,
  DeleteCornEntryParams,
  SyncCornEntriesBody,
  ListCornEntriesQueryParams,
  ImportCornEntriesBody,
} from "@workspace/api-zod";
import { nextRevision, revisionPrecondition, sendSyncConflict } from "../lib/syncConflict";

const router: IRouter = Router();

const cornRatingFields = new Set([
  "plantHeight", "earHeight", "earFlex", "emergence", "earlyVigor", "rootRating",
  "stalkRating", "staygreen", "testWeight", "droughtTolerance", "drydown",
  "dualPurpose", "greensnap", "gossWilt", "grayLeafSpot", "anthracnose", "nclb",
  "southernRust", "tarSpot", "earlyHarvest", "lateHarvest", "highYieldEnv",
  "lowYieldEnv", "highPhTolerance",
]);

// Array/map fields are stored as JSON text in DB — serialize on write, parse on read.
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
        cornRatingFields.has(field) &&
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

// List corn entries
router.get("/corn-entries", async (req, res): Promise<void> => {
  const query = ListCornEntriesQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  let rows = await db
    .select()
    .from(cornEntriesTable)
    .orderBy(cornEntriesTable.createdAt);

  if (query.data.search) {
    const search = query.data.search.toLowerCase();
    rows = rows.filter(
      (r) =>
        r.hybridName.toLowerCase().includes(search) ||
        (r.traits ?? "").toLowerCase().includes(search),
    );
  }

  if (query.data.crop) {
    rows = rows.filter((r) => r.crop === query.data.crop);
  }

  res.json(rows.map(des));
});

// Create corn entry
router.post("/corn-entries", async (req, res): Promise<void> => {
  const parsed = CreateCornEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [entry] = await db
    .insert(cornEntriesTable)
    .values({ ...ser(parsed.data), syncStatus: "synced" })
    .returning();

  res.status(201).json(des(entry));
});

// Sync (bulk upsert) corn entries from local device
router.post("/corn-entries/sync", async (req, res): Promise<void> => {
  const parsed = SyncCornEntriesBody.safeParse(req.body);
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
        .insert(cornEntriesTable)
        .values(values);
      const [upserted] = entry.localId
        ? await query
            .onConflictDoUpdate({
              target: cornEntriesTable.localId,
              set: { ...values, updatedAt: nextRevision(cornEntriesTable.updatedAt) },
              setWhere: revisionPrecondition(
                cornEntriesTable.updatedAt,
                expectedUpdatedAt,
              ),
            })
            .returning()
        : await query.returning();
      if (!upserted && entry.localId) {
        const [current] = await db
          .select()
          .from(cornEntriesTable)
          .where(eq(cornEntriesTable.localId, entry.localId));
        sendSyncConflict(res, {
          entityType: "corn",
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
router.get("/corn-entries/export", async (_req, res): Promise<void> => {
  const entries = await db.select().from(cornEntriesTable).orderBy(cornEntriesTable.createdAt);
  res.json({ entries: entries.map(des), exportedAt: new Date().toISOString() });
});

// Import entries
router.post("/corn-entries/import", async (req, res): Promise<void> => {
  const parsed = ImportCornEntriesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  if (parsed.data.clearExisting) {
    await db.delete(cornEntriesTable);
  }

  let imported = 0;
  for (const entry of parsed.data.entries) {
    try {
      await db.insert(cornEntriesTable).values({ ...ser(entry), syncStatus: "synced" });
      imported++;
    } catch {
      // skip duplicates or invalid entries
    }
  }

  res.json({ imported });
});

// Get single corn entry by localId (for cross-device detail view)
router.get("/corn-entries/local/:localId", async (req, res): Promise<void> => {
  const { localId } = req.params;
  const [entry] = await db
    .select()
    .from(cornEntriesTable)
    .where(eq(cornEntriesTable.localId, localId));
  if (!entry) {
    res.status(404).json({ error: "Not found" });
    return;
  }
  res.json(des(entry));
});

// Get single corn entry
router.get("/corn-entries/:id", async (req, res): Promise<void> => {
  const params = GetCornEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [entry] = await db
    .select()
    .from(cornEntriesTable)
    .where(eq(cornEntriesTable.id, params.data.id));

  if (!entry) {
    res.status(404).json({ error: "Corn entry not found" });
    return;
  }

  res.json(des(entry));
});

// Update corn entry
router.patch("/corn-entries/:id", async (req, res): Promise<void> => {
  const params = UpdateCornEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateCornEntryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [entry] = await db
    .update(cornEntriesTable)
    .set({ ...ser(parsed.data as Record<string, any>), updatedAt: new Date() })
    .where(eq(cornEntriesTable.id, params.data.id))
    .returning();

  if (!entry) {
    res.status(404).json({ error: "Corn entry not found" });
    return;
  }

  res.json(des(entry));
});

// Delete corn entry
router.delete("/corn-entries/:id", async (req, res): Promise<void> => {
  const params = DeleteCornEntryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [entry] = await db
    .delete(cornEntriesTable)
    .where(eq(cornEntriesTable.id, params.data.id))
    .returning();

  if (!entry) {
    res.status(404).json({ error: "Corn entry not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
