/**
 * Compliance Controls — T-43
 *
 * - APP_LOG_RETENTION_DAYS / CALL_LOG_RETENTION_DAYS: automatic log cleanup
 * - noLog opt-out per API key
 *
 * The fork removed the admin audit log (audit_log); see docs/ops/FORK_IDENTITY.md.
 *
 * @module lib/compliance
 */

import { getDbInstance } from "../db/core";
import {
  getAppLogRetentionDays,
  getCallLogRetentionDays,
  getAppLogRetentionDaysOverride,
  getCallLogRetentionDaysOverride,
  getCallLogsTableMaxRows,
  getProxyLogsTableMaxRows,
} from "../logEnv";
import { getUserDatabaseSettings } from "../db/databaseSettings";
import {
  BANKED_RESET_HISTORY_RETENTION_DAYS,
  deleteBankedResetHistoryBefore,
} from "../db/bankedResetHistory";

/** @returns {SqliteAdapter | null} */
function getDb() {
  try {
    return getDbInstance();
  } catch {
    return null;
  }
}

// ─── No-Log Opt-Out ────────────────
// Moved to ./noLog.ts to break the callLogs → compliance → callLogs ESM cycle
// that deadlocks the bundled MCP server under Node.js 24 (#2650). Re-exported
// here so downstream callers that import from "../compliance" keep working.
export { isNoLog, setNoLog } from "./noLog";

// ─── Log Retention / Cleanup ────────────────

/**
 * Get the configured retention periods.
 */
export function getRetentionDays() {
  return {
    app: getAppLogRetentionDays(),
    call: getCallLogRetentionDays(),
  };
}

/**
 * Clean up logs using split APP/CALL retention windows.
 * Should be called periodically (e.g. daily cron or on startup).
 *
 * @returns {{
 *   deletedUsage: number,
 *   deletedCallLogs: number,
 *   deletedProxyLogs: number,
 *   deletedRequestDetailLogs: number,
 *   deletedBankedResetHistory: number,
 *   deletedMcpAuditLogs: number,
 *   trimmedCallLogs: number,
 *   trimmedProxyLogs: number,
 *   appRetentionDays: number,
 *   callRetentionDays: number,
 *   callLogsMaxRows: number,
 *   proxyLogsMaxRows: number
 * }}
 */
