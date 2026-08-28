import assert from "node:assert/strict";
import test from "node:test";
import { parseCsv, parseTextRows } from "./plotImportParsing.ts";

test("parses CSV fixture rows, quoted commas, and all plot coordinates", () => {
  const rows = parseCsv([
    "Product,Traits,RM,Plot,Block,Replicate,Row,Notes",
    'Fixture Hybrid A,VT2P,108,12,3,1,7,"early, strong"',
    "Fixture Hybrid B,RR,112,13,3,1,8,",
  ].join("\n"));

  assert.deepEqual(rows, [
    {
      Product: "Fixture Hybrid A",
      Traits: "VT2P",
      RM: "108",
      Plot: "12",
      Block: "3",
      Replicate: "1",
      Row: "7",
      Notes: "early, strong",
    },
    {
      Product: "Fixture Hybrid B",
      Traits: "RR",
      RM: "112",
      Plot: "13",
      Block: "3",
      Replicate: "1",
      Row: "8",
      Notes: "",
    },
  ]);
});

test("parses text-PDF-style whitespace rows", () => {
  const rows = parseTextRows([
    "Product  Traits  RM  Plot",
    "Fixture Hybrid A  VT2P  108  12",
    "Fixture Hybrid B  RR  112  13",
  ].join("\n"));

  assert.equal(rows.length, 2);
  assert.equal(rows[0].Product, "Fixture Hybrid A");
  assert.equal(rows[1].Plot, "13");
});