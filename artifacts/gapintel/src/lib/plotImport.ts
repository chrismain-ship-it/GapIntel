import type { LocationLocal, PlotSourceRow } from "@/lib/db";
import { extractPlotFileData } from "@workspace/api-client-react";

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

const NAME_HEADERS = ["name", "product", "hybrid", "hybridname", "hybrid name", "variety", "varietyname", "variety name", "seed"];
const TRAIT_HEADERS = ["traits", "trait", "technology", "tech package", "tech", "package"];
const RM_HEADERS = ["rm", "rm text", "relative maturity", "maturity", "days"];
const PLOT_HEADERS = ["plot", "plot number", "plot #", "plot id", "plot no"];
const BLOCK_HEADERS = ["block", "block number"];
const REPLICATE_HEADERS = ["rep", "replicate", "replication"];
const ROW_HEADERS = ["row", "row number", "field row"];

function extensionOf(name: string) {
  const dot = name.lastIndexOf(".");
  return dot >= 0 ? name.slice(dot).toLowerCase() : "";
}

function cleanHeader(value: string) {
  return value.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

function findValue(row: Record<string, string>, headers: string[]) {
  const entry = Object.entries(row).find(([key, value]) => {
    const normalized = cleanHeader(key);
    return headers.includes(normalized) && value.trim() !== "";
  });
  return entry?.[1]?.trim() ?? "";
}

function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let current: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];
    if (char === '"' && quoted && next === '"') {
      cell += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if ((char === "," || char === "\t" || char === ";") && !quoted) {
      current.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      current.push(cell.trim());
      if (current.some(Boolean)) rows.push(current);
      current = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  current.push(cell.trim());
  if (current.some(Boolean)) rows.push(current);
  if (rows.length < 2) return [];
  const headers = rows[0].map((header, index) => header || `Column ${index + 1}`);
  return rows.slice(1).map((values) =>
    Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])),
  );
}

function parseTextRows(text: string): Record<string, string>[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (lines.length < 2) return [];
  const headerLine = lines.findIndex((line) =>
    /(?:hybrid|variety|product|seed|plot)/i.test(line),
  );
  const start = headerLine >= 0 ? headerLine : 0;
  if (!/[\t,]|\s{2,}/.test(lines[start])) {
    const header = cleanHeader(lines[start]);
    const headers = [
      NAME_HEADERS.some((value) => header.includes(value)) ? "name" : "",
      TRAIT_HEADERS.some((value) => header.includes(value)) ? "traits" : "",
      RM_HEADERS.some((value) => header.includes(value)) ? "rm" : "",
      PLOT_HEADERS.some((value) => header.includes(value)) ? "plot" : "",
      BLOCK_HEADERS.some((value) => header.includes(value)) ? "block" : "",
      REPLICATE_HEADERS.some((value) => header.includes(value)) ? "replicate" : "",
      ROW_HEADERS.some((value) => header.includes(value)) ? "row" : "",
    ].filter(Boolean);
    if (headers.length >= 2) {
      return lines.slice(start + 1).flatMap((line) => {
        const values = line.split(/\s+/);
        if (values.length < 2 || !/[a-z0-9]/i.test(values[0])) return [];
        return [Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]))];
      });
    }
  }
  const separator = lines[start].includes("\t") ? "\t" : lines[start].includes(",") ? "," : /\s{2,}/;
  const headers = lines[start].split(separator).map((header, index) => header.trim() || `Column ${index + 1}`);
  return lines.slice(start + 1).map((line) => {
    const values = line.split(separator).map((value) => value.trim());
    return Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]));
  });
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

function rmNumber(value: string) {
  const match = value.match(/\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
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
  return rmNumber(value);
}