export async function cleanupExpiredLogs() {
  const db = getDb();
  const appRetentionDays = getAppLogRetentionDays();
  const callRetentionDays = getCallLogRetentionDays();
  const callLogsMaxRows = getCallLogsTableMaxRows();
  const proxyLogsMaxRows = getProxyLogsTableMaxRows();

  if (!db) {
    return {
      deletedUsage: 0,
      deletedCallLogs: 0,
      deletedProxyLogs: 0,
      deletedRequestDetailLogs: 0,
      deletedBankedResetHistory: 0,
      deletedMcpAuditLogs: 0,
      trimmedCallLogs: 0,
      trimmedProxyLogs: 0,
      appRetentionDays,
      callRetentionDays,
      callLogsMaxRows,
      proxyLogsMaxRows,
    };
  }

  // #4354: retention precedence is explicit env override > dashboard DB setting > 7-day
  // default. Previously this path always used the env default (7d), silently overriding a
  // configured dashboard "Data Retention" (e.g. 90d) on every startup and trimming
  // usage_history before the dashboard-based runAutoCleanup() could run. We now honor the
  // dashboard retention per table when the operator did not set the env var, while still
  // letting an explicit env var win (and falling back to env for non-DB deployments).
  // NOTE (#16302): this startup pass reads the MERGED settings (DEFAULT_DATABASE_SETTINGS
  // fills in unsaved keys), whereas the periodic request-log rotation resolves through
  // resolveCallLogRetentionDays() (src/lib/usage/callLogRetention.ts), which honors only
  // the dashboard keys the operator actually persisted and otherwise falls back to the env
  // variable / 7 days. Both share the env-override-first precedence; they differ only when
  // nothing was saved in the dashboard. Keep this in mind before tightening either side.
  const callOverride = getCallLogRetentionDaysOverride();
  const appOverride = getAppLogRetentionDaysOverride();
  let dbRetention: { usageHistory: number; callLogs: number; mcpAudit: number } | null = null;
  try {
    const r = getUserDatabaseSettings().retention;
    dbRetention = { usageHistory: r.usageHistory, callLogs: r.callLogs, mcpAudit: r.mcpAudit };
  } catch {
    /* settings table unavailable (e.g. very early startup) — keep env fallback */
  }
  const usageHistoryRetentionDays = callOverride ?? dbRetention?.usageHistory ?? callRetentionDays;
  const callLogRetentionDays = callOverride ?? dbRetention?.callLogs ?? callRetentionDays;
  const mcpAuditRetentionDays = appOverride ?? dbRetention?.mcpAudit ?? appRetentionDays;

  const day = 24 * 60 * 60 * 1000;
  const usageCutoff = new Date(Date.now() - usageHistoryRetentionDays * day).toISOString();
  const callCutoff = new Date(Date.now() - callLogRetentionDays * day).toISOString();
  const mcpCutoff = new Date(Date.now() - mcpAuditRetentionDays * day).toISOString();
  const bankedResetCutoff = new Date(
    Date.now() - BANKED_RESET_HISTORY_RETENTION_DAYS * day
  ).toISOString();

  let deletedUsage = 0;
  let deletedCallLogs = 0;
  let deletedProxyLogs = 0;
  let deletedRequestDetailLogs = 0;
  let deletedBankedResetHistory = 0;
  let deletedMcpAuditLogs = 0;
  let trimmedCallLogs = 0;
  let trimmedProxyLogs = 0;

  try {
    const { tableExists, deleteWholeDaysBefore } = await import("../db/cleanup/usagePurge");
    if (tableExists("usage_history")) {
      // This pass runs at boot, before the periodic retention job, and the rows it
      // removes are the only source daily_usage_summary and daily_team_usage_summary
      // are built from. Roll them up first, or that usage leaves the summaries with
      // the rows. A rollup that fails or reports errors leaves the rows alone instead
      // of dropping them uncounted; the next pass collects them once it can roll up.
      // Rollup and delete share cleanupUsageHistory()'s whole-day boundary: a rollup
      // replaces a day's totals, so deleting part of a day would let the next rollup
      // rebuild that day from the remaining rows only.
      const usageCutoffDate = usageCutoff.split("T")[0];
      let rolledUp = false;
      try {
        const { rollupUsageHistoryBeforeDate } = await import("../usage/aggregateHistory");
        const rollup = await rollupUsageHistoryBeforeDate(usageCutoffDate);
        rolledUp = rollup.errors === 0;
        if (!rolledUp) {
          console.error("[compliance] usage rollup reported errors; usage_history rows are kept");
        }
      } catch (error) {
        console.error("[compliance] usage rollup failed; usage_history rows are kept", error);
      }
      if (rolledUp) {
        try {
          deletedUsage = await deleteWholeDaysBefore("usage_history", "timestamp", usageCutoffDate);
        } catch (error) {
          console.error("[compliance] could not delete old usage_history rows", error);
        }
      }
    }
  } catch (error) {
    console.error("[compliance] could not reach usage_history", error);
  }

  try {
    const { deleteCallLogsBefore } = await import("../usage/callLogs");
    const r2 = deleteCallLogsBefore(callCutoff);
    deletedCallLogs = r2.deletedRows;
  } catch {
    /* table may not exist */
  }

  try {
    const r3 = db.prepare("DELETE FROM proxy_logs WHERE timestamp < ?").run(callCutoff);
    deletedProxyLogs = r3.changes;
  } catch {
    /* table may not exist */
  }

  try {
    const r4 = db.prepare("DELETE FROM request_detail_logs WHERE timestamp < ?").run(callCutoff);
    deletedRequestDetailLogs = r4.changes;
  } catch {
    /* legacy table may not exist */
  }

  try {
    deletedBankedResetHistory = deleteBankedResetHistoryBefore(bankedResetCutoff);
  } catch {
    /* table may not exist */
  }

  try {
    const r6 = db.prepare("DELETE FROM mcp_tool_audit WHERE created_at < ?").run(mcpCutoff);
    deletedMcpAuditLogs = r6.changes;
  } catch {
    /* table may not exist */
  }

  // Enforce row count limits to prevent unbounded DB growth (batched to avoid long locks)
  const BATCH_SIZE = 5000;
  if (callLogsMaxRows > 0) {
    try {
      const { trimCallLogsToMaxRows } = await import("../usage/callLogs");
      const trimmed = trimCallLogsToMaxRows(callLogsMaxRows);
      trimmedCallLogs = trimmed.deletedRows;
    } catch {
      /* best effort */
    }
  }

  if (proxyLogsMaxRows > 0) {
    try {
      let currentProxyCount = db.prepare("SELECT COUNT(*) as cnt FROM proxy_logs").get() as {
        cnt: number;
      };
      while (currentProxyCount.cnt > proxyLogsMaxRows) {
        const toDelete = Math.min(currentProxyCount.cnt - proxyLogsMaxRows, BATCH_SIZE);
        const trimmed = db
          .prepare(
            `DELETE FROM proxy_logs WHERE id IN (
              SELECT id FROM proxy_logs ORDER BY timestamp ASC LIMIT ?
            )`
          )
          .run(toDelete);
        trimmedProxyLogs += trimmed.changes;
        currentProxyCount.cnt -= trimmed.changes;
        if (trimmed.changes === 0) break;
      }
    } catch {
      /* best effort */
    }
  }

  return {
    deletedUsage,
    deletedCallLogs,
    deletedProxyLogs,
    deletedRequestDetailLogs,
    deletedBankedResetHistory,
    deletedMcpAuditLogs,
    trimmedCallLogs,
    trimmedProxyLogs,
    appRetentionDays,
    callRetentionDays,
    callLogsMaxRows,
    proxyLogsMaxRows,
  };
}
