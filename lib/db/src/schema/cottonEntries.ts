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

export const cottonEntriesTable = pgTable("cotton_entries", {
  id: serial("id").primaryKey(),
  localId: text("local_id").unique(),
  locationLocalId: text("location_local_id"),
  crop: text("crop").notNull().default("cotton"),
  company: text("company"),
  varietyName: text("variety_name").notNull(),
  herbicidePkg: text("herbicide_pkg"),
  btTraits: text("bt_traits"),
  maturity: text("maturity"),
  earlySeasonVigor: integer("early_season_vigor"),
  plantHeight: text("plant_height"),
  plantGrowthHabit: integer("plant_growth_habit"),
  determinacy: text("determinacy"),
  firstFruitingBranch: integer("first_fruiting_branch"),
  bollSize: text("boll_size"),
  stormResistance: integer("storm_resistance"),
  pgrSensitivity: text("pgr_sensitivity"),
  ginTurnout: real("gin_turnout"),
  stapleLengthIn: real("staple_length_in"),
  stapleLength: real("staple_length"),
  fiberStrength: real("fiber_strength"),
  micronaire: real("micronaire"),
  fiberUniformity: real("fiber_uniformity"),
  loanValuePotential: text("loan_value_potential"),
  bacterialBlightResistance: text("bacterial_blight_resistance"),
  fusariumWiltTolerance: text("fusarium_wilt_tolerance"),
  fusariumWiltRace4Response: text("fusarium_wilt_race4_response"),
  verticilliumWiltTolerance: integer("verticillium_wilt_tolerance"),
  targetSpotTolerance: text("target_spot_tolerance"),
  areolateMildewTolerance: text("areolate_mildew_tolerance"),
  rootKnotNematode: text("root_knot_nematode"),
  reniformNematode: text("reniform_nematode"),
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

export const insertCottonEntrySchema = createInsertSchema(cottonEntriesTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertCottonEntry = z.infer<typeof insertCottonEntrySchema>;
export type CottonEntry = typeof cottonEntriesTable.$inferSelect;
