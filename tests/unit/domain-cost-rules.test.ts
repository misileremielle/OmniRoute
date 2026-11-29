import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-domain-cost-"));
process.env.DATA_DIR = TEST_DATA_DIR;

const core = await import("../../src/lib/db/core.ts");
const costRules = await import("../../src/domain/costRules.ts");
const domainState = await import("../../src/lib/db/domainState.ts");

async function resetStorage() {
  costRules.resetCostData();
  core.resetDbInstance();

  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      if (fs.existsSync(TEST_DATA_DIR)) {
        fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
      }
      break;
    } catch (error: any) {
      if ((error?.code === "EBUSY" || error?.code === "EPERM") && attempt < 9) {
        await new Promise((resolve) => setTimeout(resolve, 50 * (attempt + 1)));
      } else {
        throw error;
      }
    }
  }

  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
}

test.beforeEach(async () => {
  await resetStorage();
});

test.after(async () => {
  costRules.resetCostData();
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

test("getRecordedSpendSince sums persisted history and the pending buffer inside the window", () => {
  const now = Date.now();
  domainState.saveCostEntry("key-window", 2.5, now - 1_000);
  domainState.saveCostEntry("key-window", 1.5, now - 2 * 24 * 60 * 60 * 1000);
  costRules.recordCost("key-window", 0.75);

  assert.equal(costRules.getRecordedSpendSince("key-window", 0), 4.75);
  assert.equal(costRules.getRecordedSpendSince("key-window", now - 60 * 60 * 1000), 3.25);
  assert.equal(costRules.getRecordedSpendSince("other-key", 0), 0);
});

test("getRecordedSpendSince returns 0 when the history table is unreadable", () => {
  domainState.saveCostEntry("key-broken", 2, Date.now());
  core.getDbInstance().exec("DROP TABLE domain_cost_history");
  assert.equal(costRules.getRecordedSpendSince("key-broken", 0), 0);
});

test("resetCostData clears persisted and buffered spend", () => {
  domainState.saveCostEntry("key-reset", 2, Date.now());
  costRules.recordCost("key-reset", 1);
  costRules.resetCostData();
  assert.equal(costRules.getRecordedSpendSince("key-reset", 0), 0);
});

test("getBudgetWindow: daily windows start at the reset time, the previous day before it", () => {
  const noon = Date.UTC(2026, 3, 17, 12, 0, 0);
  assert.deepEqual(costRules.getBudgetWindow("daily", "06:30", noon), {
    periodStartAt: Date.UTC(2026, 3, 17, 6, 30),
    nextResetAt: Date.UTC(2026, 3, 18, 6, 30),
  });
  const early = Date.UTC(2026, 3, 17, 3, 0, 0);
  assert.deepEqual(costRules.getBudgetWindow("daily", "06:30", early), {
    periodStartAt: Date.UTC(2026, 3, 16, 6, 30),
    nextResetAt: Date.UTC(2026, 3, 17, 6, 30),
  });
});

test("getBudgetWindow: weekly windows start on Monday", () => {
  // 2026-04-17 is a Friday; its week starts Monday 2026-04-13.
  const friday = Date.UTC(2026, 3, 17, 12, 0, 0);
  assert.deepEqual(costRules.getBudgetWindow("weekly", "06:30", friday), {
    periodStartAt: Date.UTC(2026, 3, 13, 6, 30),
    nextResetAt: Date.UTC(2026, 3, 20, 6, 30),
  });
  const mondayBeforeReset = Date.UTC(2026, 3, 13, 5, 0, 0);
  assert.deepEqual(costRules.getBudgetWindow("weekly", "06:30", mondayBeforeReset), {
    periodStartAt: Date.UTC(2026, 3, 6, 6, 30),
    nextResetAt: Date.UTC(2026, 3, 13, 6, 30),
  });
});

test("getBudgetWindow: monthly windows start on the 1st; a bad reset time means midnight", () => {
  const mid = Date.UTC(2026, 4, 15, 12, 0, 0);
  assert.deepEqual(costRules.getBudgetWindow("monthly", "not-a-time", mid), {
    periodStartAt: Date.UTC(2026, 4, 1),
    nextResetAt: Date.UTC(2026, 5, 1),
  });
});
