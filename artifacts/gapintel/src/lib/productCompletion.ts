export type ProductCrop = "corn" | "soybean";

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

export function getProductCompletion(entry: Record<string, unknown>, crop: ProductCrop) {
  const fields = crop === "corn" ? CORN_COMPLETION_FIELDS : SOYBEAN_COMPLETION_FIELDS;
  const completed = fields.filter((field) => hasProductRating(entry[field])).length;
  const total = fields.length;
  return {
    completed,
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