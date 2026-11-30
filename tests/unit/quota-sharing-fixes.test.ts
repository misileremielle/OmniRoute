/**
 * tests/unit/quota-sharing-fixes.test.ts
 *
 * storeRateLimitHeaders() + getSaturation() round-trip in saturationSignals. The burn-rate,
 * allocation and quota-store cases left with Quota share (removed from the fork).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-quota-fixes-"));
process.env.DATA_DIR = TEST_DATA_DIR;

const core = await import("../../src/lib/db/core.ts");
const { storeRateLimitHeaders, _clearSaturationCache, getSaturation } =
  await import("../../src/lib/quota/saturationSignals.ts");

test.after(async () => {
  core.resetDbInstance();
  if (fs.existsSync(TEST_DATA_DIR)) {
    fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  }
});

test("storeRateLimitHeaders: stores headers and getSaturation reads them", async () => {
  _clearSaturationCache();

  // Store headers as if Anthropic returned them (800/1000 remaining = 20% used)
  storeRateLimitHeaders("conn-anthropic-1", "anthropic", {
    "anthropic-ratelimit-requests-limit": "1000",
    "anthropic-ratelimit-requests-remaining": "800",
  });

  // Now read via getSaturation — should return ~0.2 (20% used)
  const value = await getSaturation("conn-anthropic-1", "anthropic", {
    unit: "requests",
    window: "hourly",
  });

  assert.ok(value > 0.15, `saturation should be >0.15, got ${value}`);
  assert.ok(value < 0.25, `saturation should be <0.25, got ${value}`);
});

test("storeRateLimitHeaders: ignores non-Anthropic headers gracefully", async () => {
  _clearSaturationCache();

  // Store headers with no rate-limit info
  storeRateLimitHeaders("conn-other", "openai", {
    "content-type": "application/json",
  });

  const value = await getSaturation("conn-other", "openai", {
    unit: "tokens",
    window: "hourly",
  });

  // Should return 0 (no data → generous mode)
  assert.equal(value, 0);
});
