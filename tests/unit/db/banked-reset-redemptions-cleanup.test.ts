import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ORIGINAL_DATA_DIR = process.env.DATA_DIR;
const ORIGINAL_APP_LOG_RETENTION_DAYS = process.env.APP_LOG_RETENTION_DAYS;
const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-banked-cleanup-"));
process.env.DATA_DIR = TEST_DATA_DIR;
process.env.APP_LOG_RETENTION_DAYS = "2";

const core = await import("../../../src/lib/db/core.ts");
const redemptions = await import("../../../src/lib/db/bankedResetRedemptions.ts");
const cleanup = await import("../../../src/lib/db/cleanup.ts");

const DAY_MS = 24 * 60 * 60 * 1000;

function resetStorage() {
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
}

function seed() {
  redemptions.insertBankedResetRedemption({
    connectionId: "conn-old",
    status: "success",
    timestamp: new Date(Date.now() - 5 * DAY_MS).toISOString(),
  });
  redemptions.insertBankedResetRedemption({
    connectionId: "conn-recent",
    status: "success",
    timestamp: new Date(Date.now() - 20 * 60 * 60 * 1000).toISOString(),
  });
}

function remaining(): string[] {
  return redemptions.listRecentBankedResetRedemptions(500).map((row) => row.connectionId);
}

test.beforeEach(() => {
  resetStorage();
});

function restoreEnv(name: string, value: string | undefined) {
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
}

test.after(() => {
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  restoreEnv("DATA_DIR", ORIGINAL_DATA_DIR);
  restoreEnv("APP_LOG_RETENTION_DAYS", ORIGINAL_APP_LOG_RETENTION_DAYS);
});

test("cleanupBankedResetRedemptions deletes rows past the app-log window and keeps the last 24 h", async () => {
  seed();
  const result = await cleanup.cleanupBankedResetRedemptions();
  assert.deepEqual(result, { deleted: 1, errors: 0 });
  assert.deepEqual(remaining(), ["conn-recent"]);
});

test("runAutoCleanup prunes banked_reset_redemptions on the periodic path", async () => {
  seed();
  // Auto-cleanup is on by default (DEFAULT_DATABASE_SETTINGS.retention.autoCleanupEnabled).
  const result = await cleanup.runAutoCleanup();
  assert.deepEqual(result.results.bankedResetRedemptions, { deleted: 1, errors: 0 });
  assert.deepEqual(remaining(), ["conn-recent"]);
});
