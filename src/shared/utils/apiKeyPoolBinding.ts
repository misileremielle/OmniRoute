/**
 * API keys bound to quota pools (`allowedQuotas`) after the fork removed Quota share.
 *
 * Such a key used to reach only its pools' accounts and the hidden `qtSd/` pool models.
 * The pools are gone, so the binding can no longer be honoured. Widening the key to the
 * accounts its other settings allow would hand it more than it had, so the key is refused
 * everywhere until an operator clears the binding in API Manager (decision 2026-11-30).
 */

export const POOL_BOUND_KEY_MESSAGE =
  "This API key is bound to quota pools, which were removed. Clear the pool binding in API Manager to use it.";

/** True when the key still carries a non-empty quota-pool binding. */
export function hasRemovedQuotaPoolBinding(
  apiKeyInfo: { allowedQuotas?: unknown } | null | undefined
): boolean {
  const value = apiKeyInfo?.allowedQuotas;
  return (
    Array.isArray(value) && value.some((entry) => typeof entry === "string" && entry.length > 0)
  );
}
