-- Migration: drop_audit_logs
-- Version:   20261206075220 (UTC YYYYMMDDHHMMSS; creation order, not merge order)
-- Created by `npm run db:new-migration`. Guide: docs/ops/DATABASE_GUIDE.md
--
-- Rules:
--   * Idempotent DDL: CREATE TABLE IF NOT EXISTS, CREATE INDEX IF NOT EXISTS,
--     DROP ... IF EXISTS, INSERT OR IGNORE. The runner wraps the file in a transaction.
--   * Do not depend on a migration with a NEWER timestamp: files apply in timestamp
--     order (old 001-241 first, then date-named ones, then ee- ones), so a
--     dependency on a newer file breaks fresh databases.
--   * Regenerate the name only while the migration is not merged. Once merged,
--     never rename or delete it (databases that applied it would run it again):
--     create a new migration instead.
--   * Before opening the PR run: npm run test:migrations:fresh
--     and npm run check:migration-numbering

-- The admin audit log (dashboard/audit, /api/compliance/audit-log and every writer) was
-- removed. Its table also held the banked-reset redemption history ("bankedReset.redeem"
-- rows), which the auto-apply caps and the Settings history panel still read: those rows
-- move to banked_reset_redemptions before audit_log is dropped.

CREATE TABLE IF NOT EXISTS banked_reset_redemptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  -- ISO-8601 UTC (`new Date().toISOString()`), compared as text by the cap reads.
  timestamp TEXT NOT NULL,
  connection_id TEXT NOT NULL,
  -- success | failed | unknown | dry-run
  status TEXT NOT NULL,
  provider TEXT,
  credit_type TEXT,
  mode TEXT,
  trigger_kind TEXT,
  reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_banked_reset_redemptions_timestamp
  ON banked_reset_redemptions(timestamp);

-- audit_log was never created by a migration: compliance code created it lazily on boot.
-- Create an empty one when it is absent so the copy below always compiles.
CREATE TABLE IF NOT EXISTS audit_log (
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

INSERT INTO banked_reset_redemptions (
  timestamp, connection_id, status, provider, credit_type, mode, trigger_kind, reason
)
SELECT
  timestamp,
  target,
  status,
  CASE WHEN json_valid(details) THEN json_extract(details, '$.provider') END,
  CASE WHEN json_valid(details) THEN json_extract(details, '$.creditType') END,
  CASE WHEN json_valid(details) THEN json_extract(details, '$.mode') END,
  CASE WHEN json_valid(details) THEN json_extract(details, '$.trigger') END,
  CASE WHEN json_valid(details) THEN json_extract(details, '$.reason') END
FROM audit_log
WHERE action = 'bankedReset.redeem' AND target IS NOT NULL AND status IS NOT NULL
ORDER BY timestamp ASC, id ASC;

-- Indexes idx_audit_* go with the table.
DROP TABLE IF EXISTS audit_log;

-- config_audit_log (migration 161) had no writer or reader left in the app.
DROP TABLE IF EXISTS config_audit_log;
-- The settings writer saves it as 'retention.configAudit'; 'configAudit' is the legacy flat key.
DELETE FROM key_value
WHERE namespace = 'databaseSettings' AND key IN ('configAudit', 'retention.configAudit');
