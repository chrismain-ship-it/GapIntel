import {
  integer,
  pgEnum,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

const auditColumns = {
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
};

export const locationCropEnum = pgEnum("location_crop", ["corn", "soybean"]);

export const locationsTable = pgTable("locations", {
  id: serial("id").primaryKey(),
  localId: text("local_id").notNull().unique(),
  crop: locationCropEnum("crop").notNull(),
  brandSupplierName: text("brand_supplier_name").notNull(),
  locationName: text("location_name").notNull(),
  latitude: real("latitude"),
  longitude: real("longitude"),
  gpsAccuracyM: real("gps_accuracy_m"),
  observationDate: text("observation_date"),
  observer: text("observer"),
  county: text("county"),
  state: text("state"),
  locationNotes: text("location_notes"),
  ...auditColumns,
});

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),
  localId: text("local_id").notNull().unique(),
  crop: text("crop").notNull(),
  name: text("name").notNull(),
  supplier: text("supplier"),
  locationLocalId: text("location_local_id").references(() => locationsTable.localId),
  ...auditColumns,
});

export const sourceImportsTable = pgTable("source_imports", {
  id: serial("id").primaryKey(),
  localId: text("local_id").notNull().unique(),
  sourceName: text("source_name").notNull(),
  sourceType: text("source_type"),
  importedAt: timestamp("imported_at"),
  metadata: text("metadata"),
  ...auditColumns,
});

export const sourceRowsTable = pgTable("source_rows", {
  id: serial("id").primaryKey(),
  localId: text("local_id").notNull().unique(),
  sourceImportLocalId: text("source_import_local_id")
    .notNull()
    .references(() => sourceImportsTable.localId),
  productLocalId: text("product_local_id").references(() => productsTable.localId),
  rowNumber: integer("row_number"),
  payload: text("payload"),
  ...auditColumns,
});

export const ratingsTable = pgTable("ratings", {
  id: serial("id").primaryKey(),
  localId: text("local_id").notNull().unique(),
  productLocalId: text("product_local_id")
    .notNull()
    .references(() => productsTable.localId),
  locationLocalId: text("location_local_id").references(() => locationsTable.localId),
  metric: text("metric").notNull(),
  value: real("value"),
  notes: text("notes"),
  ...auditColumns,
});

export const photosTable = pgTable("photos", {
  id: serial("id").primaryKey(),
  localId: text("local_id").notNull().unique(),
  productLocalId: text("product_local_id").references(() => productsTable.localId),
  locationLocalId: text("location_local_id").references(() => locationsTable.localId),
  objectPath: text("object_path").notNull(),
  caption: text("caption"),
  ...auditColumns,
});

function insertSchema(table: Parameters<typeof createInsertSchema>[0]) {
  return createInsertSchema(table).omit({ id: true, createdAt: true, updatedAt: true });
}

export const insertLocationSchema = insertSchema(locationsTable);
export const insertProductSchema = insertSchema(productsTable);
export const insertSourceImportSchema = insertSchema(sourceImportsTable);
export const insertSourceRowSchema = insertSchema(sourceRowsTable);
export const insertRatingSchema = insertSchema(ratingsTable);
export const insertPhotoSchema = insertSchema(photosTable);

export type InsertLocation = z.infer<typeof insertLocationSchema>;
export type InsertProduct = z.infer<typeof insertProductSchema>;
export type InsertSourceImport = z.infer<typeof insertSourceImportSchema>;
export type InsertSourceRow = z.infer<typeof insertSourceRowSchema>;
export type InsertRating = z.infer<typeof insertRatingSchema>;
export type InsertPhoto = z.infer<typeof insertPhotoSchema>;