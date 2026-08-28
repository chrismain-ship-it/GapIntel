import type { LocationLocal, PlotSourceRow } from "@/lib/db";
import { extractPlotFileData } from "@workspace/api-client-react";
import {
  BLOCK_HEADERS,
  findValue,
  NAME_HEADERS,
  parseCsv,
  parseTextRows,
  PLOT_HEADERS,
  REPLICATE_HEADERS,
  RM_HEADERS,
  ROW_HEADERS,
  TRAIT_HEADERS,
} from "./plotImportParsing";

export type PlotImportCrop = "corn" | "soybean";

export type PlotReviewRow = {
  id: string;
  name: string;
  traits: string;
  rmText: string;
  confidence: number;
  sourceRows: PlotSourceRow[];
};

export const ACCEPTED_PLOT_EXTENSIONS = [
  ".pdf",
  ".xlsx",
  ".xls",
  ".csv",
  ".jpg",
  ".jpeg",
  ".png",
];

function extensionOf(name: string) {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot).toLowerCase() : "";
}

function toSourceRow(
  row: Record<string, string>,
  rowNumber: number,
  sourceName: string,
  sourceImportLocalId: string,
  sheet?: string,
): PlotSourceRow {
  return {
    sourceImportLocalId,
    rowNumber,
    sheet: sheet || null,
    plot: findValue(row, PLOT_HEADERS) || null,
    block: findValue(row, BLOCK_HEADERS) || null,
    replicate: findValue(row, REPLICATE_HEADERS) || null,
    row: findValue(row, ROW_HEADERS) || null,
    sourceName,
    raw: row,
  };
}

async function fileToBase64(file: File) {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 32_768) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 32_768));
  }
  return btoa(binary);
}

async function extractBinaryText(file: File, extension: string) {
  const contentTypes: Record<string, string> = {
    ".pdf": "application/pdf",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".xls": "application/vnd.ms-excel",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
  };
  const result = await extractPlotFileData({
    fileName: file.name,
    contentType: contentTypes[extension],
    data: await fileToBase64(file),
  });
  return result;
}

function normalizePart(value: string | number | null | undefined) {
  return String(value ?? "").toLowerCase().replace(/[^a-z0-9]+/g, "");
}

export function reviewKey(row: Pick<PlotReviewRow, "name" | "traits" | "rmText">) {
  return [normalizePart(row.name), normalizePart(row.traits), normalizePart(row.rmText)].join("|");
}

export function dedupePlotRows(rows: PlotReviewRow[]) {
  const grouped = new Map<string, PlotReviewRow>();
  for (const row of rows) {
    const key = reviewKey(row);
    if (!normalizePart(row.name)) continue;
    const existing = grouped.get(key);
    if (!existing) {
      grouped.set(key, { ...row, sourceRows: [...row.sourceRows] });
    } else {
      existing.sourceRows.push(...row.sourceRows);
      existing.confidence = Math.max(existing.confidence, row.confidence);
    }
  }
  return [...grouped.values()];
}

export async function extractPlotFile(file: File, _crop: PlotImportCrop, _location?: LocationLocal | null) {
  const extension = extensionOf(file.name);
  if (!ACCEPTED_PLOT_EXTENSIONS.includes(extension)) {
    throw new Error("Choose a PDF, spreadsheet, CSV, JPG, JPEG, or PNG file.");
  }
  if (!file.size || file.size > 12 * 1024 * 1024) {
    throw new Error("Plot files must be between 1 byte and 12 MB.");
  }
  const sourceName = file.name;
  const sourceImportLocalId = crypto.randomUUID();
  const extraction = extension === ".csv"
    ? { text: await file.text(), sheets: undefined }
    : await extractBinaryText(file, extension);
  const rows: Array<{ row: Record<string, string>; rowNumber: number; sheet?: string }> =
    extension === ".xlsx" || extension === ".xls"
    ? (extraction.sheets?.length
        ? extraction.sheets.flatMap((sheet) =>
            parseCsv(sheet.text).map((row, index) => ({
              row,
              rowNumber: index + 2,
              sheet: sheet.name,
            })))
        : parseCsv(extraction.text).map((row, index) => ({ row, rowNumber: index + 2 })))
    : (extension === ".csv" ? parseCsv(extraction.text) : parseTextRows(extraction.text))
        .map((row, index) => ({ row, rowNumber: index + 2 }));

  const extracted = rows.map(({ row, rowNumber, sheet }) => {
    const name = findValue(row, NAME_HEADERS);
    const traits = findValue(row, TRAIT_HEADERS);
    const rmText = findValue(row, RM_HEADERS);
    return {
      id: crypto.randomUUID(),
      name,
      traits,
      rmText,
      confidence: name && (traits || rmText) ? 0.94 : name ? 0.76 : 0.35,
      sourceRows: [toSourceRow(row, rowNumber, sourceName, sourceImportLocalId, sheet)],
    };
  }).filter((row) => row.name);

  if (extracted.length === 0) {
    throw new Error("No product rows were found. Try a clearer file with product column headings.");
  }
  return dedupePlotRows(extracted);
}

export function reviewRowsToSourceRows(rows: PlotReviewRow[]) {
  return rows.flatMap((row) => row.sourceRows);
}

export function confidenceLabel(value: number) {
  return value < 0.6 ? "Low confidence" : value < 0.8 ? "Review suggested" : "High confidence";
}

export function parsedRm(value: string) {
  const trimmed = value.trim();
  return trimmed || null;
}