// The fork removed Quota share. Migration 20261130025703 deletes the auto-minted qtSd/
// combos (case-sensitive prefix) and drops the pool, group, allocation, model-cap,
// schedule, consumption and provider-plan tables. api_keys.allowed_quotas stays: a
// non-empty binding now marks a key that is refused until it is cleared.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-drop-quota-share-"));
process.env.DATA_DIR = TEST_DATA_DIR;
process.env.DISABLE_SQLITE_AUTO_BACKUP = "true";

const core = await import("../../../src/lib/db/core.ts");
const { runMigrations } = await import("../../../src/lib/db/migrationRunner.ts");

type Db = ReturnType<typeof core.getDbInstance>;

const DROP_QUOTA_SHARE_VERSION = "20261130025703";
const QUOTA_SHARE_TABLES = [
  "quota_consumption",
  "provider_plans",
  "quota_pools",
  "quota_allocations",
  "quota_pool_connections",
  "quota_groups",
  "quota_allocation_model_caps",
  "quota_schedules",
];
// [migration file, table it creates]. 088 also adds quota_pools.group_id, so each file
// is replayed only while its table is missing (a database that still has the tables,
// e.g. when this migration is absent, must not hit "duplicate column" during setup).
const CREATING_MIGRATIONS: Array<[string, string]> = [
  ["078_quota_consumption.sql", "quota_consumption"],
  ["079_provider_plans.sql", "provider_plans"],
  ["085_quota_pools.sql", "quota_pools"],
  ["087_quota_pool_connections.sql", "quota_pool_connections"],
  ["088_quota_groups.sql", "quota_groups"],
  ["106_quota_allocation_model_caps.sql", "quota_allocation_model_caps"],
  ["189_quota_schedules.sql", "quota_schedules"],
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

function hasTable(db: Db, name: string): boolean {
  return Boolean(
    db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name)
  );
}

function migrationSql(file: string): string {
  return fs.readFileSync(path.resolve("src/lib/db/migrations", file), "utf8");
}

function insertCombo(db: Db, id: string, name: string) {
  const now = new Date().toISOString();
  db.prepare(
    "INSERT INTO combos (id, name, data, created_at, updated_at) VALUES (?, ?, '{}', ?, ?)"
  ).run(id, name, now, now);
}

test("a fresh database has no Quota share tables and keeps provider quota tracking", () => {
  const db = core.getDbInstance();
  for (const table of QUOTA_SHARE_TABLES) assert.equal(hasTable(db, table), false, table);
  assert.equal(hasTable(db, "quota_snapshots"), true);
  assert.equal(hasTable(db, "quota_recovery_tickets"), true);
  const columns = (db.prepare("PRAGMA table_info(api_keys)").all() as { name: string }[]).map(
    (column) => column.name
  );
  assert.ok(columns.includes("allowed_quotas"), "the binding column stays for the key block");
});

test("an upgraded database loses the tables and qtSd/ combos, and keeps everything else", () => {
  const db = core.getDbInstance();
  // Rebuild what a database from before the removal holds, then run the migration again.
  for (const [file, table] of CREATING_MIGRATIONS) {
    if (!hasTable(db, table)) db.exec(migrationSql(file));
  }
  db.prepare("INSERT OR IGNORE INTO quota_groups (id, name) VALUES ('g1', 'Times')").run();
  db.prepare(
    "INSERT INTO quota_consumption (api_key_id, dimension_key, bucket_index, consumed, updated_at) VALUES ('k1', 'requests', 0, 1, ?)"
  ).run(Date.now());
  insertCombo(db, "c-qtsd", "qtSd/times/codex/gpt-5.5");
  insertCombo(db, "c-upper", "QTSD/my-own-combo");
  insertCombo(db, "c-plain", "my-combo");
  db.prepare(
    "INSERT INTO api_keys (id, name, key, machine_id, created_at, allowed_quotas) VALUES ('k1', 'K', 'enc', 'm', ?, '[\"pool-1\"]')"
  ).run(new Date().toISOString());
  db.prepare("DELETE FROM _omniroute_migrations WHERE version = ?").run(DROP_QUOTA_SHARE_VERSION);
  assert.equal(hasTable(db, "quota_pools"), true);

  runMigrations(db);

  const combos = (db.prepare("SELECT name FROM combos ORDER BY name").all() as { name: string }[])
    .map((row) => row.name)
    .filter((name) => ["qtSd/times/codex/gpt-5.5", "QTSD/my-own-combo", "my-combo"].includes(name));
  assert.deepEqual(combos, ["QTSD/my-own-combo", "my-combo"], "only the exact qtSd/ prefix goes");
  for (const table of QUOTA_SHARE_TABLES) assert.equal(hasTable(db, table), false, table);
  const key = db.prepare("SELECT allowed_quotas FROM api_keys WHERE id = 'k1'").get() as {
    allowed_quotas: string;
  };
  assert.equal(key.allowed_quotas, '["pool-1"]', "the binding stays so the key stays refused");
});
