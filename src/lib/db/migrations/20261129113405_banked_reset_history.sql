-- The fork removed the admin audit log (audit_log) and the never-written config_audit_log.
-- The only audit rows still in use were the banked-reset redemptions: the auto-spend caps
-- count them and the settings page lists them. They move to their own table.

CREATE TABLE IF NOT EXISTS banked_reset_history (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  timestamp TEXT NOT NULL,
  connection_id TEXT NOT NULL,
  status TEXT NOT NULL,
  provider TEXT,
  credit_type TEXT,
  mode TEXT,
  reset_trigger TEXT,
  reason TEXT
);

CREATE INDEX IF NOT EXISTS idx_banked_reset_history_timestamp
  ON banked_reset_history(timestamp);

-- audit_log was created at runtime, never by a migration, so a clean install has none.
-- Create an empty one so the copy below works on every database.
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

INSERT INTO banked_reset_history (
  timestamp, connection_id, status, provider, credit_type, mode, reset_trigger, reason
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
ORDER BY timestamp, id;

DROP TABLE IF EXISTS audit_log;
DROP TABLE IF EXISTS config_audit_log;
DELETE FROM key_value WHERE namespace = 'databaseSettings' AND key = 'configAudit';
