---
title: "Compliance & Audit"
version: 3.8.40
lastUpdated: 2026-06-28
---

# Compliance & Audit

> **Source of truth:** `src/lib/compliance/`, `src/lib/logEnv.ts`

This page covers log retention, how API keys and single requests opt out of
payload logging, and where the remaining audit data lives.

The fork removed the admin audit log (the `audit_log` table, the
`/dashboard/audit` page, `/api/compliance/audit-log` and every writer). Login,
provider, settings and key-scope changes are no longer recorded to a table.
Banked-reset redemptions, which used to be stored there, have their own table,
`banked_reset_redemptions` (`src/lib/db/bankedResetRedemptions.ts`). The
migration that dropped `audit_log` also dropped the config-change table
`config_audit_log`.

## What Gets Logged

### MCP tool audit table (`mcp_tool_audit`)

The `mcp_tool_audit` table still exists (migration 002), but no code writes to
it, so it holds no new MCP tool-call records. Only the retention pass below
touches it, pruning any old rows.

### Banked-reset redemptions (`banked_reset_redemptions`)

Every auto-apply or Claude session-reset-gate attempt (success, failed or
unknown outcome) and every dry-run action is one row here. Manual redemptions
through `POST /api/usage/codex-reset-credit`, skipped decisions and
credit-listing failures are not recorded.

The caps count `success` and `unknown` rows from the last 24 hours, plus
`dry-run` rows while the mode is dry-run. `failed` rows are kept for the
history panel but do not count.

### Request / usage logs

These are operational telemetry and share the same retention pipeline:

- `usage_history` — per-request usage roll-up
- `call_logs` — full per-request log (subject to row-cap, see below)
- `proxy_logs` — proxy traffic log (subject to row-cap)
- `request_detail_logs` — legacy detailed request log (still pruned if present)

## Retention & Cleanup

Two separate retention windows are honoured:

| Env var                     | Default  | Applies to                                                        |
| --------------------------- | -------- | ----------------------------------------------------------------- |
| `APP_LOG_RETENTION_DAYS`    | `7`      | `mcp_tool_audit`, `banked_reset_redemptions`                      |
| `CALL_LOG_RETENTION_DAYS`   | `7`      | `usage_history`, `call_logs`, `proxy_logs`, `request_detail_logs` |
| `CALL_LOGS_TABLE_MAX_ROWS`  | `100000` | Row-cap trim for `call_logs`                                      |
| `PROXY_LOGS_TABLE_MAX_ROWS` | `100000` | Row-cap trim for `proxy_logs`                                     |

`cleanupExpiredLogs()` (`src/lib/compliance/index.ts`) runs the retention pass.
It is invoked on server startup from `src/instrumentation-node.ts` and returns
the per-table delete counts. Proxy/call log trimming is batched
(`BATCH_SIZE = 5000`) to avoid long write locks.

Manual request-history cleanup is separate from retention. The Request Logs
page calls `POST /api/settings/purge-request-history`, which deletes `call_logs`,
legacy `request_detail_logs`, and local request artifacts under
`${DATA_DIR}/call_logs/`.

Defaults are defined in `src/lib/logEnv.ts`
(`DEFAULT_APP_LOG_RETENTION_DAYS = 7`, `DEFAULT_CALL_LOG_RETENTION_DAYS = 7`).

## `noLog` Opt-Out (per API key)

API keys can be flagged so their downstream call traffic is not logged. The
flag lives on the `api_keys` table (`no_log INTEGER DEFAULT 0`) and is mirrored
into an in-memory set for hot-path lookups.

```bash
# Create a no-log key (management auth required)
curl -X POST http://localhost:20128/api/keys \
  -H "Cookie: auth_token=..." \
  -H "Content-Type: application/json" \
  -d '{"name": "Privacy key", "noLog": true}'
```

Helpers (`src/lib/compliance/noLog.ts`, re-exported from
`src/lib/compliance/index.ts`):

- `setNoLog(apiKeyId, true|false)` — toggle the in-memory entry
- `isNoLog(apiKeyId)` — checked on the request path; falls back to a 30 s
  cached read from `api_keys.no_log`
- `NO_LOG_API_KEY_IDS` (env, comma-separated) — preloaded into the in-memory
  set on boot; useful when you cannot toggle the column directly

### Per-request opt-out (`x-omniroute-no-log`)

A client can opt a single inference request out of payload persistence
without creating a dedicated key. Send `x-omniroute-no-log: true` on the request
(`1` and `yes` are also accepted, case-insensitive). It applies to every
chat-family route that runs through the chat handler: Chat Completions,
Responses, Messages, Completions and the Gemini-compatible path. The call-log
row is still written with its timestamp, model, provider, status, duration and
token counts, but `request_body`, `response_body`, request summaries and
pipeline artifacts are omitted.

The header is ORed with the key flag: a no-log key stays no-log regardless of
the header, and the header cannot re-enable logging for a no-log key. The header
is stripped before the request is forwarded upstream.

This header does **not** disable Memory extraction or the semantic cache. Send
`x-omniroute-no-memory: true` and `x-omniroute-no-cache: true` alongside it when
the request must not persist content in those subsystems either.

## Best Practices

- Flag API keys handling PII (legal, medical, etc.) with `noLog: true`.
- Tune `APP_LOG_RETENTION_DAYS` / `CALL_LOG_RETENTION_DAYS` to meet your
  retention policy. The 7-day defaults are conservative.
- For brute-force detection, watch the login lockout responses (HTTP 429 from
  `/api/auth/login`) in your reverse-proxy or application logs.

## See Also

- [`docs/security/GUARDRAILS.md`](./GUARDRAILS.md) — credential masking, vision bridge
- [`docs/reference/ENVIRONMENT.md`](../reference/ENVIRONMENT.md) — full env var reference
- Source: `src/lib/compliance/`, `src/lib/logEnv.ts`
