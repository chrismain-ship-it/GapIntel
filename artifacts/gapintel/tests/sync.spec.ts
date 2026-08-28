import { expect, test, type APIRequestContext, type Page } from "@playwright/test";

const unique = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

type LocationSeed = {
  localId: string;
  serverId: string | null;
  serverUpdatedAt?: string | null;
};

type CornSeed = {
  localId: string;
  locationLocalId: string;
  hybridName: string;
  updatedAt: string;
  serverId?: number | null;
  serverUpdatedAt?: string | null;
  normalizedServerUpdatedAt?: string | null;
  locallyChangedFields?: string[];
  emergence?: number | null;
  ratingStatuses?: Record<string, "not_observed" | "not_applicable">;
  ratingRevisions?: Record<string, string>;
  photoPaths?: string[];
};

async function syncLocation(request: APIRequestContext, localId: string) {
  const response = await request.post("/api/locations/sync", {
    data: {
      entries: [
        {
          localId,
          crop: "corn",
          brandSupplierName: unique("Supplier"),
          locationName: unique("Field"),
          latitude: 41.5868,
          longitude: -93.625,
          gpsAccuracyM: null,
          observationDate: null,
          observer: null,
          county: null,
          state: "IA",
          locationNotes: null,
          expectedUpdatedAt: null,
        },
      ],
    },
  });
  expect(response.ok()).toBeTruthy();
  const body = await response.json();
  return {
    serverId: String(body.ids[0]),
    serverUpdatedAt: body.revisions[localId] as string,
  };
}

async function openExistingDatabase(page: Page) {
  await page.goto("/");
  await expect(page.locator("body")).toBeVisible();
  await page.waitForTimeout(150);
}

async function seedSyncRecords(
  page: Page,
  location: LocationSeed | undefined,
  product: CornSeed,
) {
  await page.evaluate(
    async ({ location, product }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open("GapIntelDB");
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
      });

      await new Promise<void>((resolve, reject) => {
        const stores = ["cornEntries", "syncQueue"];
        if (location) stores.push("locations");
        const transaction = db.transaction(stores, "readwrite");
        if (location) {
          transaction.objectStore("locations").put({
            localId: location.localId,
            crop: "corn",
            brandSupplierName: "Browser test supplier",
            locationName: "Browser test field",
            latitude: 41.5868,
            longitude: -93.625,
            gpsAccuracyM: null,
            observationDate: null,
            observer: null,
            county: null,
            state: "IA",
            locationNotes: null,
            syncStatus: "synced",
            serverId: location.serverId,
            serverUpdatedAt: location.serverUpdatedAt ?? null,
            createdAt: product.updatedAt,
            updatedAt: product.updatedAt,
          });
        }
        transaction.objectStore("cornEntries").put({
          localId: product.localId,
          crop: "corn",
          supplier: "Browser test supplier",
          hybridName: product.hybridName,
          traits: null,
          rm: null,
          emergence: product.emergence ?? null,
          ratingStatuses: product.ratingStatuses ?? {},
          photoPath: product.photoPaths?.[0] ?? null,
          photoPaths: product.photoPaths ?? [],
          notes: null,
          location: "Browser test field",
          locationLocalId: product.locationLocalId,
          latitude: 41.5868,
          longitude: -93.625,
          city: null,
          state: "IA",
          soilTexture: null,
          serverId: product.serverId ?? null,
          serverUpdatedAt: product.serverUpdatedAt ?? null,
          normalizedServerUpdatedAt: product.normalizedServerUpdatedAt ?? null,
          ratingRevisions: product.ratingRevisions ?? {},
          locallyChangedFields: product.locallyChangedFields ?? [],
          syncStatus: "pending",
          lastSyncError: null,
          syncAttempts: 0,
          lastSyncAttemptAt: null,
          createdAt: product.updatedAt,
          updatedAt: product.updatedAt,
        });
        transaction.objectStore("syncQueue").put({
          id: `corn:${product.localId}`,
          entityType: "corn",
          localId: product.localId,
          recordUpdatedAt: product.updatedAt,
          expectedUpdatedAt: product.serverUpdatedAt ?? null,
          operation: "upsert",
          status: "pending",
          attempts: 0,
          lastError: null,
          conflict: null,
          nextRetryAt: null,
          createdAt: product.updatedAt,
          updatedAt: product.updatedAt,
        });
        transaction.oncomplete = () => resolve();
        transaction.onerror = () => reject(transaction.error);
        transaction.onabort = () => reject(transaction.error);
      });
      db.close();
    },
    { location, product },
  );
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("gapintel-sync-change")));
}

