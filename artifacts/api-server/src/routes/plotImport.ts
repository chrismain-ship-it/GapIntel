import { Router, type IRouter } from "express";
import { ExtractPlotFileDataBody, ExtractPlotFileDataResponse } from "@workspace/api-zod";
import { mkdir, mkdtemp, rm, rmdir, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const router: IRouter = Router();
const maxFileBytes = 12 * 1024 * 1024;
const maxImageDimension = 12_000;
const maxImagePixels = 25_000_000;
const extractionMemoryBytes = 512 * 1024 * 1024;

function extractionTimeoutMs() {
  const configured = Number(process.env.GAPINTEL_EXTRACTION_TIMEOUT_MS);
  return Number.isFinite(configured) && configured >= 100 && configured <= 120_000
    ? configured
    : 45_000;
}
let pendingHeavyExtractions = 0;
let heavyExtractionTail = Promise.resolve();
const supportedTypes = new Set([
  "application/pdf",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "image/jpeg",
  "image/png",
]);

class ExtractionBusyError extends Error {}

function hasExpectedSignature(contentType: string, buffer: Buffer) {
  if (contentType === "application/pdf") return buffer.subarray(0, 5).toString() === "%PDF-";
  if (contentType === "image/png") return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  if (contentType === "image/jpeg") return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  if (contentType === "application/vnd.ms-excel") {
    return buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  }
  return buffer.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
}

function getImageDimensions(contentType: string, buffer: Buffer) {
  if (contentType === "image/png") {
    if (buffer.length < 24 || buffer.subarray(12, 16).toString() !== "IHDR") return null;
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
  }
  if (contentType !== "image/jpeg") return null;

  const sizeMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  let offset = 2;
  while (offset + 8 < buffer.length) {
    if (buffer[offset] !== 0xff) {
      offset += 1;
      continue;
    }
    while (buffer[offset] === 0xff) offset += 1;
    const marker = buffer[offset];
    offset += 1;
    if (marker === 0xd8 || marker === 0xd9) continue;
    if (offset + 2 > buffer.length) return null;
    const segmentLength = buffer.readUInt16BE(offset);
    if (segmentLength < 2 || offset + segmentLength > buffer.length) return null;
    if (sizeMarkers.has(marker)) {
      return {
        height: buffer.readUInt16BE(offset + 3),
        width: buffer.readUInt16BE(offset + 5),
      };
    }
    offset += segmentLength;
  }
  return null;
}

function hasSafeImageDimensions(contentType: string, buffer: Buffer) {
  if (contentType !== "image/png" && contentType !== "image/jpeg") return true;
  const dimensions = getImageDimensions(contentType, buffer);
  return Boolean(
    dimensions &&
    dimensions.width > 0 &&
    dimensions.height > 0 &&
    dimensions.width <= maxImageDimension &&
    dimensions.height <= maxImageDimension &&
    dimensions.width * dimensions.height <= maxImagePixels,
  );
}

function isSafeXlsxArchive(buffer: Buffer) {
  const eocdSignature = 0x06054b50;
  const centralSignature = 0x02014b50;
  const searchStart = Math.max(0, buffer.length - 65_557);
  let eocd = -1;
  for (let offset = buffer.length - 22; offset >= searchStart; offset -= 1) {
    if (buffer.readUInt32LE(offset) === eocdSignature) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) return false;
  const entryCount = buffer.readUInt16LE(eocd + 10);
  const centralSize = buffer.readUInt32LE(eocd + 12);
  const centralOffset = buffer.readUInt32LE(eocd + 16);
  if (entryCount > 100 || centralSize > 2 * 1024 * 1024 || centralOffset + centralSize > buffer.length) {
    return false;
  }

  let offset = centralOffset;
  let totalCompressed = 0;
  let totalUncompressed = 0;
  for (let index = 0; index < entryCount; index += 1) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== centralSignature) return false;
    const compressed = buffer.readUInt32LE(offset + 20);
    const uncompressed = buffer.readUInt32LE(offset + 24);
    const nameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    if (compressed === 0xffffffff || uncompressed === 0xffffffff) return false;
    totalCompressed += compressed;
    totalUncompressed += uncompressed;
    if (uncompressed > 20 * 1024 * 1024 || (compressed > 0 && uncompressed / compressed > 100)) {
      return false;
    }
    offset += 46 + nameLength + extraLength + commentLength;
  }
  return totalUncompressed <= 50 * 1024 * 1024 &&
    (totalCompressed === 0 || totalUncompressed / totalCompressed <= 100);
}

async function withHeavyExtractionLimit<T>(task: () => Promise<T>) {
  if (pendingHeavyExtractions >= 2) throw new ExtractionBusyError("Extraction capacity is busy.");
  pendingHeavyExtractions += 1;
  const previous = heavyExtractionTail;
  let release = () => {};
  heavyExtractionTail = new Promise<void>((resolve) => { release = resolve; });
  await previous;
  try {
    return await task();
  } finally {
    pendingHeavyExtractions -= 1;
    release();
  }
}

