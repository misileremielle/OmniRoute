/**
 * Read a key's recorded spend the way the runtime does: persisted
 * domain_cost_history rows plus the not-yet-flushed spend buffer.
 */
import { getRecordedSpendSince } from "../../../src/domain/costRules.ts";
import { loadCostEntries } from "../../../src/lib/db/domainState.ts";
import { spendBatchWriter } from "../../../src/lib/spend/batchWriter.ts";

/** Total recorded spend (USD) for the key since `sinceMs` (default: all time). */
export function recordedSpend(apiKeyId: string, sinceMs = 0): number {
  return getRecordedSpendSince(apiKeyId, sinceMs);
}

/** Number of recorded spend entries for the key, persisted and buffered. */
export function recordedSpendEntryCount(apiKeyId: string, sinceMs = 0): number {
  const persisted = loadCostEntries(apiKeyId, sinceMs) as unknown[];
  return persisted.length + spendBatchWriter.getBufferedEntries(apiKeyId, sinceMs).length;
}
