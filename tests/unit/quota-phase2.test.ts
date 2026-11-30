import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omni-quota-phase2-"));
process.env.DATA_DIR = TEST_DATA_DIR;

const coreDb = await import("../../src/lib/db/core.ts");
const { getQuotaAnalyticsSummary } = await import("../../src/lib/quota/quotaAnalytics");
const { resetExpiredQuotaWindows } = await import("../../src/lib/quota/quotaResetTimers");
const { recordProviderQuotaUsage, getProviderQuota } =
  await import("../../src/lib/quota/providerQuotaState");
const { getDbInstance } = coreDb;

async function resetStorage() {
  coreDb.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
}

test.beforeEach(async () => {
  await resetStorage();
});

test.after(() => {
  coreDb.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

test("recordProviderQuotaUsage & getQuotaAnalyticsSummary: records and aggregates quota analytics", () => {
  const connId = "test-conn-p2-01";
  const model = "gpt-4o";

  recordProviderQuotaUsage(connId, model, 80000, { tokenLimit: 100000, windowMs: 120_000 });

  const snapshot = getProviderQuota(connId, model);
  assert.ok(snapshot);
  assert.equal(snapshot?.tokensUsed, 80000);
  assert.equal(snapshot?.tokenLimit, 100000);

  const analytics = getQuotaAnalyticsSummary();
  assert.ok(analytics.totalConnectionsTracked > 0);
  assert.ok(analytics.connections.some((c) => c.connectionId === connId));
});

test("quotaResetTimers: tracks active reset items and purges expired windows", () => {
  const connId = "test-conn-expired";
  const model = "claude-sonnet-4-6";
  const now = Date.now();

  // Seed an already-expired window directly (recordProviderQuotaUsage always
  // computes windows from Date.now(), so it cannot create a past window).
  const db = getDbInstance();
  db.prepare(
    `INSERT OR REPLACE INTO provider_quota_state
     (connection_id, model, tokens_used, token_limit, window_start, window_reset, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(connId, model, 5000, 5000, now - 10_000, now - 1_000, new Date().toISOString());

  const expiredCount = resetExpiredQuotaWindows();
  assert.ok(expiredCount >= 1);
});