type ExtractionResult = {
  text: string;
  extractionMethod: string;
  sheets?: Array<{ name: string; text: string }>;
};

async function createExtractionCgroup() {
  if (process.env.GAPINTEL_DISABLE_EXTRACTION_CGROUP === "1") return undefined;

  const cgroupPath = path.join(
    "/sys/fs/cgroup",
    `gapintel-extract-${process.pid}-${randomUUID()}`,
  );
  await mkdir(cgroupPath);
  try {
    await Promise.all([
      writeFile(path.join(cgroupPath, "memory.max"), String(extractionMemoryBytes)),
      writeFile(path.join(cgroupPath, "memory.swap.max"), "0"),
      writeFile(path.join(cgroupPath, "memory.oom.group"), "1"),
      writeFile(path.join(cgroupPath, "pids.max"), "32"),
    ]);
    return cgroupPath;
  } catch (error) {
    await rmdir(cgroupPath).catch(() => {});
    throw error;
  }
}

async function cleanupExtractionCgroup(cgroupPath: string) {
  await writeFile(path.join(cgroupPath, "cgroup.kill"), "1").catch(() => {});
  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      await rmdir(cgroupPath);
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  }
}

async function runExtractionProcess(buffer: Buffer, contentType: string) {
  const directory = await mkdtemp(path.join(tmpdir(), "gapintel-extract-"));
  const inputPath = path.join(directory, "input");
  await writeFile(inputPath, buffer);
  let cgroupPath: string | undefined;
  try {
    cgroupPath = await createExtractionCgroup();
    return await new Promise<ExtractionResult>((resolve, reject) => {
      const scriptPath = fileURLToPath(new URL("./plot-extraction-worker.mjs", import.meta.url));
      const child = spawn(
        process.execPath,
        ["--max-old-space-size=192", scriptPath, contentType, inputPath],
        {
          stdio: ["ignore", "pipe", "pipe"],
          env: { ...process.env, GAPINTEL_EXTRACTION_CGROUP: cgroupPath },
        },
      );
      let settled = false;
      let stdout = "";
      let stderr = "";
      const finish = (callback: () => void) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        callback();
      };
      const timeout = setTimeout(() => {
        finish(() => {
          child.kill("SIGKILL");
          reject(new Error("Extraction timed out."));
        });
      }, extractionTimeoutMs());
      child.stdout.on("data", (chunk) => {
        stdout += String(chunk);
        if (stdout.length > 1_500_000) child.kill("SIGKILL");
      });
      child.stderr.on("data", (chunk) => {
        if (stderr.length < 20_000) stderr += String(chunk);
      });
      child.once("error", (error) => finish(() => reject(error)));
      child.once("close", (code) => {
        finish(() => {
          if (code !== 0) {
            reject(new Error(stderr || `Extraction process exited with code ${code}.`));
            return;
          }
          try {
            const message = JSON.parse(stdout) as {
              ok: boolean;
              result?: ExtractionResult;
              error?: string;
            };
            if (message.ok && message.result) resolve(message.result);
            else reject(new Error(message.error || "Extraction failed."));
          } catch {
            reject(new Error("Extraction returned an invalid response."));
          }
        });
      });
    });
  } finally {
    if (cgroupPath) await cleanupExtractionCgroup(cgroupPath);
    await rm(directory, { recursive: true, force: true });
  }
}

router.post("/plot-import/extract", async (req, res): Promise<void> => {
  const parsed = ExtractPlotFileDataBody.safeParse(req.body);
  if (!parsed.success || !supportedTypes.has(parsed.data.contentType)) {
    res.status(400).json({ error: "Unsupported or invalid plot file." });
    return;
  }
  const body = parsed.data;
  const buffer = Buffer.from(body.data, "base64");
  if (!buffer.length || buffer.length > maxFileBytes) {
    res.status(413).json({ error: "Plot files must be between 1 byte and 12 MB." });
    return;
  }
  if (!hasExpectedSignature(body.contentType, buffer)) {
    res.status(400).json({ error: "The file contents do not match the selected file type." });
    return;
  }
  if (!hasSafeImageDimensions(body.contentType, buffer)) {
    res.status(400).json({ error: "The image dimensions are too large or invalid." });
    return;
  }
  if (
    body.contentType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" &&
    !isSafeXlsxArchive(buffer)
  ) {
    res.status(400).json({ error: "The spreadsheet archive is too large or too compressed." });
    return;
  }

  try {
    const result = await withHeavyExtractionLimit(
      () => runExtractionProcess(buffer, body.contentType),
    );
    res.json(ExtractPlotFileDataResponse.parse(result));
  } catch (error) {
    if (error instanceof ExtractionBusyError) {
      res.status(429).json({ error: "File extraction is busy. Please try again shortly." });
      return;
    }
    req.log.error({ err: error, fileName: body.fileName }, "Plot extraction failed");
    res.status(422).json({ error: "No readable product list was found in this file." });
  }
});

export default router;