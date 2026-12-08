import type { ProviderAccessMembership } from "@omniroute/open-sse/config/freeModelCatalog.counts.ts";
import { NOAUTH_PROVIDERS, OAUTH_PROVIDERS } from "@/shared/constants/providers.ts";

const ids = (collection: Record<string, { id?: string }>) =>
  new Set(
    Object.entries(collection).flatMap(([key, p]) => (p?.id && p.id !== key ? [key, p.id] : [key]))
  );

const NOAUTH = ids(NOAUTH_PROVIDERS);
const OAUTH = ids(OAUTH_PROVIDERS);

/** Which access collections the provider constants put a provider id in. */
export function membershipFromProviderConstants(providerId: string): ProviderAccessMembership {
  return {
    noAuth: NOAUTH.has(providerId),
    oauth: OAUTH.has(providerId),
    // The fork removed web-session (cookie) providers, so no id is in that collection.
    webCookie: false,
  };
}
