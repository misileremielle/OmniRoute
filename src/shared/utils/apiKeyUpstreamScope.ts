/**
 * Upstream scope of the caller's API key for side paths that call a provider on
 * the key's behalf outside the chat dispatcher (e.g. `/v1/messages/count_tokens`).
 *
 * Chat enforces the key's `allowedConnections` and model allow/deny lists before
 * any upstream call. A side path that selects credentials on its own must apply
 * the same scope, or a restricted key reaches connections and models it was
 * never granted. This resolver is authorization-only: it never consumes budget,
 * token-limit or rate-limit state.
 *
 * @module shared/utils/apiKeyUpstreamScope
 */

import { getApiKeyMetadata, isModelAllowedForKey } from "@/lib/db/apiKeys";
import { intersectAllowedConnectionIds } from "@/sse/handlers/chat/connectionConstraints.ts";
import { checkApiKeyAuthorization, resolvePolicyApiKey } from "./apiKeyPolicy";
import { hasRemovedQuotaPoolBinding } from "./apiKeyPoolBinding";
import { checkResolvedModelPermission } from "./resolvedModelAccess";

export type ApiKeyUpstreamScope =
  /** The key may not reach any upstream for this target. */
  | { permitted: false }
  /** `allowedConnections` null = any connection of the provider. */
  | { permitted: true; allowedConnections: string[] | null };

const DENIED: ApiKeyUpstreamScope = { permitted: false };
const UNSCOPED: ApiKeyUpstreamScope = { permitted: true, allowedConnections: null };

/**
 * Resolve which connections the caller's key may use for `requestedModel`
 * (resolved to `target`). No key, or a key unknown to the DB, keeps the
 * unscoped behavior — the auth layer owns that decision, exactly as in
 * `enforceApiKeyPolicy`. Policy lookups that fail are denied (fail closed).
 */
export async function resolveApiKeyUpstreamScope(
  request: Request,
  requestedModel: string,
  target: { provider: string; model: string }
): Promise<ApiKeyUpstreamScope> {
  const apiKey = await resolvePolicyApiKey(request);
  if (!apiKey) return UNSCOPED;

  let apiKeyInfo: Awaited<ReturnType<typeof getApiKeyMetadata>>;
  try {
    apiKeyInfo = await getApiKeyMetadata(apiKey);
  } catch {
    return DENIED;
  }
  if (!apiKeyInfo) return UNSCOPED;

  if (await checkApiKeyAuthorization(request, apiKey, apiKeyInfo, requestedModel)) return DENIED;

  const resolvedPermission = await checkResolvedModelPermission(
    {
      hasApiKeyMetadata: true,
      apiKey,
      requestedModel,
      resolvedModel: `${target.provider}/${target.model}`,
    },
    isModelAllowedForKey
  );
  if (resolvedPermission !== "allowed") return DENIED;

  // A key still bound to the removed quota pools never borrows an upstream
  // (checkApiKeyAuthorization already refuses it; kept as a second guard).
  if (hasRemovedQuotaPoolBinding(apiKeyInfo)) return DENIED;

  return {
    permitted: true,
    allowedConnections: intersectAllowedConnectionIds(apiKeyInfo.allowedConnections ?? null, null),
  };
}
