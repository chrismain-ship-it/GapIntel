import { Router, type IRouter } from "express";
import { asc, eq, inArray } from "drizzle-orm";
import {
  db,
  locationsTable,
  productsTable,
  sourceImportsTable,
  sourceRowsTable,
  ratingsTable,
  photosTable,
  cornEntriesTable,
  soybeanEntriesTable,
  cottonEntriesTable,
} from "@workspace/db";
import {
  CreateLocationBody,
  CreatePhotoBody,
  CreateProductBody,
  CreateRatingBody,
  CreateSourceImportBody,
  CreateSourceRowBody,
  GetLocationParams,
  SyncLocationsBody,
  SyncPhotosBody,
  SyncProductsBody,
  SyncRatingsBody,
  SyncSourceImportsBody,
  SyncSourceRowsBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

type Resource = {
  path: string;
  table: any;
  create: { safeParse: (input: unknown) => any };
  sync: { safeParse: (input: unknown) => any };
};

function registerResource({ path, table, create, sync }: Resource): void {
  router.get(path, async (_req, res): Promise<void> => {
    const rows = await db.select().from(table).orderBy(asc(table.createdAt));
    res.json(rows);
  });

  router.post(path, async (req, res): Promise<void> => {
    const parsed = create.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const rows = await (db.insert(table).values(parsed.data).returning() as Promise<any[]>);
    const row = rows[0];
    res.status(201).json(row);
  });

  router.post(`${path}/sync`, async (req, res): Promise<void> => {
    const parsed = sync.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }

    const ids: number[] = [];
    let errors = 0;
    for (const entry of parsed.data.entries) {
      try {
        const rows = await (db
          .insert(table)
          .values(entry)
          .onConflictDoUpdate({
            target: table.localId,
            set: { ...entry, updatedAt: new Date() },
          })
          .returning() as Promise<any[]>);
        const row = rows[0];
        ids.push(row.id);
      } catch {
        errors++;
      }
    }
    res.json({ synced: ids.length, errors, ids });
  });
}

registerResource({
  path: "/locations",
  table: locationsTable,
  create: CreateLocationBody,
  sync: SyncLocationsBody,
});

router.get("/locations/:localId", async (req, res): Promise<void> => {
  const params = GetLocationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [location] = await db
    .select()
    .from(locationsTable)
    .where(eq(locationsTable.localId, params.data.localId));
  if (!location) {
    res.status(404).json({ error: "Location not found" });
    return;
  }
  res.json(location);
});

registerResource({
  path: "/products",
  table: productsTable,
  create: CreateProductBody,
  sync: SyncProductsBody,
});
registerResource({
  path: "/source-imports",
  table: sourceImportsTable,
  create: CreateSourceImportBody,
  sync: SyncSourceImportsBody,
});
registerResource({
  path: "/source-rows",
  table: sourceRowsTable,
  create: CreateSourceRowBody,
  sync: SyncSourceRowsBody,
});
registerResource({
  path: "/ratings",
  table: ratingsTable,
  create: CreateRatingBody,
  sync: SyncRatingsBody,
});
registerResource({
  path: "/photos",
  table: photosTable,
  create: CreatePhotoBody,
  sync: SyncPhotosBody,
});

router.delete("/sync-records/:entityType/:localId", async (req, res): Promise<void> => {
  const { entityType, localId } = req.params;
  if (!["location", "corn", "soybean", "cotton"].includes(entityType) || !localId) {
    res.status(400).json({ error: "Invalid sync record identifier" });
    return;
  }

  await db.transaction(async (tx) => {
    if (entityType === "location") {
      const relatedProducts = await tx
        .select({ localId: productsTable.localId })
        .from(productsTable)
        .where(eq(productsTable.locationLocalId, localId));
      const productIds = relatedProducts.map((product) => product.localId);
      if (productIds.length) {
        await tx
          .update(sourceRowsTable)
          .set({ productLocalId: null })
          .where(inArray(sourceRowsTable.productLocalId, productIds));
        await tx.delete(photosTable).where(inArray(photosTable.productLocalId, productIds));
        await tx.delete(ratingsTable).where(inArray(ratingsTable.productLocalId, productIds));
      }
      await tx.delete(photosTable).where(eq(photosTable.locationLocalId, localId));
      await tx.delete(ratingsTable).where(eq(ratingsTable.locationLocalId, localId));
      await tx.delete(productsTable).where(eq(productsTable.locationLocalId, localId));
      await tx.delete(cornEntriesTable).where(eq(cornEntriesTable.locationLocalId, localId));
      await tx.delete(soybeanEntriesTable).where(eq(soybeanEntriesTable.locationLocalId, localId));
      await tx.delete(cottonEntriesTable).where(eq(cottonEntriesTable.locationLocalId, localId));
      await tx.delete(locationsTable).where(eq(locationsTable.localId, localId));
      return;
    }

    await tx
      .update(sourceRowsTable)
      .set({ productLocalId: null })
      .where(eq(sourceRowsTable.productLocalId, localId));
    await tx.delete(photosTable).where(eq(photosTable.productLocalId, localId));
    await tx.delete(ratingsTable).where(eq(ratingsTable.productLocalId, localId));
    await tx.delete(productsTable).where(eq(productsTable.localId, localId));

    const cropTable =
      entityType === "corn"
        ? cornEntriesTable
        : entityType === "soybean"
          ? soybeanEntriesTable
          : cottonEntriesTable;
    await tx.delete(cropTable).where(eq(cropTable.localId, localId));
  });

  res.status(204).end();
});

export default router;