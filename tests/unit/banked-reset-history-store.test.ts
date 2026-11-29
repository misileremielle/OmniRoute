/**
 * "Auto-apply banked resets" — the redemption history store (banked_reset_history).
 *
 * The caps read (readBankedResetAuditRows) runs synchronously on every Claude wall and every
 * job tick, so it must seek the window through the timestamp index instead of scanning, and
 * it must return every row of the window (no page cap), or the caps undercount. The
 * timestamp bound is a plain text compare, which is only correct because the writer stamps
 * ISO-8601 UTC timestamps — checked here against the real writer.
 *
 * The migration moves the rows the old audit_log held into the new table, so the caps and
 * the dashboard history survive the upgrade, and drops audit_log and config_audit_log.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { SqliteAdapter } from "../../src/lib/db/adapters/types.ts";

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-banked-reset-history-"));
process.env.DATA_DIR = TEST_DATA_DIR;

const MIGRATION = new URL(
  "../../src/lib/db/migrations/20261129113405_banked_reset_history.sql",
  import.meta.url
);

const core = await import("../../src/lib/db/core.ts");
const store = await import("../../src/lib/db/bankedResetHistory.ts");
const audit = await import("../../src/lib/usage/bankedResetAudit.ts");

const HOUR_MS = 3_600_000;
const ISO_UTC = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;

test.beforeEach(() => {
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
});

test.after(() => {
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

function db(): SqliteAdapter {
  return core.getDbInstance() as SqliteAdapter;
}

function insertRows(rows: { timestamp: string; connectionId?: string; status?: string }[]) {
  db().exec("BEGIN");
  try {
    for (const row of rows) {
      store.insertBankedResetHistory({
        timestamp: row.timestamp,
        connectionId: row.connectionId ?? "conn-a",
        status: row.status ?? "success",
        provider: "codex",
        creditType: "codexCredits",
        mode: "eager",
        trigger: "walled-session",
        reason: "walled-session",
      });
    }
    db().exec("COMMIT");
  } catch (error) {
    db().exec("ROLLBACK");
    throw error;
  }
}

/** Run `fn` and return every banked_reset_history read it executed, with its parameters. */
function captureHistoryReads<T>(fn: () => T) {
  const instance = db();
  const original = instance.prepare;
  const captured: { sql: string; params: unknown[] }[] = [];
  instance.prepare = function (sql: string) {
    const stmt = original.call(this, sql);
    if (!/\bFROM banked_reset_history\b/.test(sql)) return stmt;
    const record =
      (method: "get" | "all" | "run") =>
      (...params: unknown[]) => {
        captured.push({ sql, params });
        return (stmt[method] as (...args: unknown[]) => unknown)(...params);
      };
    return { ...stmt, run: record("run"), get: record("get"), all: record("all") } as typeof stmt;
  };
  try {
    return { result: fn(), captured };
  } finally {
    instance.prepare = original;
  }
}

function planOf(read: { sql: string; params: unknown[] }): string[] {
  return (
    db()
      .prepare(`EXPLAIN QUERY PLAN ${read.sql}`)
      .all(...read.params) as { detail: string }[]
  ).map((row) => row.detail);
}

test("the real writer stamps history rows with ISO-8601 UTC timestamps", () => {
  audit.recordBankedResetOutcome(
    {
      connectionId: "conn-a",
      provider: "claude",
      creditType: "claudeSessionReset",
      mode: "eager",
      trigger: "walled-session",
      reason: "walled-session",
      status: "unknown",
    },
    audit.createDefaultBankedResetSinks()
  );
  const rows = audit.readBankedResetAuditRows(new Date(Date.now() - HOUR_MS).toISOString());
  assert.equal(rows.length, 1);
  assert.match(rows[0].timestamp, ISO_UTC);
  assert.deepEqual(
    { target: rows[0].target, status: rows[0].status, creditType: rows[0].creditType },
    { target: "conn-a", status: "unknown", creditType: "claudeSessionReset" }
  );
});

test("every row of the window is returned — no page cap — and older rows are left out", () => {
  const now = Date.now();
  const iso = (ms: number) => new Date(ms).toISOString();
  insertRows([
    ...Array.from({ length: 650 }, (_, i) => ({ timestamp: iso(now - i * 60_000) })),
    { timestamp: iso(now - 25 * HOUR_MS) },
  ]);
  const rows = audit.readBankedResetAuditRows(iso(now - 24 * HOUR_MS));
  assert.equal(rows.length, 650);
  assert.ok(rows.every((row) => row.creditType === "codexCredits"));
  assert.equal(
    audit.summarizeBankedResetHistory(rows, { connectionId: "conn-a", mode: "eager", now })
      .accountRedemptions24h,
    650
  );
});

