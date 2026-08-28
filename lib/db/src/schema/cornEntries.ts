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

export const cornEntriesTable = pgTable("corn_entries", {
  id: serial("id").primaryKey(),
  localId: text("local_id").unique(),
  locationLocalId: text("location_local_id"),
  crop: text("crop").notNull().default("corn"),
  supplier: text("supplier"),
  hybridName: text("hybrid_name").notNull(),
  traits: text("traits"),
  rm: text("rm"),
  plantHeight: text("plant_height"),
  earHeight: text("ear_height"),
  earFlex: text("ear_flex"),
  emergence: integer("emergence"),
  earlyVigor: integer("early_vigor"),
  rootRating: integer("root_rating"),
  stalkRating: integer("stalk_rating"),
  staygreen: integer("staygreen"),
  testWeight: integer("test_weight"),
  droughtTolerance: integer("drought_tolerance"),
  drydown: integer("drydown"),
  dualPurpose: text("dual_purpose"),
  greensnap: integer("greensnap"),
  gossWilt: integer("goss_wilt"),
  grayLeafSpot: integer("gray_leaf_spot"),
  anthracnose: integer("anthracnose"),
  nclb: integer("nclb"),
  southernRust: integer("southern_rust"),
  tarSpot: integer("tar_spot"),
  earlyHarvest: text("early_harvest"),
  lateHarvest: text("late_harvest"),
  highYieldEnv: text("high_yield_env"),
  lowYieldEnv: text("low_yield_env"),
  highPhTolerance: text("high_ph_tolerance"),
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

export const insertCornEntrySchema = createInsertSchema(cornEntriesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCornEntry = z.infer<typeof insertCornEntrySchema>;
export type CornEntry = typeof cornEntriesTable.$inferSelect;
