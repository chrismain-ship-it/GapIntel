import assert from "node:assert/strict";
import test from "node:test";
import {
  legacySnapshotMatchesProduct,
  legacySnapshotMatchesAllRatings,
  legacySnapshotMatchesRating,
  legacySnapshotMatchesServer,
} from "./syncReconciliation.ts";

const baseline = {
  localId: "corn-legacy-1",
  crop: "corn",
  supplier: "North Ridge",
  hybridName: "NR-101",
  notes: "Original note",
  emergence: 70,
};

test("accepts an unchanged server record after an offline legacy edit", () => {
  const localAfterEdit = { ...baseline, notes: "Offline note" };
  assert.equal(legacySnapshotMatchesServer(baseline, { id: 1, ...baseline }), true);
  assert.equal(localAfterEdit.notes, "Offline note");
});

test("accepts an unchanged server record before an offline legacy delete", () => {
  assert.equal(
    legacySnapshotMatchesServer(baseline, {
      id: 1,
      ...baseline,
      updatedAt: "2026-08-28T14:00:00.000Z",
    }),
    true,
  );
});

test("rejects hydration when another device changed the same record", () => {
  assert.equal(
    legacySnapshotMatchesServer(baseline, {
      id: 1,
      ...baseline,
      supplier: "Remote supplier",
    }),
    false,
  );
});

test("does not treat missing baseline metadata as a safe match", () => {
  assert.equal(legacySnapshotMatchesServer(null, baseline), false);
});

test("detects normalized product changes independently of the crop row", () => {
  const product = {
    crop: "corn",
    name: "NR-101",
    supplier: "Remote supplier",
    locationLocalId: null,
  };
  assert.equal(legacySnapshotMatchesProduct(baseline, product), false);
});

test("reconciles ratings per metric", () => {
  assert.equal(
    legacySnapshotMatchesRating(baseline, { metric: "emergence", value: 70 }),
    true,
  );
  assert.equal(
    legacySnapshotMatchesRating(baseline, { metric: "emergence", value: 95 }),
    false,
  );
});

test("rejects a legacy delete when a baseline rating was deleted remotely", () => {
  assert.equal(legacySnapshotMatchesAllRatings(baseline, []), false);
});

test("rejects a legacy delete when a rating was added or changed remotely", () => {
  assert.equal(
    legacySnapshotMatchesAllRatings(baseline, [
      { metric: "emergence", value: 70 },
      { metric: "rootRating", value: 80 },
    ]),
    false,
  );
  assert.equal(
    legacySnapshotMatchesAllRatings(baseline, [
      { metric: "emergence", value: 95 },
    ]),
    false,
  );
});

test("accepts a legacy delete only when all baseline ratings match", () => {
  assert.equal(
    legacySnapshotMatchesAllRatings(baseline, [
      { metric: "emergence", value: 70 },
    ]),
    true,
  );
});
