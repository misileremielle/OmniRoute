-- Migration: drop_agentic_conversation_tables
-- Version:   20261129092526 (UTC YYYYMMDDHHMMSS; creation order, not merge order)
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

-- The fork removed the Conversations page and the per-request conversation tracker
-- (open-sse/services/conversationTracker.ts) that filled these tables on every chat
-- request. Nothing reads or writes them any more, so drop them and free the space.
-- Indexes on these tables are dropped with them.
DROP TABLE IF EXISTS conversation_turn_nodes;
DROP TABLE IF EXISTS agentic_conversations;
