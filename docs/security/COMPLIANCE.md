---
title: "Compliance & Log Retention"
version: 3.8.40
lastUpdated: 2026-11-29
---

# Compliance & Log Retention

> **Source of truth:** `src/lib/compliance/`, `src/lib/logEnv.ts`
> **Last updated:** 2026-11-29

This fork removed the admin audit log (`audit_log`, the `/dashboard/audit` page and
`GET /api/compliance/audit-log`); see `docs/ops/FORK_IDENTITY.md`. What remains is log
retention and the per-key and per-request `noLog` opt-outs.

## Logs covered by retention

- `usage_history` — per-request usage roll-up
- `call_logs` — full per-request log (subject to row-cap, see below)
- `proxy_logs` — proxy traffic log (subject to row-cap)
- `request_detail_logs` — legacy detailed request log (still pruned if present)
- `mcp_tool_audit` — MCP tool calls
- `banked_reset_history` — banked-reset redemptions (see below)

## Retention & Cleanup

Two separate retention windows are honoured:

| Env var                     | Default  | Applies to                                                        |
| --------------------------- | -------- | ----------------------------------------------------------------- |
| `APP_LOG_RETENTION_DAYS`    | `7`      | `mcp_tool_audit`                                                  |
| `CALL_LOG_RETENTION_DAYS`   | `7`      | `usage_history`, `call_logs`, `proxy_logs`, `request_detail_logs` |
| `CALL_LOGS_TABLE_MAX_ROWS`  | `100000` | Row-cap trim for `call_logs`                                      |
| `PROXY_LOGS_TABLE_MAX_ROWS` | `100000` | Row-cap trim for `proxy_logs`                                     |

`cleanupExpiredLogs()` runs the retention pass. It is invoked on server startup
from `src/instrumentation-node.ts`. Proxy/call log trimming is batched
(`BATCH_SIZE = 5000`) to avoid long write locks.

`banked_reset_history` keeps 90 days (`BANKED_RESET_HISTORY_RETENTION_DAYS` in
`src/lib/db/bankedResetHistory.ts`), independent of the env vars above. The
auto-spend caps for banked resets count from its last 24 hours, and the settings page
lists its rows through `GET /api/settings/banked-reset-auto/history`.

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

Helpers (`src/lib/compliance/index.ts`):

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

## See Also

- [`docs/security/GUARDRAILS.md`](./GUARDRAILS.md) — credential masking, vision bridge
- [`docs/reference/ENVIRONMENT.md`](../reference/ENVIRONMENT.md) — full env var reference
- Source: `src/lib/compliance/`, `src/lib/logEnv.ts`
