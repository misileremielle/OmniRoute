// The fork removed Teams (billing cost centers). Migration 20261130002556 drops the Teams
// tables and the two usage_history indexes on the team columns. The columns stay (dropping
// one rewrites the whole table) and new usage rows leave them empty.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-drop-teams-"));
process.env.DATA_DIR = TEST_DATA_DIR;
process.env.DISABLE_SQLITE_AUTO_BACKUP = "true";

const core = await import("../../../src/lib/db/core.ts");
const { runMigrations } = await import("../../../src/lib/db/migrationRunner.ts");
const usageHistory = await import("../../../src/lib/usage/usageHistory.ts");
const batch = await import("../../../src/lib/usage/logWriteBatch.ts");

type Db = ReturnType<typeof core.getDbInstance>;

const DROP_TEAMS_VERSION = "20261130002556";
const TEAM_TABLES = ["teams", "api_key_billing_team_history", "daily_team_usage_summary"];
const TEAM_INDEXES = [
  "idx_usage_history_billing_team_time",
  "idx_usage_history_team_rollup_pending",
];

function resetStorage() {
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
}

test.beforeEach(resetStorage);
test.after(async () => {
  await batch.waitForLogWriteBatch();
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

function hasObject(db: Db, type: "table" | "index", name: string): boolean {
  return Boolean(
    db.prepare("SELECT 1 FROM sqlite_master WHERE type = ? AND name = ?").get(type, name)
  );
}

function usageColumns(db: Db): string[] {
  return (db.prepare("PRAGMA table_info(usage_history)").all() as { name: string }[]).map(
    (column) => column.name
  );
}

function migrationSql(file: string): string {
  return fs.readFileSync(path.resolve("src/lib/db/migrations", file), "utf8");
}

test("a fresh database has no Teams tables or team indexes, and keeps the columns", () => {
  const db = core.getDbInstance();
  for (const table of TEAM_TABLES) assert.equal(hasObject(db, "table", table), false, table);
  for (const index of TEAM_INDEXES) assert.equal(hasObject(db, "index", index), false, index);
  const columns = usageColumns(db);
  assert.ok(columns.includes("billing_team_id"));
  assert.ok(columns.includes("team_rollup_processed_at"));
});

test("an upgraded database with Teams data loses the tables and keeps usage rows", () => {
  const db = core.getDbInstance();
  // Rebuild what a database from before the removal holds, then run the migration again.
  db.exec(migrationSql("215_team_cost_centers.sql"));
  db.exec(migrationSql("216_team_cost_shapes.sql"));
  const now = new Date().toISOString();
  db.prepare("INSERT INTO teams (id, name, created_at, updated_at) VALUES ('t1', 'T', ?, ?)").run(
    now,
    now
  );
  db.prepare(
    `INSERT INTO daily_team_usage_summary (team_id, api_key_id, provider, model, date)
     VALUES ('t1', 'k1', 'openai', 'gpt', '2026-11-01')`
  ).run();
  db.prepare(
    "INSERT INTO usage_history (provider, model, billing_team_id, timestamp) VALUES ('openai', 'gpt', 't1', ?)"
  ).run(now);
  db.prepare("DELETE FROM _omniroute_migrations WHERE version = ?").run(DROP_TEAMS_VERSION);
  assert.equal(hasObject(db, "table", "teams"), true);

  runMigrations(db);

  for (const table of TEAM_TABLES) assert.equal(hasObject(db, "table", table), false, table);
  for (const index of TEAM_INDEXES) assert.equal(hasObject(db, "index", index), false, index);
  const row = db.prepare("SELECT billing_team_id FROM usage_history").get() as {
    billing_team_id: string | null;
  };
  assert.equal(row.billing_team_id, "t1", "old rows keep their value; nothing reads it");
});

test("a new usage row leaves the team columns empty", async () => {
  const db = core.getDbInstance();
  await usageHistory.saveRequestUsage({
    provider: "openai",
    model: "gpt-team-free",
    tokens: { input: 3, output: 2 },
    status: "200",
    success: true,
    latencyMs: 1,
    apiKeyId: "key-1",
    timestamp: new Date().toISOString(),
  });
  await batch.waitForLogWriteBatch();
  const row = db
    .prepare(
      "SELECT billing_team_id, team_rollup_processed_at FROM usage_history WHERE model = 'gpt-team-free'"
    )
    .get() as { billing_team_id: string | null; team_rollup_processed_at: string | null };
  assert.deepEqual(row, { billing_team_id: null, team_rollup_processed_at: null });
});
