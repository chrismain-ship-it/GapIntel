import { RATING_FIELDS } from "./syncReconciliation.ts";

type RatingSyncItem = {
  localId: string;
  crop: string;
  locationLocalId?: string | null;
  ratingStatuses?: Record<string, unknown>;
  ratingRevisions?: Record<string, string>;
  locallyChangedFields?: string[];
  [key: string]: unknown;
};

function isSkipStatus(value: unknown) {
  return value === "not_observed" || value === "not_applicable";
}

export function buildRatingRows(item: RatingSyncItem) {
  const fields = RATING_FIELDS[item.crop] ?? [];
  return fields.flatMap((metric) => {
    const status = item.ratingStatuses?.[metric];
    const value = item[metric];
    if (!isSkipStatus(status) && typeof value !== "number") return [];
    return [{
      localId: `${item.localId}:rating:${metric}`,
      productLocalId: item.localId,
      locationLocalId: item.locationLocalId ?? undefined,
      metric,
      value: isSkipStatus(status) ? null : value as number,
      expectedUpdatedAt: item.ratingRevisions?.[metric] ?? null,
    }];
  });
}

export function getSyncChangedFields(item: RatingSyncItem) {
  const changedFields = new Set(item.locallyChangedFields ?? []);
  if (changedFields.has("ratingStatuses")) {
    const normalizedFields = new Set(RATING_FIELDS[item.crop] ?? []);
    for (const [metric, status] of Object.entries(item.ratingStatuses ?? {})) {
      if (normalizedFields.has(metric) && isSkipStatus(status)) changedFields.add(metric);
    }
  }
  return changedFields;
}

export function selectRatingRowsForSync(item: RatingSyncItem) {
  const rows = buildRatingRows(item);
  if (!item.serverUpdatedAt) return rows;
  const changedFields = getSyncChangedFields(item);
  return rows.filter(
    (rating) =>
      changedFields.has(rating.metric) ||
      !item.ratingRevisions?.[rating.metric],
  );
}