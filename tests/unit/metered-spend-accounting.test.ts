/**
 * Metered spend accounting: what is written to a key's spend history
 * (domain_cost_history + the spend buffer) and how a local key-policy 429 is
 * classified by the combo loop.
 *
 * Image, speech, video/music and rerank routes price each successful call
 * (`calculateModalCost`) and record its metered share, like chat does.
 * Flat-rate subscription providers never count as metered spend, and an
 * unclassified provider stays metered so it cannot become an accounting gap.
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-metered-spend-"));
process.env.DATA_DIR = TEST_DATA_DIR;
process.env.API_KEY_SECRET = process.env.API_KEY_SECRET || "metered-spend-test-secret";

const core = await import("../../src/lib/db/core.ts");
const providersDb = await import("../../src/lib/db/providers.ts");
const apiKeysDb = await import("../../src/lib/db/apiKeys.ts");
const { saveSyncedPricing } = await import("../../src/lib/pricingSync.ts");
const { waitForCallLogSaves } = await import("../../src/lib/usage/callLogs.ts");
const costRules = await import("../../src/domain/costRules.ts");
const policy = await import("../../src/lib/usage/meteredBudgetPolicy.ts");
const comboPredicates = await import("../../open-sse/services/combo/comboPredicates.ts");
const { recordStreamingCost } = await import("../../open-sse/handlers/chatCore/streamingCost.ts");
const rerankRoute = await import("../../src/app/api/v1/rerank/route.ts");

const METERED = "openai";
const FLAT_RATE = "opencode-go";
const originalFetch = globalThis.fetch;

async function resetStorage() {
  await waitForCallLogSaves(10_000);
  globalThis.fetch = originalFetch;
  costRules.resetCostData();
  apiKeysDb.resetApiKeyState();
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  fs.mkdirSync(TEST_DATA_DIR, { recursive: true });
}

test.beforeEach(async () => {
  await resetStorage();
});

test.after(async () => {
  await waitForCallLogSaves(10_000);
  globalThis.fetch = originalFetch;
  costRules.resetCostData();
  apiKeysDb.resetApiKeyState();
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

function spent(apiKeyId: string): number {
  return costRules.getRecordedSpendSince(apiKeyId, 0);
}

async function waitFor(pred: () => boolean, timeoutMs = 2000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline && !pred()) {
    await new Promise((r) => setTimeout(r, 10));
  }
}

test("rerank: a priced call is recorded in the key's spend history", async () => {
  saveSyncedPricing({ cohere: { "rerank-v3.5": { input: 0, output: 0, search_unit_cost: 0.5 } } });
  await providersDb.createProviderConnection({
    provider: "cohere",
    authType: "apikey",
    name: "cohere-spend",
    apiKey: "cohere-upstream-key",
    isActive: true,
    testStatus: "active",
    providerSpecificData: {},
  });
  const key = await apiKeysDb.createApiKey("Media key", "machine-metered-spend");
  apiKeysDb.clearApiKeyCaches();
  globalThis.fetch = (async (url: unknown) => {
    assert.equal(String(url), "https://api.cohere.com/v2/rerank");
    return new Response(
      JSON.stringify({
        id: "rerank-spend",
        results: [{ index: 0, relevance_score: 0.9 }],
        meta: { billed_units: { search_units: 3 } },
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  }) as typeof fetch;

  const response = await rerankRoute.POST(
    new Request("http://localhost/api/v1/rerank", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key.key}` },
      body: JSON.stringify({ model: "cohere/rerank-v3.5", query: "q", documents: ["a", "b"] }),
    })
  );
  assert.equal(response.status, 200, await response.clone().text());
  assert.ok(Math.abs(spent(key.id) - 1.5) < 1e-9, `expected $1.5 recorded, got ${spent(key.id)}`);
});

test("recordModalCallCost: flat-rate providers, zero costs and keyless calls record nothing", () => {
  const KEY = "key-modal";
  costRules.recordModalCallCost(KEY, { provider: FLAT_RATE, model: "m", costUsd: 3 });
  costRules.recordModalCallCost(KEY, { provider: METERED, model: "m", costUsd: 0 });
  costRules.recordModalCallCost(null, { provider: METERED, model: "m", costUsd: 3 });
  assert.equal(spent(KEY), 0);
  costRules.recordModalCallCost(KEY, { provider: METERED, model: "m", costUsd: 0.75 });
  assert.ok(Math.abs(spent(KEY) - 0.75) < 1e-9);
});

test("meteredBudgetCost: flat-rate usage is not metered spend; a bad price never credits", () => {
  assert.equal(policy.meteredBudgetCost(FLAT_RATE, 4.2), 0);
  assert.equal(policy.meteredBudgetCost(METERED, 4.2), 4.2);
  assert.equal(policy.consumesMeteredBudget(FLAT_RATE), false);
  assert.equal(policy.consumesMeteredBudget(METERED), true);
  assert.equal(policy.meteredBudgetCost(METERED, -1), 0);
  assert.equal(policy.meteredBudgetCost(METERED, Number.NaN), 0);
});

test("consumesMeteredBudget: an unknown provider stays metered", () => {
  for (const unknown of ["", null, undefined, "not-a-real-provider", "OPENCODE-GO-ISH"]) {
    assert.equal(
      policy.consumesMeteredBudget(unknown as string),
      true,
      `provider ${JSON.stringify(unknown)} must stay metered`
    );
  }
  // Case and surrounding space are the classification's own normalisation.
  assert.equal(policy.consumesMeteredBudget(" OpenCode-Go "), false);
});

test("recordChatCallCost: a priced $0 records nothing and keeps no fabricated spend", () => {
  const KEY = "key-chat";
  const ctx = costRules.buildCostCtx(METERED, "gpt-free", { prompt_tokens: 10 }, "standard", null);
  costRules.recordChatCallCost({ id: KEY }, 0, ctx, true);
  assert.equal(spent(KEY), 0);
  costRules.recordChatCallCost({ id: KEY }, 0.5, ctx, true);
  assert.ok(Math.abs(spent(KEY) - 0.5) < 1e-9);
});

test("isUnpricedMeteredCost: only a metered provider with no price behind the estimate", () => {
  assert.equal(policy.isUnpricedMeteredCost(METERED, { costUsd: 0, priced: false }), true);
  // A failed pricing lookup is not a price either.
  assert.equal(
    policy.isUnpricedMeteredCost(METERED, { costUsd: 0, priced: false, failed: true }),
    true
  );
  assert.equal(policy.isUnpricedMeteredCost(METERED, { costUsd: 0, priced: true }), false);
  assert.equal(policy.isUnpricedMeteredCost(FLAT_RATE, { costUsd: 0, priced: false }), false);
  assert.equal(
    policy.isUnpricedMeteredCost("not-a-real-provider", { costUsd: 0, priced: false }),
    true
  );
  // No usage reported means nothing was priced at all.
  assert.equal(policy.isUnpricedMeteredCost(METERED, null), false);
});

test("recordStreamingCost reports an unpriced result and still records priced costs", async () => {
  const recorded: number[] = [];
  const unpriced: unknown[] = [];
  const common = {
    apiKeyId: "key-stream",
    provider: METERED,
    model: "gpt-unpriced",
    streamUsage: { prompt_tokens: 10, completion_tokens: 5 },
    recordCost: (_apiKeyId: string, cost: number) => {
      recorded.push(cost);
    },
    recordUnpricedCost: (_apiKeyId: string, result: unknown) => {
      unpriced.push(result);
    },
  };

  recordStreamingCost({ ...common, calculateCost: async () => ({ costUsd: 0, priced: false }) });
  await waitFor(() => unpriced.length > 0);
  assert.equal(unpriced.length, 1);
  assert.equal(recorded.length, 0);

  recordStreamingCost({ ...common, calculateCost: async () => ({ costUsd: 0.25, priced: true }) });
  await waitFor(() => recorded.length > 0);
  assert.deepEqual(recorded, [0.25]);
  assert.equal(unpriced.length, 1);
});

test("a TOKEN_LIMIT_EXCEEDED 429 is a local key-policy breach, never an upstream rate limit", () => {
  const tokenBody = { error: { code: "TOKEN_LIMIT_EXCEEDED", message: "Token limit exceeded" } };
  const upstreamBody = { error: { code: "rate_limit_exceeded", message: "slow down" } };
  assert.equal(comboPredicates.isLocalKeyPolicyBreachErrorBody(tokenBody), true);
  assert.equal(comboPredicates.isLocalKeyPolicyBreachErrorBody(upstreamBody), false);
  assert.equal(comboPredicates.isTokenLimitBreachErrorBody(tokenBody), true);
});

// A local refusal carries HTTP 429 like an upstream rate limit does. If the
// combo loop classified it as one, it would add the provider to
// transientRateLimitedProviders for a provider nothing upstream refused.
test("a local key-policy 429 must not put the provider in the transient rate-limited set", async () => {
  const { applyComboTargetExhaustion } =
    await import("../../open-sse/services/combo/targetExhaustion.ts");
  const tokenBody = { error: { code: "TOKEN_LIMIT_EXCEEDED", message: "Token limit exceeded" } };
  const upstreamBody = { error: { code: "rate_limit_exceeded", message: "slow down" } };
  const log = { info() {}, warn() {}, error() {}, debug() {} };
  const makeSets = () => ({
    exhaustedProviders: new Set<string>(),
    exhaustedConnections: new Set<string>(),
    transientRateLimitedProviders: new Set<string>(),
  });
  const target = {
    kind: "model",
    executionKey: "ek",
    modelStr: `${METERED}/m1`,
    provider: METERED,
    providerId: null,
    connectionId: "conn-local",
  } as Parameters<typeof applyComboTargetExhaustion>[0];
  const base = {
    errorText: "Token limit exceeded",
    rawModel: "m1",
    allAccountsRateLimited: false,
    requestScopedFailure: false,
    log,
    tag: "COMBO",
    exhaustedLogLevel: "info" as const,
    result: { status: 429 },
    fallbackResult: {},
  };

  const local = makeSets();
  applyComboTargetExhaustion(target, {
    ...base,
    isTokenLimitBreach: comboPredicates.isLocalKeyPolicyBreachErrorBody(tokenBody),
    sets: local,
  });
  assert.equal(local.transientRateLimitedProviders.size, 0);

  // Control: a real upstream 429 is still classified as one.
  const upstream = makeSets();
  applyComboTargetExhaustion(target, {
    ...base,
    isTokenLimitBreach: comboPredicates.isLocalKeyPolicyBreachErrorBody(upstreamBody),
    sets: upstream,
  });
  assert.ok(upstream.transientRateLimitedProviders.has(METERED));
});
