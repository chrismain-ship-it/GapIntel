export type ProductCrop = "corn" | "soybean";
export type RatingSkipStatus = "not_observed" | "not_applicable";
export type RatingStatusMap = Record<string, RatingSkipStatus>;

export const RATING_SKIP_LABELS: Record<RatingSkipStatus, string> = {
  not_observed: "Not observed",
  not_applicable: "Not applicable",
};

export const CORN_COMPLETION_FIELDS = [
  "plantHeight",
  "earHeight",
  "earFlex",
  "emergence",
  "earlyVigor",
  "rootRating",
  "stalkRating",
  "staygreen",
  "testWeight",
  "droughtTolerance",
  "drydown",
  "dualPurpose",
  "greensnap",
  "gossWilt",
  "grayLeafSpot",
  "anthracnose",
  "nclb",
  "southernRust",
  "tarSpot",
  "earlyHarvest",
  "lateHarvest",
  "highYieldEnv",
  "lowYieldEnv",
  "highPhTolerance",
] as const;

export const SOYBEAN_COMPLETION_FIELDS = [
  "plantHeight",
  "plantType",
  "growthHabit",
  "standability",
  "stressTolerance",
  "emergence",
  "scnSource",
  "prrGene",
  "prrFieldTolerance",
  "lowYieldEnv",
  "highYieldEnv",
  "excluder",
  "ironDeficiencyChlorosis",
  "brownStemRot",
  "suddenDeathSyndrome",
  "soybeanWhiteMold",
  "frogeyeLeafSpot",
  "southernStemCanker",
  "rootKnotNematode",
] as const;

export function hasProductRating(value: unknown) {
  if (Array.isArray(value)) return value.length > 0;
  return value !== null && value !== undefined && value !== "" && value !== 0;
}

export function isRatingSkipStatus(value: unknown): value is RatingSkipStatus {
  return value === "not_observed" || value === "not_applicable";
}

export function getRatingSkipStatus(
  entry: Record<string, unknown>,
  field: string,
): RatingSkipStatus | undefined {
  const statuses = entry.ratingStatuses;
  if (!statuses || typeof statuses !== "object" || Array.isArray(statuses)) return undefined;
  const status = (statuses as Record<string, unknown>)[field];
  return isRatingSkipStatus(status) ? status : undefined;
}

export function getProductCompletion(entry: Record<string, unknown>, crop: ProductCrop) {
  const fields = crop === "corn" ? CORN_COMPLETION_FIELDS : SOYBEAN_COMPLETION_FIELDS;
  const rated = fields.filter(
    (field) => !getRatingSkipStatus(entry, field) && hasProductRating(entry[field]),
  ).length;
  const notObserved = fields.filter(
    (field) => getRatingSkipStatus(entry, field) === "not_observed",
  ).length;
  const notApplicable = fields.filter(
    (field) => getRatingSkipStatus(entry, field) === "not_applicable",
  ).length;
  const skipped = notObserved + notApplicable;
  const completed = rated + skipped;
  const total = fields.length;
  return {
    completed,
    rated,
    skipped,
    notObserved,
    notApplicable,
    total,
    percent: Math.round((completed / total) * 100),
    status: completed === 0 ? "not_started" : completed === total ? "complete" : "in_progress",
  } as const;
}

export function compareProductOrder(a: Record<string, any>, b: Record<string, any>) {
  const aRow = a.sourceRows?.[0]?.rowNumber;
  const bRow = b.sourceRows?.[0]?.rowNumber;
  if (typeof aRow === "number" && typeof bRow === "number" && aRow !== bRow) return aRow - bRow;
  return String(a.createdAt || "").localeCompare(String(b.createdAt || ""));
}