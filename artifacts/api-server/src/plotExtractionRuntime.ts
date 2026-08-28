import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { PDFParse } from "pdf-parse";
import { createWorker } from "tesseract.js";
import * as XLSX from "xlsx";

const maxPdfOcrPages = 3;
const maxPdfTextPages = 5;
const maxPdfPageDimension = 20_000;
const maxRenderedPixels = 25_000_000;
const maxSpreadsheetSheets = 5;
const maxSpreadsheetRowsPerSheet = 2_000;
const maxOutputCharacters = 1_000_000;

export type ExtractionResult = {
  text: string;
  extractionMethod: string;
  sheets?: Array<{ name: string; text: string }>;
};

function boundedText(text: string) {
  if (text.length > maxOutputCharacters) {
    throw new Error("The extracted product list is too large.");
  }
  return text;
}

async function recognizeImages(images: Array<Buffer | Uint8Array>) {
  const worker = await createWorker("eng", 1, {
    cachePath: path.join(tmpdir(), "gapintel-tesseract-cache"),
  });
  try {
    const text: string[] = [];
    for (const image of images) {
      const result = await worker.recognize(image);
      text.push(result.data.text);
    }
    return boundedText(text.join("\n"));
  } finally {
    await worker.terminate();
  }
}

export async function extract(contentType: string, inputPath: string): Promise<ExtractionResult> {
  const buffer = await readFile(inputPath);

  if (
    contentType === "application/vnd.ms-excel" ||
    contentType === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ) {
    const workbook = XLSX.read(buffer, {
      type: "buffer",
      sheetRows: maxSpreadsheetRowsPerSheet,
    });
    const sheets = workbook.SheetNames
      .slice(0, maxSpreadsheetSheets)
      .map((name) => ({
        name,
        text: XLSX.utils.sheet_to_csv(workbook.Sheets[name], { blankrows: false }),
      }))
      .filter((sheet) => sheet.text);
    boundedText(sheets.map((sheet) => sheet.text).join("\n"));
    return {
      text: sheets[0]?.text ?? "",
      extractionMethod: "spreadsheet",
      sheets,
    };
  }

  if (contentType === "application/pdf") {
    const parser = new PDFParse({
      data: buffer,
      maxImageSize: maxRenderedPixels,
      isEvalSupported: false,
      stopAtErrors: true,
    });
    try {
      const info = await parser.getInfo({ parsePageInfo: true });
      for (const page of info.pages.slice(0, maxPdfTextPages)) {
        if (
          !Number.isFinite(page.width) ||
          !Number.isFinite(page.height) ||
          page.width <= 0 ||
          page.height <= 0 ||
          page.width > maxPdfPageDimension ||
          page.height > maxPdfPageDimension
        ) {
          throw new Error("A PDF page has unsupported dimensions.");
        }
        const renderedHeight = Math.ceil(1_600 * page.height / page.width);
        if (renderedHeight > maxPdfPageDimension || 1_600 * renderedHeight > maxRenderedPixels) {
          throw new Error("A PDF page is too large to render safely.");
        }
      }

      const result = await parser.getText({ first: maxPdfTextPages, pageJoiner: "" });
      if (result.text.replace(/\s/g, "").length >= 20) {
        return { text: boundedText(result.text), extractionMethod: "pdf-text" };
      }
      const screenshots = await parser.getScreenshot({
        first: maxPdfOcrPages,
        desiredWidth: 1_600,
        imageDataUrl: false,
      });
      for (const page of screenshots.pages) {
        if (
          page.width <= 0 ||
          page.height <= 0 ||
          page.width > maxPdfPageDimension ||
          page.height > maxPdfPageDimension ||
          page.width * page.height > maxRenderedPixels
        ) {
          throw new Error("A rendered PDF page exceeds safe image limits.");
        }
      }
      return {
        text: await recognizeImages(screenshots.pages.map((page) => page.data)),
        extractionMethod: "pdf-ocr",
      };
    } finally {
      await parser.destroy();
    }
  }

  return { text: await recognizeImages([buffer]), extractionMethod: "image-ocr" };
}