async function readSyncState(page: Page, localId: string) {
  return page.evaluate(async (id) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("GapIntelDB");
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
    });
    const state = await new Promise<{ item: any; entry: any }>((resolve, reject) => {
      const transaction = db.transaction(["cornEntries", "syncQueue"], "readonly");
      const itemRequest = transaction.objectStore("syncQueue").get(`corn:${id}`);
      const entryRequest = transaction.objectStore("cornEntries").get(id);
      transaction.oncomplete = () =>
        resolve({ item: itemRequest.result, entry: entryRequest.result });
      transaction.onerror = () => reject(transaction.error);
    });
    db.close();
    return state;
  }, localId);
}

test("saves locations and products offline, then propagates both after reconnect", async ({
  page,
  context,
}) => {
  const locationName = unique("Offline field");
  const supplier = unique("Offline supplier");
  const hybridName = unique("Offline hybrid");

  await page.goto("/locations/corn/new");
  await expect(page.getByRole("heading", { name: /New Corn location/i })).toBeVisible();
  await context.setOffline(true);
  await page.getByLabel("Brand / Supplier Name *").fill(supplier);
  await page.locator('input[placeholder="e.g. North 40, Jones Farm"]').fill(locationName);
  await page.locator('input[placeholder="41.5868"]').fill("41.5868");
  await page.locator('input[placeholder="-93.6250"]').fill("-93.625");
  await page.getByRole("button", { name: "Save & continue" }).click();
  await expect(page).toHaveURL(/\/locations\/corn\/[^/]+$/);
  await expect(page.getByText("Saved on this device", { exact: true })).toBeVisible();

  await page.getByRole("link", { name: /Add manually/i }).first().click();
  await expect(page.locator("#hybridName")).toBeVisible();
  await expect(page.getByText(locationName)).toBeVisible();
  await page.locator("#hybridName").fill(hybridName);
  await page.getByRole("button", { name: "Save", exact: true }).first().click();
  await expect(page).toHaveURL(/\/corn\/(?!new(?:[/?]|$))[^/?]+$/);
  const productLocalId = new URL(page.url()).pathname.split("/").pop() as string;
  await expect
    .poll(async () => readSyncState(page, productLocalId))
    .toMatchObject({
      item: { status: "pending" },
      entry: { hybridName, syncStatus: "pending" },
    });

  await context.setOffline(false);
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect
    .poll(async () => {
      const [locationsResponse, productsResponse] = await Promise.all([
        page.request.get("/api/locations"),
        page.request.get("/api/corn-entries"),
      ]);
      const locations = await locationsResponse.json();
      const products = await productsResponse.json();
      return {
        location: locations.some((item: any) => item.locationName === locationName),
        product: products.some((item: any) => item.hybridName === hybridName),
      };
    })
    .toEqual({ location: true, product: true });
});

test("keeps a newer edit queued when the previous revision is in flight", async ({
  page,
  request,
}) => {
  const locationLocalId = unique("flight-location");
  const locationRevision = await syncLocation(request, locationLocalId);
  const firstName = unique("First revision");
  const secondName = unique("Newer revision");
  const productLocalId = unique("flight-product");
  const timestamp = new Date().toISOString();
  await openExistingDatabase(page);

  let releaseFirstRequest!: () => void;
  const firstRequestHeld = new Promise<void>((resolve) => {
    releaseFirstRequest = resolve;
  });
  let requestCount = 0;
  let firstPayload: any;
  await page.route("**/api/corn-entries/sync", async (route) => {
    requestCount += 1;
    if (requestCount !== 1) {
      await route.continue();
      return;
    }
    firstPayload = route.request().postDataJSON();
    await firstRequestHeld;
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        synced: 1,
        errors: 0,
        ids: [Number(`7${Date.now().toString().slice(-5)}`)],
        revisions: { [productLocalId]: new Date().toISOString() },
      }),
    });
  });

  await seedSyncRecords(
    page,
    { localId: locationLocalId, ...locationRevision },
    {
      localId: productLocalId,
      locationLocalId,
      hybridName: firstName,
      updatedAt: timestamp,
    },
  );
  await page.goto(`/corn/${productLocalId}`);
  await expect(page.locator("#hybridName")).toHaveValue(firstName);
  await page.getByRole("button", { name: "Save", exact: true }).first().click();
  await expect.poll(() => requestCount).toBe(1);

  await page.locator("#hybridName").fill(secondName);
  await page.waitForTimeout(750);
  await page.getByRole("button", { name: "Save", exact: true }).first().click();
  releaseFirstRequest();

  await expect
    .poll(async () => readSyncState(page, productLocalId))
    .toMatchObject({
      item: { status: "pending", recordUpdatedAt: expect.any(String) },
      entry: { hybridName: secondName, syncStatus: "pending" },
    });
  const state = await readSyncState(page, productLocalId);
  expect(state.item.recordUpdatedAt).toBe(state.entry.updatedAt);
  expect(firstPayload.entries[0].hybridName).toBe(firstName);
});

