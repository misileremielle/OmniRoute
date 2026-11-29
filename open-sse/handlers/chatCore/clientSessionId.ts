/**
 * The client's own session id for a call-log row (call_logs.client_session_id).
 *
 * opencode sends `x-opencode-session`, Claude Code `x-claude-code-session-id` (or
 * `metadata.user_id.session_id` in the body), Codex `session_id` — the same ids those tools
 * report for their sessions, so an operator (or a terminal multiplexer that tracks agent
 * sessions) can join call-log rows to the session that sent them. `clientSessionIdFromRawRequest`
 * adapts `resolveClientSessionId` to the `clientRawRequest` snapshot that reaches attempt
 * logging, whose `headers` is a plain record (see src/sse/handlers/chat/clientRawRequest.ts)
 * rather than a `Headers` instance.
 *
 * Never throws: a malformed header record or body yields null, and logging carries on.
 */

type JsonRecord = Record<string, unknown>;

const MAX_STORED_ID_LENGTH = 128;

// Only identifiers known to stay the same for a whole client session.
const CLIENT_SESSION_HEADERS = ["x-claude-code-session-id", "x-opencode-session", "session_id"];

/** Claude Code's `metadata.user_id` is a JSON string carrying the session id. */
function claudeMetadataSessionId(body: unknown): string | null {
  const metadata = (body as JsonRecord | null | undefined)?.metadata as JsonRecord | undefined;
  const userId = metadata?.user_id;
  if (typeof userId !== "string" || userId.length > 4096) return null;
  try {
    const sessionId = (JSON.parse(userId) as JsonRecord | null)?.session_id;
    return typeof sessionId === "string" && sessionId.trim() ? sessionId.trim() : null;
  } catch {
    return null;
  }
}

/** The client's own session id from its request headers or body, if it sends one. */
export function resolveClientSessionId(
  headers: Headers | null | undefined,
  body: unknown
): string | null {
  for (const name of CLIENT_SESSION_HEADERS) {
    const value = headers?.get(name)?.trim();
    if (value) return value.slice(0, MAX_STORED_ID_LENGTH);
  }
  return claudeMetadataSessionId(body)?.slice(0, MAX_STORED_ID_LENGTH) ?? null;
}

type RawRequestLike = { endpoint?: string; headers?: unknown; body?: unknown } | null | undefined;

function toHeaders(record: unknown): Headers | null {
  if (!record || typeof record !== "object") return null;
  const headers = new Headers();
  for (const [name, value] of Object.entries(record as Record<string, unknown>)) {
    if (typeof value !== "string") continue;
    try {
      headers.set(name, value);
    } catch {
      // An invalid header name or value cannot be a session id; skip it.
    }
  }
  return headers;
}

export function clientSessionIdFromRawRequest(clientRawRequest: RawRequestLike): string | null {
  if (!clientRawRequest || typeof clientRawRequest !== "object") return null;
  try {
    return resolveClientSessionId(toHeaders(clientRawRequest.headers), clientRawRequest.body);
  } catch {
    return null;
  }
}
