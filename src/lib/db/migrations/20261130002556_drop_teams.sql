-- Migration: drop_teams
-- Version:   20261130002556 (UTC YYYYMMDDHHMMSS; creation order, not merge order)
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

-- The fork removed Teams (billing cost centers: the Costs -> Teams page,
-- /api/teams and the shared team budget check). Drop the tables migrations 215
-- and 216 created, children first: both reference teams(id) ON DELETE RESTRICT.
-- usage_history keeps its billing_team_id and team_rollup_processed_at columns
-- (dropping a column rewrites the whole table); nothing reads or writes them now,
-- so only their two indexes go.
DROP INDEX IF EXISTS idx_usage_history_billing_team_time;
DROP INDEX IF EXISTS idx_usage_history_team_rollup_pending;
DROP TABLE IF EXISTS daily_team_usage_summary;
DROP TABLE IF EXISTS api_key_billing_team_history;
DROP TABLE IF EXISTS teams;
