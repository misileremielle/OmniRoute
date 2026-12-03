---
title: "Monitoring & Costs — Navigation Structure"
version: 3.8.40
lastUpdated: 2026-06-28
---

# Monitoring & Costs — Navigation Structure

> Implemented in Group B (plan 16). See `src/shared/constants/sidebarVisibility.ts`.

---

## High-Level Navigation

The dashboard sidebar (after Group B) has these top-level sections in order:

```
Home
Providers
Combos
API Keys
Settings
Analytics
Costs          ← NEW (Group B, plan 16)
Monitoring     ← REORGANIZED (Group B, plan 16)
...
```

---

## Costs section (new, level 1)

Path prefix: `/dashboard/costs/`

| Item          | URL                                  | Description                                      |
| ------------- | ------------------------------------ | ------------------------------------------------ |
| Overview      | `/dashboard/costs`                   | Aggregated cost dashboard (moved from Analytics) |
| Pricing       | `/dashboard/costs/pricing`           | Per-model pricing table                          |
| Budget        | `/dashboard/costs/budget`            | Budget thresholds + alerts                       |
| Quota Sharing | `/dashboard/costs/quota-share`       | Quota Share pools + usage                        |
| Plan Config   | `/dashboard/costs/quota-share/plans` | Per-provider plan overrides                      |

**Rationale**: Pricing, Budget, and Quota Sharing were previously under
`Monitoring > Costs Parameters`. Moving them to a dedicated top-level section
makes them discoverable without navigating through observability tooling.

---

## Monitoring section (reorganized)

The Monitoring section has **3 subgroups**:

```
Monitoring
├── Logs group
│   ├── Logs (all)
│   ├── Proxy Logs
│   └── Console Logs
├── Audit group
│   ├── Audit Log
│   ├── MCP Audit
│   └── A2A Audit
└── System group
    ├── Health
    └── Runtime
```

### What changed from the old structure

| Before                                                                           | After                                        |
| -------------------------------------------------------------------------------- | -------------------------------------------- |
| Costs Parameters group in Monitoring                                             | Moved to Costs section                       |
| Flat list: Logs, Activity (logs), Audit, Health, Runtime, Pricing, Budget, Quota | Structured 3-group + dedicated Costs section |

---

## Removed: Activity feed

The fork removed the Activity feed page (`/dashboard/activity`) and its
`/dashboard/logs/activity` redirect. Audit events remain in the Audit Log
(`/dashboard/audit`). The sidebar ids `activity` and `logs-activity` stay in
`HIDEABLE_SIDEBAR_ITEM_IDS` so saved sidebar settings that name them still validate.

### High-Level Actions allowlist

Defined in `src/lib/audit/highLevelActions.ts`. It marks the high-level audit
events (`GET /api/compliance/audit-log?level=high`). The allowlist includes:

- Provider add/remove/test events
- Combo create/update/delete
- API key lifecycle (create, revoke, rotate)
- Budget threshold reached
- Auth login/logout
- Cloud agent session creation
- Webhook create/delete
- Quota pool/plan changes (`quota.*` actions, Group B)
- Platform events (update, deploy)
- Skill install/remove

### Adding a new high-level action

Edit `src/lib/audit/highLevelActions.ts` and add the action string to
`HIGH_LEVEL_ACTIONS`. This requires a PR (the list is code, not DB-configurable).

---

## i18n

Namespaces added by Group B:

| Namespace key           | Covers                |
| ----------------------- | --------------------- |
| `sidebar.costsSection`  | Costs section label   |
| `sidebar.logsGroup`     | Logs subgroup label   |
| `sidebar.systemGroup`   | System subgroup label |
| `sidebar.costsOverview` | Costs overview item   |

Source-of-truth locales: `pt-BR` and `en`. All other 40 locales fall back to
English via the `next-intl` fallback mechanism (configured in `src/i18n/config.ts`).
