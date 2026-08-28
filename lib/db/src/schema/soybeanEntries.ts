import {
  pgTable,
  serial,
  text,
  integer,
  real,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const soybeanEntriesTable = pgTable("soybean_entries", {
  id: serial("id").primaryKey(),
  localId: text("local_id").unique(),
  locationLocalId: text("location_local_id"),
  crop: text("crop").notNull().default("soybean"),
  supplier: text("supplier"),
  varietyName: text("variety_name").notNull(),
  maturity: text("maturity"),
  traits: text("traits"),
  plantHeight: text("plant_height"),
  plantType: text("plant_type"),
  standability: integer("standability"),
  stressTolerance: integer("stress_tolerance"),
  scnSource: text("scn_source"),
  prrGene: text("prr_gene"),
  prrFieldTolerance: integer("prr_field_tolerance"),
  emergence: integer("emergence"),
  lowYieldEnv: text("low_yield_env"),
  highYieldEnv: text("high_yield_env"),
  ironDeficiencyChlorosis: integer("iron_deficiency_chlorosis"),
  brownStemRot: integer("brown_stem_rot"),
  suddenDeathSyndrome: integer("sudden_death_syndrome"),
  soybeanWhiteMold: integer("soybean_white_mold"),
  frogeyeLeafSpot: integer("frogeye_leaf_spot"),
  southernStemCanker: integer("southern_stem_canker"),
  rootKnotNematode: integer("root_knot_nematode"),
  excluder: text("excluder"),
  growthHabit: text("growth_habit"),
  ratingStatuses: text("rating_statuses"),
  photoPath: text("photo_path"),
  photoPaths: text("photo_paths"),
  notes: text("notes"),
  location: text("location"),
  latitude: real("latitude"),
  longitude: real("longitude"),
  city: text("city"),
  state: text("state"),
  soilTexture: text("soil_texture"),
  syncStatus: text("sync_status").notNull().default("synced"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertSoybeanEntrySchema = createInsertSchema(soybeanEntriesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertSoybeanEntry = z.infer<typeof insertSoybeanEntrySchema>;
export type SoybeanEntry = typeof soybeanEntriesTable.$inferSelect;
