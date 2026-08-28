import assert from "node:assert/strict";
import test from "node:test";
import {
  mergeImportedSourceRows,
  retainImportedSourceImport,
} from "./plotImportPersistence.ts";

const sourceRow = (
  sourceImportLocalId: string,
  rowNumber: number,
  product: string,
) => ({
  sourceImportLocalId,
  rowNumber,
  sheet: null,
  plot: String(rowNumber),
  block: "3",
  replicate: "1",
  row: String(rowNumber),
  sourceName: "plots.csv",
  raw: { Product: product, Plot: String(rowNumber) },
});

test("re-importing identical rows keeps both source import IDs and every row", () => {
  const firstImport = [
    sourceRow("import-one", 2, "Fixture Hybrid A"),
    sourceRow("import-one", 3, "Fixture Hybrid B"),
  ];
  const secondImport = [
    sourceRow("import-two", 2, "Fixture Hybrid A"),
    sourceRow("import-two", 3, "Fixture Hybrid B"),
  ];

  const merged = mergeImportedSourceRows(firstImport, secondImport);

  assert.equal(merged.length, 4);
  assert.deepEqual(new Set(merged.map((row) => row.sourceImportLocalId)), new Set(["import-one", "import-two"]));
  assert.deepEqual(merged.map((row) => row.raw.Product), [
    "Fixture Hybrid A",
    "Fixture Hybrid B",
    "Fixture Hybrid A",
    "Fixture Hybrid B",
  ]);
});

test("legacy source rows inherit their entry import without overwriting explicit provenance", () => {
  const rows = [
    { ...sourceRow("", 2, "Legacy"), sourceImportLocalId: "" },
    sourceRow("explicit", 3, "Explicit"),
  ];

  const retained = retainImportedSourceImport(rows, "entry-import");

  assert.equal(retained[0].sourceImportLocalId, "entry-import");
  assert.equal(retained[1].sourceImportLocalId, "explicit");
});