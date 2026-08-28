import type { Response } from "express";
import { sql, type SQL, type SQLWrapper } from "drizzle-orm";

export type SyncConflictEntity =
  | "location"
  | "product"
  | "corn"
  | "soybean"
  | "cotton"
  | "rating"
  | "sourceImport"
  | "sourceRow"
  | "photo";

export function sendSyncConflict(
  res: Response,
  conflict: {
    entityType: SyncConflictEntity;
    localId: string;
    expectedUpdatedAt?: string;
    currentRecord: unknown;
  },
): void {
  res.status(409).json({
    error: "SYNC_CONFLICT",
    code: "SYNC_CONFLICT",
    message: "The record changed on another device before this edit was synced.",
    ...conflict,
  });
}

export function revisionMatches(column: SQLWrapper, expectedUpdatedAt: string): SQL {
  return sql`date_trunc('milliseconds', ${column}) = ${new Date(expectedUpdatedAt)}`;
}

export function revisionPrecondition(
  column: SQLWrapper,
  expectedUpdatedAt?: string | null,
): SQL {
  return expectedUpdatedAt ? revisionMatches(column, expectedUpdatedAt) : sql`false`;
}

export function nextRevision(column: SQLWrapper): SQL {
  return sql`date_trunc(
    'milliseconds',
    greatest(clock_timestamp(), ${column} + interval '1 millisecond')
  )`;
}