-- Migration: drop_domain_budgets
-- Version:   20261129213817 (UTC YYYYMMDDHHMMSS; creation order, not merge order)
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

-- The fork removed per-key dollar budgets (src/domain/costRules.ts budgets: the
-- Budgets page, /api/usage/budget, the key-template domain budget and the
-- budget_exceeded check). Spend history (domain_cost_history) stays: the per-key
-- cost view still reads it. Drop the budget config, its reset log and the
-- unpriced-period markers kept in key_value.
DROP TABLE IF EXISTS domain_budget_reset_logs;
DROP TABLE IF EXISTS domain_budgets;
DELETE FROM key_value WHERE namespace = 'budgetUnpricedUsage';
