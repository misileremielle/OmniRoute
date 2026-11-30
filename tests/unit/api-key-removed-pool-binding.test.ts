/**
 * Quota share was removed. A key that still carries `allowedQuotas` (a binding to
 * the deleted quota pools) is refused on every request path until an operator
 * clears the binding in API Manager, which is the only allowed write.
 *
 *   B1 enforceApiKeyPolicy refuses a pool-bound key for any model (403 QUOTA_POOL_REMOVED).
 *   B2 checkApiKeyAuthorization (side paths) refuses it too.
 *   B3 a key without a binding keeps its normal access.
 *   B4 /v1/quota-recoveries/[id] refuses a pool-bound key before any ticket lookup.
 *   B5 PATCH /api/keys/[id] accepts only `allowedQuotas: []` and clears the binding.
 *   B6 validateApiKey (the lifecycle gate behind isValidApiKey: cloud, combos,
 *      explain/routing, me/*, quota-recoveries, catalog) refuses the key until cleared.
 *   B7 the CLIENT_API middleware answers 403 QUOTA_POOL_REMOVED in both REQUIRE_API_KEY
 *      modes; with REQUIRE_API_KEY=false it must not degrade the key to anonymous.
 *   B8 a pool-bound key that is also disabled keeps the ordinary invalid-key refusal.
 *   B9 a key without a binding keeps its ordinary model allowlist: an allowlisted model
 *      passes, any other gets the neutral 403 permission_denied (not a quota code).
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { makeManagementSessionRequest } from "../helpers/managementSession.ts";

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-removed-pool-binding-"));
process.env.DATA_DIR = TEST_DATA_DIR;
process.env.API_KEY_SECRET = process.env.API_KEY_SECRET || "removed-pool-binding-secret";

const coreDb = await import("../../src/lib/db/core.ts");
const apiKeysDb = await import("../../src/lib/db/apiKeys.ts");
const { updateSettings } = await import("../../src/lib/db/settings.ts");
const rateLimiter = await import("../../src/shared/utils/rateLimiter.ts");
const policy = await import("../../src/shared/utils/apiKeyPolicy.ts");
const schemas = await import("../../src/shared/validation/schemas.ts");
const keyRoute = await import("../../src/app/api/keys/[id]/route.ts");
const recoveryRoute = await import("../../src/app/api/v1/quota-recoveries/[id]/route.ts");
const { clientApiPolicy } = await import("../../src/server/authz/policies/clientApi.ts");

rateLimiter.setRateLimiterTestMode(true);

const MACHINE_ID = "abcdef1234567890";

function bearer(url: string, apiKey: string, method = "POST") {
  return new Request(url, { method, headers: { Authorization: `Bearer ${apiKey}` } });
}

async function poolBoundKey(name: string) {
  const created = await apiKeysDb.createApiKey(name, MACHINE_ID);
  await apiKeysDb.updateApiKeyPermissions(created.id, { allowedQuotas: ["removed-pool-id"] });
  apiKeysDb.resetApiKeyState();
  return created;
}

async function errorCode(response: Response) {
  const body = (await response.json()) as { error?: { code?: string; message?: string } };
  return body.error ?? {};
}

function policyContext(apiKey: string, normalizedPath: string) {
  return {
    request: new Request(`http://localhost${normalizedPath}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${apiKey}` },
    }),
    classification: {
      routeClass: "CLIENT_API" as const,
      reason: "client_api_v1" as const,
      normalizedPath,
    },
    requestId: "req_pool_binding",
  };
}

test.beforeEach(() => {
  delete process.env.INITIAL_PASSWORD;
  delete process.env.REQUIRE_API_KEY;
  apiKeysDb.resetApiKeyState();
  coreDb.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
});

test.after(() => {
  apiKeysDb.resetApiKeyState();
  coreDb.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

test("B1: enforceApiKeyPolicy refuses a key bound to the removed quota pools", async () => {
  const key = await poolBoundKey("pool-bound-b1");
  for (const model of ["openai/gpt-4o", "qtSd/times/codex/gpt-5.5", "auto"]) {
    const result = await policy.enforceApiKeyPolicy(
      bearer("http://localhost/api/v1/chat/completions", key.key),
      model
    );
    assert.ok(result.rejection, `${model} must be refused`);
    assert.equal(result.rejection.status, 403);
    const error = await errorCode(result.rejection);
    assert.equal(error.code, "QUOTA_POOL_REMOVED");
    assert.match(String(error.message), /API Manager/);
  }
});

test("B2: checkApiKeyAuthorization refuses the pool-bound key on side paths", async () => {
  const key = await poolBoundKey("pool-bound-b2");
  const info = await apiKeysDb.getApiKeyMetadata(key.key);
  assert.ok(info);
  const rejection = await policy.checkApiKeyAuthorization(
    bearer("http://localhost/api/v1/messages/count_tokens", key.key),
    key.key,
    info,
    "openai/gpt-4o"
  );
  assert.ok(rejection, "side paths must refuse the key too");
  assert.equal(rejection.status, 403);
  assert.equal((await errorCode(rejection)).code, "QUOTA_POOL_REMOVED");
});

test("B3: a key without a pool binding keeps its access", async () => {
  const key = await apiKeysDb.createApiKey("plain-b3", MACHINE_ID);
  const result = await policy.enforceApiKeyPolicy(
    bearer("http://localhost/api/v1/chat/completions", key.key),
    "openai/gpt-4o"
  );
  assert.equal(result.rejection, null);
});

test("B9: a key without a pool binding keeps its ordinary model allowlist", async () => {
  const created = await apiKeysDb.createApiKey("plain-b9", MACHINE_ID);
  await apiKeysDb.updateApiKeyPermissions(created.id, { allowedModels: ["openai/gpt-4.1"] });
  apiKeysDb.resetApiKeyState();

  const allowed = await policy.enforceApiKeyPolicy(
    bearer("http://localhost/api/v1/chat/completions", created.key),
    "openai/gpt-4.1"
  );
  assert.equal(allowed.rejection, null, "an allowlisted model passes");

  const blocked = await policy.enforceApiKeyPolicy(
    bearer("http://localhost/api/v1/chat/completions", created.key),
    "anthropic/claude-3-7-sonnet"
  );
  assert.ok(blocked.rejection, "a model outside the allowlist is refused");
  assert.equal(blocked.rejection.status, 403);
  const error = await errorCode(blocked.rejection);
  assert.match(String(error.message), /not allowed for this API key/);
  assert.equal(error.code, "permission_denied", "the neutral 403 code, not a quota code");
});

test("B4: quota-recoveries refuses the pool-bound key before any ticket lookup", async () => {
  const key = await poolBoundKey("pool-bound-b4");
  const context = { params: Promise.resolve({ id: "missing-ticket" }) };
  const url = "http://localhost/api/v1/quota-recoveries/missing-ticket";

  const get = await recoveryRoute.GET(bearer(url, key.key, "GET"), context);
  assert.equal(get.status, 403, "GET must refuse the key, not report the ticket missing");
  const del = await recoveryRoute.DELETE(bearer(url, key.key, "DELETE"), {
    params: Promise.resolve({ id: "missing-ticket" }),
  });
  assert.equal(del.status, 403, "DELETE must refuse the key too");

  const plain = await apiKeysDb.createApiKey("plain-b4", MACHINE_ID);
  const plainGet = await recoveryRoute.GET(bearer(url, plain.key, "GET"), {
    params: Promise.resolve({ id: "missing-ticket" }),
  });
  assert.equal(plainGet.status, 404, "an unbound key still reaches the ticket lookup");
});

test("B6: validateApiKey refuses a pool-bound key and accepts it once cleared", async () => {
  const plain = await apiKeysDb.createApiKey("plain-b6", MACHINE_ID);
  assert.equal(await apiKeysDb.validateApiKey(plain.key), true);

  const key = await poolBoundKey("pool-bound-b6");
  assert.equal(await apiKeysDb.validateApiKey(key.key), false, "pool-bound key must not validate");

  await apiKeysDb.updateApiKeyPermissions(key.id, { allowedQuotas: [] });
  assert.equal(
    await apiKeysDb.validateApiKey(key.key),
    true,
    "a cleared key must validate again (no stale cached refusal)"
  );
});

test("B7: the client API middleware refuses a pool-bound key in both modes", async () => {
  const key = await poolBoundKey("pool-bound-b7");
  for (const mode of ["true", "false"]) {
    process.env.REQUIRE_API_KEY = mode;
    for (const route of ["/api/v1/combos", "/api/v1/explain/routing", "/api/v1/me/status"]) {
      const outcome = await clientApiPolicy.evaluate(policyContext(key.key, route));
      assert.equal(outcome.allow, false, `${route} must refuse (REQUIRE_API_KEY=${mode})`);
      if (!outcome.allow) {
        assert.equal(outcome.status, 403);
        assert.equal(outcome.code, "QUOTA_POOL_REMOVED");
      }
    }
  }
});

test("B8: a disabled pool-bound key keeps the ordinary invalid-key refusal", async () => {
  const key = await poolBoundKey("pool-bound-b8");
  await apiKeysDb.updateApiKeyPermissions(key.id, { isActive: false });
  apiKeysDb.resetApiKeyState();
  assert.equal(await apiKeysDb.isRemovedQuotaPoolBoundKey(key.key), false);

  process.env.REQUIRE_API_KEY = "true";
  const outcome = await clientApiPolicy.evaluate(policyContext(key.key, "/api/v1/combos"));
  assert.equal(outcome.allow, false);
  if (!outcome.allow) assert.equal(outcome.status, 401, "clearing the binding would not help");

  const recovery = await recoveryRoute.GET(
    bearer("http://localhost/api/v1/quota-recoveries/x", key.key, "GET"),
    { params: Promise.resolve({ id: "x" }) }
  );
  assert.equal(recovery.status, 401);
});

test("B5: PATCH /api/keys/[id] only clears allowedQuotas, and clearing unblocks the key", async () => {
  assert.equal(
    schemas.updateKeyPermissionsSchema.safeParse({ allowedQuotas: ["pool-x"] }).success,
    false,
    "a new pool binding must be rejected"
  );

  process.env.INITIAL_PASSWORD = "bootstrap-password";
  await updateSettings({ requireLogin: true, password: "" });
  const key = await poolBoundKey("pool-bound-b5");

  const response = await keyRoute.PATCH(
    await makeManagementSessionRequest(`http://localhost/api/keys/${key.id}`, {
      method: "PATCH",
      body: { allowedQuotas: [] },
    }),
    { params: Promise.resolve({ id: key.id }) }
  );
  assert.equal(response.status, 200, "clearing the binding must be a valid update");

  apiKeysDb.resetApiKeyState();
  const info = await apiKeysDb.getApiKeyMetadata(key.key);
  assert.deepEqual(info?.allowedQuotas, []);
  const result = await policy.enforceApiKeyPolicy(
    bearer("http://localhost/api/v1/chat/completions", key.key),
    "openai/gpt-4o"
  );
  assert.equal(result.rejection, null, "the cleared key works again");
});
