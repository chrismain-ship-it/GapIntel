export const NAME_HEADERS = [
  "name",
  "product",
  "hybrid",
  "hybridname",
  "hybrid name",
  "variety",
  "varietyname",
  "variety name",
  "seed",
];
export const TRAIT_HEADERS = ["traits", "trait", "technology", "tech package", "tech", "package"];
export const RM_HEADERS = ["rm", "rm text", "relative maturity", "maturity", "days"];
export const PLOT_HEADERS = ["plot", "plot number", "plot #", "plot id", "plot no"];
export const BLOCK_HEADERS = ["block", "block number"];
export const REPLICATE_HEADERS = ["rep", "replicate", "replication"];
export const ROW_HEADERS = ["row", "row number", "field row"];

export function cleanHeader(value: string) {
  return value.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
}

export function findValue(row: Record<string, string>, headers: string[]) {
  const entry = Object.entries(row).find(([key, value]) => {
    const normalized = cleanHeader(key);
    return headers.includes(normalized) && value.trim() !== "";
  });
  return entry?.[1]?.trim() ?? "";
}

export function parseCsv(text: string): Record<string, string>[] {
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

export function parseTextRows(text: string): Record<string, string>[] {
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