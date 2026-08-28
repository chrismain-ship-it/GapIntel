export function legacySnapshotMatchesServer(
  snapshot: Record<string, unknown> | null | undefined,
  serverRecord: Record<string, unknown>,
) {
  if (!snapshot) return false;
  return Object.entries(snapshot).every(([key, value]) =>
    !(key in serverRecord) ||
    JSON.stringify(serverRecord[key]) === JSON.stringify(value),
  );
}

function sameValue(left: unknown, right: unknown) {
  return JSON.stringify(left ?? null) === JSON.stringify(right ?? null);
}

export function legacySnapshotMatchesProduct(
  snapshot: Record<string, unknown> | null | undefined,
  product: Record<string, unknown> | null | undefined,
) {
  if (!snapshot || !product) return false;
  const name = snapshot.hybridName ?? snapshot.varietyName;
  const supplier = snapshot.company ?? snapshot.supplier;
  return (
    sameValue(snapshot.crop, product.crop) &&
    sameValue(name, product.name) &&
    sameValue(supplier, product.supplier) &&
    sameValue(snapshot.locationLocalId, product.locationLocalId)
  );
}

export function legacySnapshotMatchesRating(
  snapshot: Record<string, unknown> | null | undefined,
  rating: Record<string, unknown>,
) {
  return (
    Boolean(snapshot) &&
    typeof rating.metric === "string" &&
    sameValue(snapshot?.[rating.metric], rating.value)
  );
}

export const RATING_FIELDS: Record<string, readonly string[]> = {
  corn: [
    "emergence",
    "earlyVigor",
    "rootRating",
    "stalkRating",
    "staygreen",
    "testWeight",
    "droughtTolerance",
    "drydown",
    "greensnap",
    "gossWilt",
    "grayLeafSpot",
    "anthracnose",
    "nclb",
    "southernRust",
    "tarSpot",
  ],
  soybean: [
    "standability",
    "stressTolerance",
    "prrFieldTolerance",
    "emergence",
    "ironDeficiencyChlorosis",
    "brownStemRot",
    "suddenDeathSyndrome",
    "soybeanWhiteMold",
    "frogeyeLeafSpot",
    "southernStemCanker",
    "rootKnotNematode",
  ],
  cotton: [
    "earlySeasonVigor",
    "plantGrowthHabit",
    "firstFruitingBranch",
    "stormResistance",
    "ginTurnout",
    "stapleLengthIn",
    "stapleLength",
    "fiberStrength",
    "micronaire",
    "fiberUniformity",
    "verticilliumWiltTolerance",
  ],
};

export function acceptServerRating(
  entity: Record<string, unknown> & {
    ratingStatuses?: Record<string, unknown>;
    locallyChangedFields?: string[];
  },
  metric: string,
  value: unknown,
) {
  entity[metric] = value ?? null;
  const changedFields = new Set(entity.locallyChangedFields ?? []);
  changedFields.delete(metric);

  if (Object.prototype.hasOwnProperty.call(entity.ratingStatuses ?? {}, metric)) {
    const ratingStatuses = { ...(entity.ratingStatuses ?? {}) };
    delete ratingStatuses[metric];
    entity.ratingStatuses = ratingStatuses;
    changedFields.add("ratingStatuses");
  }

  entity.locallyChangedFields = [...changedFields];
}

export function legacySnapshotMatchesAllRatings(
  snapshot: Record<string, unknown> | null | undefined,
  ratings: Array<Record<string, unknown>>,
) {
  if (!snapshot || typeof snapshot.crop !== "string") return false;
  const baselineMetrics = (RATING_FIELDS[snapshot.crop] ?? []).filter(
    (metric) => typeof snapshot[metric] === "number",
  );
  const serverRatings = new Map(
    ratings
      .filter((rating) => typeof rating.metric === "string")
      .map((rating) => [rating.metric as string, rating]),
  );
  return (
    baselineMetrics.length === serverRatings.size &&
    baselineMetrics.every((metric) => {
      const rating = serverRatings.get(metric);
      return Boolean(rating) && legacySnapshotMatchesRating(snapshot, rating!);
    })
  );
}
