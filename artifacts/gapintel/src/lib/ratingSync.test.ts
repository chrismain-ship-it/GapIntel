import assert from "node:assert/strict";
import test from "node:test";
import {
  buildRatingRows,
  getSyncChangedFields,
  selectRatingRowsForSync,
} from "./ratingSync.ts";
import { acceptServerRating } from "./syncReconciliation.ts";

test("an existing skipped rating syncs one authoritative null row", () => {
  const item = {
    localId: "corn-1",
    crop: "corn",
    emergence: 4,
    ratingStatuses: { emergence: "not_observed" },
    ratingRevisions: { emergence: "old-rating-revision" },
    locallyChangedFields: ["ratingStatuses"],
    serverUpdatedAt: "old-product-revision",
  };

  assert.deepEqual([...getSyncChangedFields(item)], ["ratingStatuses", "emergence"]);
  assert.deepEqual(selectRatingRowsForSync(item), [{
    localId: "corn-1:rating:emergence",
    productLocalId: "corn-1",
    locationLocalId: undefined,
    metric: "emergence",
    value: null,
    expectedUpdatedAt: "old-rating-revision",
  }]);
});

test("a skip suppresses duplicate zero and numeric rating rows", () => {
  const rows = buildRatingRows({
    localId: "soy-1",
    crop: "soybean",
    emergence: 0,
    ratingStatuses: { emergence: "not_applicable" },
  });

  assert.equal(rows.length, 1);
  assert.equal(rows[0].metric, "emergence");
  assert.equal(rows[0].value, null);
});

test("categorical skip statuses do not create normalized numeric ratings", () => {
  const rows = buildRatingRows({
    localId: "soy-2",
    crop: "soybean",
    ratingStatuses: { scnSource: "not_observed" },
  });

  assert.deepEqual(rows, []);
});

test("accepting a conflicted server rating removes the local skip without resending null", () => {
  const item = {
    localId: "corn-conflict",
    crop: "corn",
    emergence: null,
    ratingStatuses: { emergence: "not_observed" },
    ratingRevisions: { emergence: "server-rating-revision" },
    locallyChangedFields: ["ratingStatuses", "emergence"],
    serverUpdatedAt: "server-product-revision",
  };

  acceptServerRating(item, "emergence", 5);

  assert.equal(item.emergence, 5);
  assert.deepEqual(item.ratingStatuses, {});
  assert.deepEqual(item.locallyChangedFields, ["ratingStatuses"]);
  assert.deepEqual(selectRatingRowsForSync(item), []);
});