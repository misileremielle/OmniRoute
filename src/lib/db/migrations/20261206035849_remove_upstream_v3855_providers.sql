-- 20261206035849_remove_upstream_v3855_providers.sql
-- Providers upstream added in release/v3.8.55 after the fork's 2026-11-22 sync. The fork's
-- operator chose not to take any of them (MIS-52/MIS-58), so they never shipped here. This file
-- lists their ids and aliases so the migration runner's provider-removal step
-- (src/lib/db/providerRemovalMigration.ts) deletes any connection a database picked up from an
-- upstream build, strips those connection ids from API-key allowlists, and disables any API key
-- whose allowlist becomes empty. Historical usage and call-log rows are kept.
INSERT INTO _provider_removal_ids (id) VALUES
  ('atlascloud'),
  ('ac'),
  ('cloudgpu'),
  ('cgpu'),
  ('ttoken'),
  ('llmtr'),
  ('lt'),
  ('jembatanai'),
  ('jai'),
  ('cheapllm-shop'),
  ('gizmo'),
  ('kiosapi'),
  ('plugsky'),
  ('septor'),
  ('meldport'),
  ('lucidity'),
  ('cherryin'),
  ('shengsuanyun'),
  ('neosantara'),
  ('dothoosh'),
  ('dh'),
  ('amazon-nova'),
  ('subq');
