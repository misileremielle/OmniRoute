/**
 * banked_reset_history — one row per banked-reset redemption decision (success, failure,
 * unknown outcome or dry-run). The auto-spend caps are counted from these rows, and the
 * settings page lists them. Rows older than BANKED_RESET_HISTORY_RETENTION_DAYS are removed
 * by the startup log cleanup (src/lib/compliance/index.ts).
 */

import { getDbInstance } from "./core";

export const BANKED_RESET_HISTORY_RETENTION_DAYS = 90;

export interface BankedResetHistoryInput {
  /** ISO-8601 UTC; defaults to now. The caps read compares it as text. */
  timestamp?: string;
  connectionId: string;
  status: string;
  provider: string | null;
  creditType: string | null;
  mode: string | null;
  trigger: string | null;
  reason: string | null;
}

export interface BankedResetHistoryRecord {
  id: number;
  timestamp: string;
  connectionId: string;
  status: string;
  provider: string | null;
  creditType: string | null;
  mode: string | null;
  trigger: string | null;
  reason: string | null;
}

type HistoryRow = {
  id: number;
  timestamp: string;
  connection_id: string;
  status: string;
  provider: string | null;
  credit_type: string | null;
  mode: string | null;
  reset_trigger: string | null;
  reason: string | null;
};

function toRecord(row: HistoryRow): BankedResetHistoryRecord {
  return {
    id: row.id,
    timestamp: row.timestamp,
    connectionId: row.connection_id,
    status: row.status,
    provider: row.provider,
    creditType: row.credit_type,
    mode: row.mode,
    trigger: row.reset_trigger,
    reason: row.reason,
  };
}

export function insertBankedResetHistory(entry: BankedResetHistoryInput): void {
  getDbInstance()
    .prepare(
      `INSERT INTO banked_reset_history (
        timestamp, connection_id, status, provider, credit_type, mode, reset_trigger, reason
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      entry.timestamp ?? new Date().toISOString(),
      entry.connectionId,
      entry.status,
      entry.provider,
      entry.creditType,
      entry.mode,
      entry.trigger,
      entry.reason
    );
}

/**
 * Every row written at or after `sinceIso`, newest first, with no row cap: the caps
 * undercount if a page cap drops rows. INDEXED BY pins the timestamp index so ANALYZE
 * statistics cannot turn this hot-path read into a table scan.
 */
export function listBankedResetHistorySince(sinceIso: string): BankedResetHistoryRecord[] {
  const rows = getDbInstance()
    .prepare(
      `SELECT * FROM banked_reset_history INDEXED BY idx_banked_reset_history_timestamp
       WHERE timestamp >= ?
       ORDER BY timestamp DESC, id DESC`
    )
    .all(sinceIso) as HistoryRow[];
  return rows.map(toRecord);
}

/** The newest `limit` rows, newest first. */
export function listRecentBankedResetHistory(limit: number): BankedResetHistoryRecord[] {
  const rows = getDbInstance()
    .prepare(`SELECT * FROM banked_reset_history ORDER BY timestamp DESC, id DESC LIMIT ?`)
    .all(Math.max(1, Math.floor(limit))) as HistoryRow[];
  return rows.map(toRecord);
}

/** Delete rows stamped before `cutoffIso`; returns how many were removed. */
export function deleteBankedResetHistoryBefore(cutoffIso: string): number {
  return getDbInstance()
    .prepare("DELETE FROM banked_reset_history WHERE timestamp < ?")
    .run(cutoffIso).changes;
}
