import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const MIGRATION = fs.readFileSync(
  path.join(process.cwd(), "src/lib/db/migrations/20261206075220_drop_audit_logs.sql"),
  "utf8"
);

function seededDb() {
  const db = new Database(":memory:");
  db.exec(`
    CREATE TABLE key_value (namespace TEXT, key TEXT, value TEXT, PRIMARY KEY (namespace, key));
    CREATE TABLE config_audit_log (id INTEGER PRIMARY KEY);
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
  `);
  const kv = db.prepare("INSERT INTO key_value (namespace, key, value) VALUES (?, ?, ?)");
  kv.run("databaseSettings", "retention.configAudit", "30");
  kv.run("databaseSettings", "configAudit", "30");
  kv.run("databaseSettings", "retention.mcpAudit", "30");
  const audit = db.prepare(
    "INSERT INTO audit_log (timestamp, action, target, status, details) VALUES (?, ?, ?, ?, ?)"
  );
  audit.run(
    "2026-12-01T00:00:00.000Z",
    "bankedReset.redeem",
    "conn-1",
    "success",
    JSON.stringify({ provider: "codex", creditType: "weekly", mode: "auto", trigger: "job" })
  );
  audit.run("2026-12-01T00:00:01.000Z", "settings.update", "settings", "success", "{}");
  return db;
}

function keys(db: Database.Database): string[] {
  return (
    db
      .prepare("SELECT key FROM key_value WHERE namespace = 'databaseSettings' ORDER BY key")
      .all() as Array<{ key: string }>
  ).map((row) => row.key);
}

function tables(db: Database.Database): string[] {
  return (
    db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all() as Array<{
      name: string;
    }>
  ).map((row) => row.name);
}

test("drop_audit_logs copies banked-reset rows, drops both audit tables and their settings", () => {
  const db = seededDb();
  db.exec(MIGRATION);

  const rows = db.prepare("SELECT * FROM banked_reset_redemptions").all();
  assert.deepEqual(rows, [
    {
      id: 1,
      timestamp: "2026-12-01T00:00:00.000Z",
      connection_id: "conn-1",
      status: "success",
      provider: "codex",
      credit_type: "weekly",
      mode: "auto",
      trigger_kind: "job",
      reason: null,
    },
  ]);
  assert.ok(!tables(db).includes("audit_log"));
  assert.ok(!tables(db).includes("config_audit_log"));
  // The settings writer saves retention.configAudit; configAudit is the legacy flat key.
  assert.deepEqual(keys(db), ["retention.mcpAudit"]);
  db.close();
});

test("drop_audit_logs runs on a database that never created audit_log", () => {
  const db = new Database(":memory:");
  db.exec(
    "CREATE TABLE key_value (namespace TEXT, key TEXT, value TEXT, PRIMARY KEY (namespace, key));"
  );
  db.exec(MIGRATION);
  assert.equal(
    (db.prepare("SELECT COUNT(*) AS n FROM banked_reset_redemptions").get() as { n: number }).n,
    0
  );
  assert.ok(!tables(db).includes("audit_log"));
  db.close();
});
