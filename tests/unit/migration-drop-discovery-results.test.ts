import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-drop-discovery-results-"));
process.env.DATA_DIR = TEST_DATA_DIR;

const core = await import("../../src/lib/db/core.ts");
const { runMigrations } = await import("../../src/lib/db/migrationRunner.ts");

test.after(() => {
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

function hasDiscoveryTable(db: ReturnType<typeof core.getDbInstance>): boolean {
  return Boolean(
    db
      .prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'discovery_results'")
      .get()
  );
}

test("the Discovery removal drops discovery_results and a later run does not recreate it", () => {
  const db = core.getDbInstance();

  assert.ok(
    db
      .prepare("SELECT 1 FROM _omniroute_migrations WHERE version = ? AND name = ?")
      .get("20261203054258", "drop_discovery_results"),
    "the drop migration must be recorded"
  );
  assert.equal(hasDiscoveryTable(db), false, "discovery_results must be gone after migrating");

  // Migration 074 is in the runner's required-table list; once the drop is recorded, the
  // missing table must not trigger a replay of 074.
  runMigrations(db as never);
  assert.equal(hasDiscoveryTable(db), false, "a second run must not bring the table back");
});