test("clears an existing normalized rating when the field is intentionally skipped", async ({
  page,
}) => {
  const productLocalId = unique("skipped-rating-product");
  const locationLocalId = unique("skipped-rating-location");
  const timestamp = new Date().toISOString();
  const ratingLocalId = `${productLocalId}:rating:emergence`;
  const ratingRequests: any[] = [];
  let normalizedProductRequests = 0;

  await page.route("**/api/corn-entries/sync", async (route) => {
    const body = route.request().postDataJSON();
    expect(body.entries[0].ratingStatuses).toEqual({ emergence: "not_observed" });
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        synced: 1,
        errors: 0,
        ids: [987654],
        revisions: { [productLocalId]: new Date().toISOString() },
      }),
    });
  });
  await page.route("**/api/products/sync", async (route) => {
    normalizedProductRequests += 1;
    await route.continue();
  });
  await page.route("**/api/ratings/sync", async (route) => {
    const body = route.request().postDataJSON();
    ratingRequests.push(body);
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        synced: 1,
        errors: 0,
        ids: [123456],
        revisions: { [ratingLocalId]: new Date().toISOString() },
      }),
    });
  });

  await openExistingDatabase(page);
  await seedSyncRecords(page, undefined, {
    localId: productLocalId,
    locationLocalId,
    hybridName: unique("Skipped rating hybrid"),
    updatedAt: timestamp,
    serverId: 987654,
    serverUpdatedAt: timestamp,
    normalizedServerUpdatedAt: timestamp,
    emergence: 4,
    ratingStatuses: { emergence: "not_observed" },
    ratingRevisions: { emergence: timestamp },
    locallyChangedFields: ["ratingStatuses"],
  });

  await expect.poll(() => ratingRequests.length).toBe(1);
  expect(ratingRequests[0].entries).toEqual([
    expect.objectContaining({
      localId: ratingLocalId,
      metric: "emergence",
      value: null,
      expectedUpdatedAt: timestamp,
    }),
  ]);
  expect(normalizedProductRequests).toBe(0);
  await expect
    .poll(async () => (await readSyncState(page, productLocalId)).entry)
    .toMatchObject({
      syncStatus: "synced",
      ratingStatuses: { emergence: "not_observed" },
    });
});

for (const failure of [
  {
    name: "rating",
    path: "**/api/ratings/sync",
    product: { emergence: 4, locallyChangedFields: [] },
  },
  {
    name: "photo",
    path: "**/api/photos/sync",
    product: { photoPaths: ["/browser-test/photo.jpg"], locallyChangedFields: [] },
  },
] as const) {
  test(`keeps the parent visible and retryable when ${failure.name} sync fails`, async ({
    page,
    request,
  }) => {
    const locationLocalId = unique(`${failure.name}-location`);
    await syncLocation(request, locationLocalId);
    const productLocalId = unique(`${failure.name}-product`);
    const timestamp = new Date().toISOString();
    let failedCalls = 0;
    await page.route(failure.path, async (route) => {
      failedCalls += 1;
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: `${failure.name} service unavailable` }),
      });
    });
    await openExistingDatabase(page);
    await seedSyncRecords(page, undefined, {
      localId: productLocalId,
      locationLocalId,
      hybridName: unique(`${failure.name} parent`),
      updatedAt: timestamp,
      ...(failure.product as any),
    });

    await expect(page.getByRole("status")).toContainText("could not sync");
    await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
    const failedState = await readSyncState(page, productLocalId);
    expect(failedState.item).toMatchObject({
      status: "failed",
      lastError: expect.stringContaining("503"),
    });
    expect(failedState.entry).toMatchObject({
      syncStatus: "error",
      lastSyncError: expect.stringContaining("503"),
    });

    await page.getByRole("button", { name: "Retry" }).click();
    await expect.poll(() => failedCalls).toBeGreaterThan(1);
    await expect(page.getByRole("button", { name: "Retry" })).toBeVisible();
    await expect
      .poll(async () => (await readSyncState(page, productLocalId)).item.attempts)
      .toBeGreaterThan(1);
  });
}

test("concurrent same-localId sync requests create one server row", async ({ request }) => {
  const localId = unique("concurrent-location");
  const entries = [0, 1].map((index) => ({
    localId,
    crop: "corn",
    brandSupplierName: `Concurrent supplier ${index}`,
    locationName: `Concurrent field ${index}`,
    latitude: 41.5 + index / 100,
    longitude: -93.6,
    gpsAccuracyM: null,
    observationDate: null,
    observer: null,
    county: null,
    state: "IA",
    locationNotes: null,
    expectedUpdatedAt: null,
  }));

  const responses = await Promise.all(
    entries.map((entry) =>
      request.post("/api/locations/sync", {
        data: { entries: [entry] },
      }),
    ),
  );
  expect(responses.filter((response) => response.ok())).toHaveLength(1);
  expect(responses.filter((response) => response.status() === 409)).toHaveLength(1);
  const matching = (await (await request.get("/api/locations")).json()).filter(
    (location: any) => location.localId === localId,
  );
  expect(matching).toHaveLength(1);
});