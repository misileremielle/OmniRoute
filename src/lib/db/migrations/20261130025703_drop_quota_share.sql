-- Migration: drop_quota_share
-- Version:   20261130025703 (UTC YYYYMMDDHHMMSS; creation order, not merge order)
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

-- The fork removed Quota share (quota pools, groups, allocations, schedules, the
-- quota-share routing strategy and its qtSd/ virtual combos), together with
-- provider plan overrides and the quota consumption store.
--
-- 1. Delete the auto-minted qtSd/ combos. The prefix is reserved for them
--    (migration 107); substr() keeps the match case-sensitive, since LIKE is not.
-- 2. Drop the tables migrations 078, 079, 085, 087, 088, 106 and 189 created,
--    children first: quota_allocations references quota_pools(id).
--
-- api_keys.allowed_quotas stays: a non-empty value now marks a key that is
-- refused until an operator clears the binding in API Manager. quota_snapshots
-- and quota_recovery_tickets belong to provider quota tracking and stay.
DELETE FROM combos WHERE substr(name, 1, 5) = 'qtSd/';
DROP TABLE IF EXISTS quota_schedules;
DROP TABLE IF EXISTS quota_allocation_model_caps;
DROP TABLE IF EXISTS quota_pool_connections;
DROP TABLE IF EXISTS quota_allocations;
DROP TABLE IF EXISTS quota_pools;
DROP TABLE IF EXISTS quota_groups;
DROP TABLE IF EXISTS quota_consumption;
DROP TABLE IF EXISTS provider_plans;