test("the cap history read seeks the timestamp index, with or without ANALYZE statistics", () => {
  const now = Date.now();
  const iso = (ms: number) => new Date(ms).toISOString();
  // Months of history: the last day is a sliver of the table.
  insertRows(Array.from({ length: 5_000 }, (_, i) => ({ timestamp: iso(now - i * 30 * 60_000) })));
  const since = iso(now - 24 * HOUR_MS);

  for (const phase of ["no statistics", "after ANALYZE"]) {
    if (phase === "after ANALYZE") db().exec("ANALYZE");
    const { result, captured } = captureHistoryReads(() => audit.readBankedResetAuditRows(since));
    assert.equal(result.length, 49, phase);
    assert.equal(captured.length, 1, `${phase}: one history read`);
    const [read] = captured;
    assert.doesNotMatch(read.sql, /\bLIKE\b|datetime\(/i, `${phase}: no LIKE / datetime() scan`);
    assert.doesNotMatch(read.sql, /\bLIMIT\b/i, `${phase}: no page cap`);
    const plan = planOf(read);
    assert.ok(
      plan.some((detail) =>
        /^SEARCH banked_reset_history USING INDEX idx_banked_reset_history_timestamp/.test(detail)
      ),
      `${phase}: expected a timestamp index seek, got ${JSON.stringify(plan)}`
    );
  }
});

test("rows older than the cutoff are deleted, newer ones kept", () => {
  const now = Date.now();
  const iso = (ms: number) => new Date(ms).toISOString();
  insertRows([
    { timestamp: iso(now - 91 * 24 * HOUR_MS) },
    { timestamp: iso(now - 89 * 24 * HOUR_MS) },
    { timestamp: iso(now - HOUR_MS) },
  ]);
  const deleted = store.deleteBankedResetHistoryBefore(iso(now - 90 * 24 * HOUR_MS));
  assert.equal(deleted, 1);
  assert.equal(store.listRecentBankedResetHistory(10).length, 2);
});

test("the migration copies the old bankedReset.redeem audit rows and drops the audit tables", () => {
  const instance = db();
  // An upgraded install: audit_log was created at runtime by the old compliance module.
  instance.exec(`
    CREATE TABLE audit_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      timestamp TEXT NOT NULL DEFAULT (datetime('now')),
      action TEXT NOT NULL,
      actor TEXT NOT NULL DEFAULT 'system',
      target TEXT,
      details TEXT,
      ip_address TEXT,
      resource_type TEXT,
      status TEXT,
      request_id TEXT,
      metadata TEXT
    );
    CREATE TABLE IF NOT EXISTS config_audit_log (id INTEGER PRIMARY KEY);
  `);
  const insert = instance.prepare(
    "INSERT INTO audit_log (timestamp, action, target, status, details) VALUES (?, ?, ?, ?, ?)"
  );
  const details = JSON.stringify({
    provider: "claude",
    creditType: "claudeSessionReset",
    mode: "dry-run",
    trigger: "walled-session",
    reason: "walled-session",
  });
  insert.run("2026-11-28T10:00:00.000Z", "bankedReset.redeem", "conn-a", "dry-run", details);
  insert.run("2026-11-28T11:00:00.000Z", "bankedReset.redeem", "conn-b", "success", "not json");
  insert.run("2026-11-28T12:00:00.000Z", "auth.login", "admin", "success", null);

  instance.exec(fs.readFileSync(MIGRATION, "utf8"));

  const tables = (
    instance
      .prepare(
        "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('audit_log', 'config_audit_log')"
      )
      .all() as { name: string }[]
  ).map((row) => row.name);
  assert.deepEqual(tables, []);

  const rows = store.listRecentBankedResetHistory(10);
  assert.deepEqual(
    rows.map(({ id: _id, ...row }) => row),
    [
      {
        timestamp: "2026-11-28T11:00:00.000Z",
        connectionId: "conn-b",
        status: "success",
        provider: null,
        creditType: null,
        mode: null,
        trigger: null,
        reason: null,
      },
      {
        timestamp: "2026-11-28T10:00:00.000Z",
        connectionId: "conn-a",
        status: "dry-run",
        provider: "claude",
        creditType: "claudeSessionReset",
        mode: "dry-run",
        trigger: "walled-session",
        reason: "walled-session",
      },
    ]
  );
});

test("a clean install gets the table from the migration", () => {
  const applied = db()
    .prepare("SELECT version FROM _omniroute_migrations WHERE version = ?")
    .get("20261129113405");
  assert.ok(applied, "the migration is recorded in the ledger");
  const table = db()
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get("banked_reset_history");
  assert.ok(table);
});
