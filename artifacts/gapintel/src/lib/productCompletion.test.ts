import assert from "node:assert/strict";
import test from "node:test";
import { getProductCompletion } from "./productCompletion.ts";

test("counts rated and intentionally skipped corn fields separately", () => {
  const completion = getProductCompletion({
    emergence: 4,
    earlyVigor: null,
    ratingStatuses: {
      earlyVigor: "not_observed",
      rootRating: "not_applicable",
    },
  }, "corn");

  assert.equal(completion.rated, 1);
  assert.equal(completion.skipped, 2);
  assert.equal(completion.notObserved, 1);
  assert.equal(completion.notApplicable, 1);
  assert.equal(completion.completed, 3);
  assert.equal(completion.status, "in_progress");
});

test("skip status takes precedence over a stale rating value", () => {
  const completion = getProductCompletion({
    standability: 5,
    ratingStatuses: { standability: "not_observed" },
  }, "soybean");

  assert.equal(completion.rated, 0);
  assert.equal(completion.skipped, 1);
  assert.equal(completion.completed, 1);
});

test("a product is complete when every field is rated or skipped", () => {
  const ratingStatuses = Object.fromEntries([
    "plantHeight",
    "plantType",
    "growthHabit",
    "standability",
    "stressTolerance",
    "emergence",
    "scnSource",
    "prrGene",
    "prrFieldTolerance",
    "lowYieldEnv",
    "highYieldEnv",
    "excluder",
    "ironDeficiencyChlorosis",
    "brownStemRot",
    "suddenDeathSyndrome",
    "soybeanWhiteMold",
    "frogeyeLeafSpot",
    "southernStemCanker",
    "rootKnotNematode",
  ].map((field) => [field, "not_applicable"]));

  const completion = getProductCompletion({ ratingStatuses }, "soybean");
  assert.equal(completion.completed, completion.total);
  assert.equal(completion.rated, 0);
  assert.equal(completion.skipped, completion.total);
  assert.equal(completion.status, "complete");
});