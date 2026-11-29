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

The Monitoring section has **2 subgroups**. The fork removed the Activity feed
(`/dashboard/activity`), the Conversations page and the Audit group (`/dashboard/audit`).

```
Monitoring
├── Logs group
│   ├── Logs (all)
│   ├── Proxy Logs
│   └── Console Logs
└── System group
    ├── Health
    └── Runtime
```

### What changed from the old structure

| Before                                                          | After                                        |
| --------------------------------------------------------------- | -------------------------------------------- |
| Costs Parameters group in Monitoring                            | Moved to Costs section                       |
| Flat list: Logs, Audit, Health, Runtime, Pricing, Budget, Quota | Structured 2-group + dedicated Costs section |

Stored sidebar presets that still name a removed item (`activity`, `logs-activity`,
`conversations`, `audit`) keep working: `normalizeHiddenSidebarItems()` in
`src/shared/constants/sidebarVisibility.ts` drops ids missing from `HIDEABLE_SIDEBAR_ITEM_IDS`,
and `normalizeHiddenSidebarGroupLabels()` drops the removed `audit` group id.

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
