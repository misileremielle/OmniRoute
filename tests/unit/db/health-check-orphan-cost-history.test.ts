/**
 * Regression: automatic health-check repair must not delete the spend history
 * of a synthetic (non-persisted) API key identity.
 *
 * The deployment-time env key authenticates without an `api_keys` row, so its
 * `domain_cost_history` rows used to look like broken references and were
 * deleted every repair cycle, which reset its USD usage limits.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import type Database from "better-sqlite3";
import {
  BETTER_SQLITE3_SKIP_REASON,
  loadBetterSqlite3,
} from "../_helpers/betterSqlite3Availability.ts";

import { runDbHealthCheck, type DbHealthCheckResult } from "../../../src/lib/db/healthCheck.ts";
import { SYNTHETIC_ENV_API_KEY_ID } from "../../../src/shared/constants/apiKeyIdentities.ts";
import type { SqliteAdapter } from "../../../src/lib/db/adapters/types.ts";

// #15107: load the native driver lazily so a missing addon skips these tests with a
// documented reason instead of failing the whole file at import time.
const BetterSqlite3 = loadBetterSqlite3();
const skip = BetterSqlite3 ? false : BETTER_SQLITE3_SKIP_REASON;

function openNativeDb(file: string, options?: Database.Options): Database.Database {
  if (!BetterSqlite3) throw new Error(BETTER_SQLITE3_SKIP_REASON);
  return new BetterSqlite3(file, options);
}

const MANAGED_KEY_ID = "11111111-2222-3333-4444-555555555555";
const REAL_ORPHAN_ID = "99999999-8888-7777-6666-555555555555";

type Harness = {
  cleanup: () => void;
  backups: number;
  run: (autoRepair?: boolean) => DbHealthCheckResult;
  historyIds: () => string[];
};

function adapt(raw: Database.Database, name: string): SqliteAdapter {
  return {
    driver: "better-sqlite3" as const,
    get open() {
      return raw.open;
    },
    name,
    prepare: (sql: string) => raw.prepare(sql),
    exec: (sql: string) => raw.exec(sql),
    pragma: (p: string, o?: { simple?: boolean }) => raw.pragma(p, o),
    transaction: (fn: (...args: unknown[]) => unknown) => raw.transaction(fn),
    immediate: (fn: () => void) => raw.transaction(fn).immediate(),
    backup: async () => undefined,
    checkpoint: () => undefined,
    close: () => raw.close(),
    raw,
  };
}

function makeHarness(history: string[]): Harness {
  const dir = mkdtempSync(path.join(tmpdir(), "omniroute-healthcheck-"));
  const file = path.join(dir, "storage.sqlite");
  const raw = openNativeDb(file);
  raw.exec(`
    CREATE TABLE api_keys (id TEXT PRIMARY KEY, name TEXT);
    CREATE TABLE domain_cost_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      api_key_id TEXT NOT NULL,
      cost REAL,
      timestamp INTEGER
    );
    CREATE TABLE db_meta (key TEXT PRIMARY KEY, value TEXT);
    INSERT INTO db_meta (key, value) VALUES ('schema_version', '1');
  `);
  raw.prepare("INSERT INTO api_keys (id, name) VALUES (?, ?)").run(MANAGED_KEY_ID, "managed");
  for (const id of history) {
    raw
      .prepare("INSERT INTO domain_cost_history (api_key_id, cost, timestamp) VALUES (?, 0.01, ?)")
      .run(id, Date.now());
  }
  const db = adapt(raw, file);
  const harness: Harness = {
    backups: 0,
    cleanup: () => {
      raw.close();
      rmSync(dir, { recursive: true, force: true });
    },
    run: (autoRepair = true) =>
      runDbHealthCheck(db, {
        autoRepair,
        skipIntegrityCheck: true,
        expectedSchemaVersion: "1",
        createBackupBeforeRepair: () => {
          harness.backups += 1;
          return true;
        },
      }),
    historyIds: () =>
      (
        raw.prepare("SELECT api_key_id FROM domain_cost_history ORDER BY api_key_id").all() as {
          api_key_id: string;
        }[]
      ).map((r) => r.api_key_id),
  };
  return harness;
}

test("a managed key's history survives repair", { skip }, () => {
  const h = makeHarness([MANAGED_KEY_ID]);
  try {
    h.run();
    assert.deepEqual(h.historyIds(), [MANAGED_KEY_ID]);
  } finally {
    h.cleanup();
  }
});

test(
  "the synthetic env key's history survives repeated repair and is not reported",
  { skip },
  () => {
    const h = makeHarness([SYNTHETIC_ENV_API_KEY_ID]);
    try {
      let result: DbHealthCheckResult | null = null;
      for (let cycle = 0; cycle < 5; cycle += 1) result = h.run();
      assert.deepEqual(h.historyIds(), [SYNTHETIC_ENV_API_KEY_ID]);
      assert.equal(
        result?.issues.filter((i) => i.type === "broken_reference").length,
        0,
        "a synthetic owner must not even be reported as a broken reference"
      );
      assert.equal(h.backups, 0, "a no-op repair must not take a backup");
    } finally {
      h.cleanup();
    }
  }
);

test("a genuine orphan is removed after a backup", { skip }, () => {
  const h = makeHarness([REAL_ORPHAN_ID]);
  try {
    const result = h.run();
    assert.deepEqual(h.historyIds(), []);
    assert.equal(result.repairedCount, 1);
    assert.equal(h.backups, 1);
    assert.equal(result.backupCreated, true);
  } finally {
    h.cleanup();
  }
});

test("mixed owners: only the orphan goes", { skip }, () => {
  const h = makeHarness([MANAGED_KEY_ID, SYNTHETIC_ENV_API_KEY_ID, REAL_ORPHAN_ID]);
  try {
    h.run();
    assert.deepEqual(h.historyIds().sort(), [MANAGED_KEY_ID, SYNTHETIC_ENV_API_KEY_ID].sort());
  } finally {
    h.cleanup();
  }
});

test("read-only check reports the orphan but deletes nothing", { skip }, () => {
  const h = makeHarness([REAL_ORPHAN_ID]);
  try {
    const result = h.run(false);
    assert.deepEqual(h.historyIds(), [REAL_ORPHAN_ID], "autoRepair=false must not delete");
    assert.equal(
      result.issues.some((i) => i.table === "domain_cost_history"),
      true
    );
    assert.equal(h.backups, 0);
  } finally {
    h.cleanup();
  }
});
