/**
 * "Auto-apply banked resets" — the cap history read (readBankedResetAuditRows).
 *
 * It runs synchronously on every Claude wall and every job tick, so it must seek the
 * window through idx_banked_reset_redemptions_timestamp instead of scanning the table, and
 * it must return every row of the window (no page cap), or the caps undercount. The
 * timestamp bound is a plain text compare, which is only correct because the writer stores
 * ISO-8601 UTC timestamps — checked here against the real writer.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { SqliteAdapter } from "../../src/lib/db/adapters/types.ts";

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-banked-reset-history-"));
process.env.DATA_DIR = TEST_DATA_DIR;

const core = await import("../../src/lib/db/core.ts");
const redemptions = await import("../../src/lib/db/bankedResetRedemptions.ts");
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

function insertRows(rows: { timestamp: string; target?: string }[]) {
  db().exec("BEGIN");
  try {
    for (const row of rows) {
      redemptions.insertBankedResetRedemption({
        timestamp: row.timestamp,
        connectionId: row.target ?? "conn-a",
        status: "success",
        provider: "codex",
        creditType: "codexCredits",
      });
    }
    db().exec("COMMIT");
  } catch (error) {
    db().exec("ROLLBACK");
    throw error;
  }
}

/** Run `fn` and return every banked_reset_redemptions read it executed, with its parameters. */
function captureReads<T>(fn: () => T) {
  const instance = db();
  const original = instance.prepare;
  const captured: { sql: string; params: unknown[] }[] = [];
  instance.prepare = function (sql: string) {
    const stmt = original.call(this, sql);
    if (!/\bFROM banked_reset_redemptions\b/.test(sql)) return stmt;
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

test("the real writer stamps redemption rows with ISO-8601 UTC timestamps", () => {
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

test("every row of the window is returned, with no page cap", () => {
  const now = Date.now();
  const iso = (ms: number) => new Date(ms).toISOString();
  insertRows([
    ...Array.from({ length: 650 }, (_, i) => ({ timestamp: iso(now - i * 60_000) })),
    // Outside the window.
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
  // A long history: the 24 h window is a sliver of it.
  insertRows(Array.from({ length: 5_000 }, (_, i) => ({ timestamp: iso(now - i * HOUR_MS) })));
  const since = iso(now - 24 * HOUR_MS);

  for (const phase of ["no statistics", "after ANALYZE"]) {
    if (phase === "after ANALYZE") db().exec("ANALYZE");
    const { result, captured } = captureReads(() => audit.readBankedResetAuditRows(since));
    assert.equal(result.length, 25, phase);
    assert.equal(captured.length, 1, `${phase}: one read`);
    const [read] = captured;
    assert.doesNotMatch(read.sql, /\bLIKE\b|datetime\(/i, `${phase}: no LIKE / datetime() scan`);
    assert.doesNotMatch(read.sql, /\bLIMIT\b/i, `${phase}: no page cap`);
    const plan = planOf(read);
    assert.ok(
      plan.some((detail) =>
        /^SEARCH banked_reset_redemptions USING INDEX idx_banked_reset_redemptions_timestamp/.test(
          detail
        )
      ),
      `${phase}: expected a timestamp index seek, got ${JSON.stringify(plan)}`
    );
    assert.ok(
      plan.every((detail) => !/^SCAN banked_reset_redemptions\b/.test(detail)),
      `${phase}: no table scan, got ${JSON.stringify(plan)}`
    );
  }
});
