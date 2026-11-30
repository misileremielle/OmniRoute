-- Migration: drop_evals
-- Version:   20261130124221 (UTC YYYYMMDDHHMMSS; creation order, not merge order)
--
-- The fork removed Evals: the suite runner, its Analytics tab and page, /api/evals and the
-- combo evalRouting option that ordered targets by stored eval scores. Nothing reads or
-- writes these tables any more, so drop them with their saved suites, cases and run
-- results. A combo that still carries evalRouting keeps working: the key is ignored at
-- runtime and stripped on the next save (DEAD_COMBO_CONFIG_KEYS).
--
-- Idempotent: every statement uses IF EXISTS.

DROP INDEX IF EXISTS idx_eval_runs_suite_created_at;
DROP INDEX IF EXISTS idx_eval_runs_group_id;
DROP INDEX IF EXISTS idx_eval_runs_created_at;
DROP INDEX IF EXISTS idx_eval_suites_updated_at;
DROP INDEX IF EXISTS idx_eval_cases_suite_order;

DROP TABLE IF EXISTS eval_runs;
DROP TABLE IF EXISTS eval_cases;
DROP TABLE IF EXISTS eval_suites;
