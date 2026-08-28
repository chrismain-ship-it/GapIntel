import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { promisify } from "node:util";
import test from "node:test";
import { createCanvas } from "@napi-rs/canvas";
import XLSX from "xlsx";

process.env.DATABASE_URL ??= "postgres://plot-import-test:plot-import-test@127.0.0.1/plot-import-test";
delete process.env.GAPINTEL_EXTRACTION_TIMEOUT_MS;

const execFileAsync = promisify(execFile);
const artifactDirectory = fileURLToPath(new URL("../", import.meta.url));
const testDistDirectory = await mkdtemp(path.join(artifactDirectory, ".plot-test-dist-"));
await cp(fileURLToPath(new URL("../dist/", import.meta.url)), testDistDirectory, {
  recursive: true,
});
const { default: app } = await import(
  pathToFileURL(path.join(testDistDirectory, "app.mjs")).href
);
const fixtureDirectory = await mkdtemp(path.join(tmpdir(), "gapintel-plot-fixtures-"));
const server = app.listen(0);
await new Promise((resolve) => server.once("listening", resolve));
const address = server.address();
const baseUrl = `http://127.0.0.1:${typeof address === "object" && address ? address.port : 0}`;

const rows = [
  ["Product", "Traits", "RM", "Plot", "Block", "Replicate", "Row"],
  ["Fixture Hybrid A", "VT2P", "108", "12", "3", "1", "7"],
  ["Fixture Hybrid B", "RR", "112", "13", "3", "1", "8"],
];
const fixturePaths = {
  csv: path.join(fixtureDirectory, "plots.csv"),
  xlsx: path.join(fixtureDirectory, "plots.xlsx"),
  xls: path.join(fixtureDirectory, "plots.xls"),
  textPdf: path.join(fixtureDirectory, "plots-text.pdf"),
  scannedPdf: path.join(fixtureDirectory, "plots-scanned.pdf"),
  png: path.join(fixtureDirectory, "plots.png"),
  jpg: path.join(fixtureDirectory, "plots.jpg"),
  jpeg: path.join(fixtureDirectory, "plots.jpeg"),
};

function createTextPdf(text) {
  const stream = `BT /F1 18 Tf 48 720 Td (${text.replaceAll("(", "\\(").replaceAll(")", "\\)")}) Tj ET`;
  const bodies = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`,
  ];
  let pdf = Buffer.from("%PDF-1.4\n");
  const offsets = [0];
  for (let index = 0; index < bodies.length; index += 1) {
    offsets.push(pdf.length);
    pdf = Buffer.concat([
      pdf,
      Buffer.from(`${index + 1} 0 obj\n${bodies[index]}\nendobj\n`),
    ]);
  }
  const xrefOffset = pdf.length;
  let xref = `xref\n0 ${bodies.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) xref += `${String(offset).padStart(10, "0")} 00000 n \n`;
  return Buffer.concat([
    pdf,
    Buffer.from(`${xref}trailer\n<< /Size ${bodies.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`),
  ]);
}

function createImage(format) {
  const canvas = createCanvas(1_600, 320);
  const context = canvas.getContext("2d");
  context.fillStyle = "white";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = "black";
  context.font = "48px sans-serif";
  context.fillText("Product, Traits, RM, Plot", 40, 90);
  context.fillText("Fixture Hybrid A, VT2P, 108, 12", 40, 180);
  return canvas.toBuffer(format);
}

async function createFixtures() {
  const worksheet = XLSX.utils.aoa_to_sheet(rows);
  for (const [bookType, fileName] of [["xlsx", "plots.xlsx"], ["biff8", "plots.xls"]]) {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Plots");
    await writeFile(
      path.join(fixtureDirectory, fileName),
      XLSX.write(workbook, { bookType, type: "buffer" }),
    );
  }
  await writeFile(fixturePaths.csv, [
    "Product,Traits,RM,Plot,Block,Replicate,Row",
    "Fixture Hybrid A,VT2P,108,12,3,1,7",
    "Fixture Hybrid B,RR,112,13,3,1,8",
  ].join("\n"));
  await writeFile(
    fixturePaths.textPdf,
    createTextPdf("Product,Traits,RM,Plot - Fixture Hybrid A,VT2P,108,12"),
  );
  await writeFile(fixturePaths.png, createImage("image/png"));
  const jpeg = createImage("image/jpeg");
  await writeFile(fixturePaths.jpg, jpeg);
  await writeFile(fixturePaths.jpeg, jpeg);
  await execFileAsync("convert", [fixturePaths.png, fixturePaths.scannedPdf]);
}

await createFixtures();

async function readFixture(filePath) {
  return readFile(filePath);
}

async function requestExtraction(fileName, contentType, data) {
  const response = await fetch(`${baseUrl}/api/plot-import/extract`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      fileName,
      contentType,
      data: Buffer.from(data).toString("base64"),
    }),
  });
  let body;
  try {
    body = await response.json();
  } catch {
    body = {};
  }
  return { response, body };
}

