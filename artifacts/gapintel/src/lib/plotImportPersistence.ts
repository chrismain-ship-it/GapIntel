import type { PlotSourceRow } from "./db";

export function mergeImportedSourceRows(
  current: PlotSourceRow[] = [],
  incoming: PlotSourceRow[] = [],
) {
  const rows = new Map<string, PlotSourceRow>();
  for (const row of [...current, ...incoming]) {
    const key = `${row.sourceImportLocalId ?? ""}|${row.sourceName}|${row.sheet ?? ""}|${row.rowNumber}|${JSON.stringify(row.raw)}`;
    rows.set(key, row);
  }
  return [...rows.values()];
}

export function retainImportedSourceImport(
  rows: PlotSourceRow[] = [],
  sourceImportLocalId?: string | null,
) {
  return rows.map((row) => ({
    ...row,
    sourceImportLocalId: row.sourceImportLocalId || sourceImportLocalId || undefined,
  }));
}