import { getApiKeyMetadata, isRemovedQuotaPoolBoundKey } from "@/lib/db/apiKeys";
import {
  cancelQuotaRecoveryTicket,
  getQuotaRecoveryTicket,
  readQuotaRecoveryResult,
} from "@/lib/db/quotaRecoveryTickets";
import { extractApiKey, isValidApiKey } from "@/sse/services/auth";
import { CORS_HEADERS } from "@/shared/utils/cors";
import { POOL_BOUND_KEY_MESSAGE } from "@/shared/utils/apiKeyPoolBinding";

type RouteContext = { params: Promise<{ id: string }> };

type Principal = { apiKeyId: string } | { rejection: Response };

async function principal(request: Request): Promise<Principal> {
  const unauthorized = { rejection: json({ error: "Unauthorized" }, 401) };
  const apiKey = extractApiKey(request);
  if (!apiKey) return unauthorized;
  if (!(await isValidApiKey(apiKey))) {
    // A key bound to the removed quota pools gets the actionable refusal.
    if (await isRemovedQuotaPoolBoundKey(apiKey)) {
      return {
        rejection: json(
          { error: { message: POOL_BOUND_KEY_MESSAGE, code: "QUOTA_POOL_REMOVED" } },
          403
        ),
      };
    }
    return unauthorized;
  }
  const metadata = await getApiKeyMetadata(apiKey);
  if (!metadata?.id || metadata.isActive === false || metadata.isBanned === true) {
    return unauthorized;
  }
  if (metadata.expiresAt && Date.now() > Date.parse(metadata.expiresAt)) return unauthorized;
  return { apiKeyId: metadata.id };
}

function json(data: unknown, status: number): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

export async function OPTIONS(): Promise<Response> {
  return new Response(null, { headers: CORS_HEADERS });
}

export async function GET(request: Request, context: RouteContext): Promise<Response> {
  const caller = await principal(request);
  if ("rejection" in caller) return caller.rejection;
  const { apiKeyId } = caller;
  const { id } = await context.params;
  const ticket = getQuotaRecoveryTicket(id, apiKeyId);
  if (!ticket) return json({ error: "Recovery ticket not found" }, 404);
  if (ticket.state === "completed") {
    const result = readQuotaRecoveryResult(id, apiKeyId);
    if (result === null) return json({ error: "Recovered response unavailable" }, 500);
    return new Response(result, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/json",
        "X-OmniRoute-Recovery-State": "completed",
      },
    });
  }
  return json(
    { recovery: ticket },
    ticket.state === "pending" || ticket.state === "running" ? 202 : 200
  );
}

export async function DELETE(request: Request, context: RouteContext): Promise<Response> {
  const caller = await principal(request);
  if ("rejection" in caller) return caller.rejection;
  const { apiKeyId } = caller;
  const { id } = await context.params;
  if (!getQuotaRecoveryTicket(id, apiKeyId))
    return json({ error: "Recovery ticket not found" }, 404);
  if (!cancelQuotaRecoveryTicket(id, apiKeyId)) {
    return json({ error: "Only pending or confirmation-required tickets can be cancelled" }, 409);
  }
  return json({ recovery: { id, state: "cancelled" } }, 200);
}