async function validSpreadsheetExtraction() {
  const result = await requestExtraction(
    "plots.xlsx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    await readFixture(fixturePaths.xlsx),
  );
  assert.equal(result.response.status, 200);
  assert.equal(result.body.extractionMethod, "spreadsheet");
  assert.match(result.body.text, /Fixture Hybrid A/);
  assert.equal(result.body.sheets[0].name, "Plots");
  return result;
}

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await rm(testDistDirectory, { recursive: true, force: true });
});

test("extracts every supported release fixture", async () => {
  const fixtures = [
    ["plots.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", fixturePaths.xlsx, "spreadsheet"],
    ["plots.xls", "application/vnd.ms-excel", fixturePaths.xls, "spreadsheet"],
    ["plots-text.pdf", "application/pdf", fixturePaths.textPdf, "pdf-text"],
    ["plots-scanned.pdf", "application/pdf", fixturePaths.scannedPdf, "pdf-ocr"],
    ["plots.jpg", "image/jpeg", fixturePaths.jpg, "image-ocr"],
    ["plots.jpeg", "image/jpeg", fixturePaths.jpeg, "image-ocr"],
    ["plots.png", "image/png", fixturePaths.png, "image-ocr"],
  ];

  for (const [fileName, contentType, filePath, method] of fixtures) {
    const result = await requestExtraction(fileName, contentType, await readFixture(filePath));
    assert.equal(result.response.status, 200, `${fileName}: ${JSON.stringify(result.body)}`);
    assert.equal(result.body.extractionMethod, method);
    assert.match(result.body.text, /Fixture Hybrid A/, fileName);
  }
});

test("rejects CSV on the binary endpoint while the client fixture remains readable", async () => {
  const csv = await readFixture(fixturePaths.csv);
  const result = await requestExtraction("plots.csv", "text/csv", csv);
  assert.equal(result.response.status, 400);
  assert.match(result.body.error, /Unsupported or invalid plot file/);
  assert.match(csv.toString("utf8"), /Fixture Hybrid B/);
  await validSpreadsheetExtraction();
});

test("rejects oversized, mismatched, and over-compressed files without poisoning the next job", async () => {
  const oversized = Buffer.alloc(12 * 1024 * 1024 + 1, 0);
  const oversizedResult = await requestExtraction("too-large.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", oversized);
  assert.equal(oversizedResult.response.status, 413);
  await validSpreadsheetExtraction();

  const mismatchedResult = await requestExtraction(
    "wrong-signature.xlsx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    Buffer.from("Product,Traits\nFixture Hybrid A,VT2P"),
  );
  assert.equal(mismatchedResult.response.status, 400);
  assert.match(mismatchedResult.body.error, /contents do not match/);
  await validSpreadsheetExtraction();

  const compressed = Buffer.from(await readFixture(fixturePaths.xlsx));
  const centralDirectorySignature = Buffer.from([0x50, 0x4b, 0x01, 0x02]);
  const centralOffset = compressed.lastIndexOf(centralDirectorySignature);
  assert.notEqual(centralOffset, -1);
  compressed.writeUInt32LE(1, centralOffset + 20);
  compressed.writeUInt32LE(20 * 1024 * 1024 + 1, centralOffset + 24);
  const compressedResult = await requestExtraction(
    "over-compressed.xlsx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    compressed,
  );
  assert.equal(compressedResult.response.status, 400);
  assert.match(compressedResult.body.error, /too large or too compressed/);
  await validSpreadsheetExtraction();
});

test("returns controlled errors for crashed and timed-out parser jobs, then recovers", async () => {
  const crashedResult = await requestExtraction(
    "broken.pdf",
    "application/pdf",
    Buffer.from("%PDF-1.7\nnot a valid PDF"),
  );
  assert.equal(crashedResult.response.status, 422);
  assert.match(crashedResult.body.error, /No readable product list/);
  await validSpreadsheetExtraction();

  process.env.GAPINTEL_EXTRACTION_TIMEOUT_MS = "100";
  try {
    const timedOutResult = await requestExtraction(
      "timeout.pdf",
      "application/pdf",
      await readFixture(fixturePaths.scannedPdf),
    );
    assert.equal(timedOutResult.response.status, 422);
    assert.match(timedOutResult.body.error, /No readable product list/);
  } finally {
    delete process.env.GAPINTEL_EXTRACTION_TIMEOUT_MS;
  }
  await validSpreadsheetExtraction();
});

test("returns 429 when extraction capacity is full and remains usable", async () => {
  const data = await readFixture(fixturePaths.xlsx);
  const results = await Promise.all([
    requestExtraction("capacity-one.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", data),
    requestExtraction("capacity-two.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", data),
    requestExtraction("capacity-three.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", data),
  ]);
  assert.equal(results.filter(({ response }) => response.status === 429).length, 1);
  assert.ok(results.filter(({ response }) => response.status === 200).length >= 1);
  await validSpreadsheetExtraction();
});