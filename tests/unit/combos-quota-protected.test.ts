import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-combo-quota-protected-"));
process.env.DATA_DIR = TEST_DATA_DIR;

const core = await import("../../src/lib/db/core.ts");
const combosDb = await import("../../src/lib/db/combos.ts");
const comboRoute = await import("../../src/app/api/combos/[id]/route.ts");

async function resetStorage() {
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
}

function makePutRequest(id: string, body: Record<string, unknown>) {
  return new Request(`http://localhost/api/combos/${id}`, {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

function makeDeleteRequest(id: string) {
  return new Request(`http://localhost/api/combos/${id}`, {
    method: "DELETE",
  });
}

test.beforeEach(async () => {
  await resetStorage();
});

test.after(() => {
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

// The qtSd/ (Quota share) combo guards went with Quota share; migration
// 20261130025703 deletes those combos (tests/unit/db/drop-quota-share-migration.test.ts).

// ---- regular combos ----

test("DELETE /api/combos/[id] succeeds for a regular (non-quota) combo", async () => {
  const combo = await combosDb.createCombo({
    name: "regular-combo",
    strategy: "priority",
    models: [{ provider: "openai", model: "gpt-4o" }],
  });

  const response = await comboRoute.DELETE(makeDeleteRequest(combo.id), {
    params: Promise.resolve({ id: combo.id }),
  });

  assert.equal(response.status, 200, "DELETE regular combo should return 200");

  const body = (await response.json()) as any;
  assert.equal(body.success, true);

  // Verify the combo was actually deleted
  const gone = await combosDb.getComboById(combo.id);
  assert.equal(gone, null, "Regular combo must be gone after DELETE");
});

test("PUT merged state rejects partial updates that leave protected priority refs in flatten mode", async () => {
  const combo = await combosDb.createCombo({
    name: "protected-ref-update",
    strategy: "priority",
    models: [{ kind: "combo-ref", comboName: "child", fallbackOnlyOnQuotaExhaustion: true }],
    config: { nestedComboMode: "execute" },
  });

  for (const update of [
    { config: { nestedComboMode: "flatten" } },
    {
      models: [{ kind: "combo-ref", comboName: "child", fallbackOnlyOnQuotaExhaustion: true }],
      config: {},
    },
    { strategy: "priority", config: {} },
  ]) {
    const response = await comboRoute.PUT(makePutRequest(combo.id, update), {
      params: Promise.resolve({ id: combo.id }),
    });
    assert.equal(response.status, 400);
  }
});

test("PUT merged state accepts dormant weighted protected refs", async () => {
  const combo = await combosDb.createCombo({
    name: "dormant-protected-ref-update",
    strategy: "priority",
    models: [{ kind: "combo-ref", comboName: "child", fallbackOnlyOnQuotaExhaustion: true }],
    config: { nestedComboMode: "execute" },
  });
  const response = await comboRoute.PUT(
    makePutRequest(combo.id, { strategy: "weighted", config: { nestedComboMode: "flatten" } }),
    { params: Promise.resolve({ id: combo.id }) }
  );
  assert.equal(response.status, 200);
});

test("PUT /api/combos/[id] succeeds for a regular (non-quota) combo", async () => {
  const combo = await combosDb.createCombo({
    name: "regular-editable-combo",
    strategy: "priority",
    models: [{ provider: "openai", model: "gpt-4o" }],
  });

  const response = await comboRoute.PUT(
    makePutRequest(combo.id, {
      name: "regular-editable-combo",
      strategy: "round-robin",
      models: [{ providerId: "openai", model: "gpt-4o" }],
    }),
    { params: Promise.resolve({ id: combo.id }) }
  );

  assert.equal(response.status, 200, "PUT regular combo should return 200");

  const body = (await response.json()) as any;
  assert.equal(body.strategy, "round-robin", "Strategy should be updated for regular combo");
});

// ---- 404 still works when combo doesn't exist ----

test("DELETE /api/combos/[id] returns 404 when combo does not exist", async () => {
  const response = await comboRoute.DELETE(makeDeleteRequest("nonexistent-id"), {
    params: Promise.resolve({ id: "nonexistent-id" }),
  });

  assert.equal(response.status, 404, "DELETE nonexistent combo should return 404, not 409");
});

// ---- structural assertion: page filters isHidden ----

test("combos page source filters isHidden from rendered list", async () => {
  const pageSource = fs.readFileSync(
    new URL("../../src/app/(dashboard)/dashboard/combos/page.tsx", import.meta.url).pathname,
    "utf8"
  );
  assert.ok(
    pageSource.includes("!c.isHidden") || pageSource.includes("!combo.isHidden"),
    "Combos page must filter out isHidden combos from the rendered list"
  );
});
