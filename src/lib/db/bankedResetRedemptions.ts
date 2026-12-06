/**
 * banked_reset_redemptions — the redemption history behind "auto-apply banked resets".
 *
 * One row per real redemption (success, failed, unknown) or dry-run decision. The
 * per-account / per-day caps and the minimum spacing are counted from these rows, so the
 * limits survive restarts. Created by migration 20261206075220_drop_audit_logs, which also
 * copied the rows the removed audit_log held.
 */

import { getDbInstance } from "./core";

export interface BankedResetRedemptionInput {
  connectionId: string;
  status: string;
  provider?: string | null;
  creditType?: string | null;
  mode?: string | null;
  trigger?: string | null;
  reason?: string | null;
  /** ISO-8601 UTC; defaults to now. */
  timestamp?: string;
}

export interface BankedResetRedemptionRow {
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

type RawRow = {
  id: number;
  timestamp: string;
  connection_id: string;
  status: string;
  provider: string | null;
  credit_type: string | null;
  mode: string | null;
  trigger_kind: string | null;
  reason: string | null;
};

function toRow(raw: RawRow): BankedResetRedemptionRow {
  return {
    id: raw.id,
    timestamp: raw.timestamp,
    connectionId: raw.connection_id,
    status: raw.status,
    provider: raw.provider,
    creditType: raw.credit_type,
    mode: raw.mode,
    trigger: raw.trigger_kind,
    reason: raw.reason,
  };
}

export function insertBankedResetRedemption(entry: BankedResetRedemptionInput): void {
  getDbInstance()
    .prepare(
      `INSERT INTO banked_reset_redemptions (
        timestamp, connection_id, status, provider, credit_type, mode, trigger_kind, reason
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      entry.timestamp ?? new Date().toISOString(),
      entry.connectionId,
      entry.status,
      entry.provider ?? null,
      entry.creditType ?? null,
      entry.mode ?? null,
      entry.trigger ?? null,
      entry.reason ?? null
    );
}

/**
 * Every row written at or after `sinceIso` (ISO-8601 UTC, compared as text), newest first,
 * no row cap. Runs on every Claude usage wall: an index seek on the timestamp.
 */
export function listBankedResetRedemptionsSince(sinceIso: string): BankedResetRedemptionRow[] {
  const rows = getDbInstance()
    .prepare(
      `SELECT * FROM banked_reset_redemptions
       WHERE timestamp >= ?
       ORDER BY timestamp DESC, id DESC`
    )
    .all(sinceIso) as RawRow[];
  return rows.map(toRow);
}

/**
 * Delete rows older than `cutoffIso` (ISO-8601 UTC, compared as text). Run by the startup
 * retention pass with the app-log cutoff, the window the removed audit_log rows had; that
 * window is at least one day, so the 24 h caps never lose a row they count.
 */
export function deleteBankedResetRedemptionsBefore(cutoffIso: string): number {
  return getDbInstance()
    .prepare(`DELETE FROM banked_reset_redemptions WHERE timestamp < ?`)
    .run(cutoffIso).changes;
}

/** The newest `limit` rows (1-500), newest first. */
export function listRecentBankedResetRedemptions(limit: number): BankedResetRedemptionRow[] {
  const bounded = Number.isFinite(limit) ? Math.max(1, Math.min(500, Math.trunc(limit))) : 50;
  const rows = getDbInstance()
    .prepare(`SELECT * FROM banked_reset_redemptions ORDER BY timestamp DESC, id DESC LIMIT ?`)
    .all(bounded) as RawRow[];
  return rows.map(toRow);
}
