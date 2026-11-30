// The fork removed Evals (the suite runner, its page and eval-score combo routing).
// Migration 20261130124221 drops the suite, case and run tables with their indexes.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-drop-evals-"));
process.env.DATA_DIR = TEST_DATA_DIR;
process.env.DISABLE_SQLITE_AUTO_BACKUP = "true";

const core = await import("../../../src/lib/db/core.ts");
const { runMigrations } = await import("../../../src/lib/db/migrationRunner.ts");

type Db = ReturnType<typeof core.getDbInstance>;

const DROP_EVALS_VERSION = "20261130124221";
const EVAL_TABLES = ["eval_suites", "eval_cases", "eval_runs"];
const EVAL_INDEXES = [
  "idx_eval_runs_suite_created_at",
  "idx_eval_runs_group_id",
  "idx_eval_runs_created_at",
  "idx_eval_suites_updated_at",
  "idx_eval_cases_suite_order",
];

function resetStorage() {
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
}

test.beforeEach(resetStorage);
test.after(() => {
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

function hasObject(db: Db, type: "table" | "index", name: string): boolean {
  return Boolean(
    db.prepare("SELECT 1 FROM sqlite_master WHERE type = ? AND name = ?").get(type, name)
  );
}

function migrationSql(file: string): string {
  return fs.readFileSync(path.resolve("src/lib/db/migrations", file), "utf8");
}

test("a fresh database has no eval tables or indexes", () => {
  const db = core.getDbInstance();
  for (const table of EVAL_TABLES) assert.equal(hasObject(db, "table", table), false, table);
  for (const index of EVAL_INDEXES) assert.equal(hasObject(db, "index", index), false, index);
});

test("an upgraded database loses the eval tables and their rows, and keeps combos", () => {
  const db = core.getDbInstance();
  // Rebuild what a database from before the removal holds, then run the migration again.
  if (!hasObject(db, "table", "eval_runs")) db.exec(migrationSql("030_create_eval_runs.sql"));
  if (!hasObject(db, "table", "eval_suites")) db.exec(migrationSql("031_create_eval_suites.sql"));
  const now = new Date().toISOString();
  db.prepare(
    "INSERT INTO eval_suites (id, name, created_at, updated_at) VALUES ('s1', 'Suite', ?, ?)"
  ).run(now, now);
  db.prepare(
    "INSERT INTO eval_cases (id, suite_id, name, input_json, expected_strategy, created_at, updated_at) VALUES ('c1', 's1', 'Case', '{}', 'contains', ?, ?)"
  ).run(now, now);
  db.prepare(
    "INSERT INTO eval_runs (id, suite_id, suite_name, target_type, target_label, summary_json, results_json, created_at) VALUES ('r1', 's1', 'Suite', 'model', 'gpt', '{}', '[]', ?)"
  ).run(now);
  db.prepare(
    "INSERT INTO combos (id, name, data, created_at, updated_at) VALUES ('k1', 'keep-me', '{}', ?, ?)"
  ).run(now, now);
  db.prepare("DELETE FROM _omniroute_migrations WHERE version = ?").run(DROP_EVALS_VERSION);
  assert.equal(hasObject(db, "table", "eval_runs"), true);

  runMigrations(db);

  for (const table of EVAL_TABLES) assert.equal(hasObject(db, "table", table), false, table);
  for (const index of EVAL_INDEXES) assert.equal(hasObject(db, "index", index), false, index);
  const combo = db.prepare("SELECT name FROM combos WHERE id = 'k1'").get() as { name: string };
  assert.equal(combo?.name, "keep-me");
});
