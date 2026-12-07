import test from "node:test";
import assert from "node:assert/strict";
import {
  FREE_TIER_BUDGETS,
  FREE_TIER_TOS,
  computeFreeTierTotals,
} from "../../open-sse/config/freeTierCatalog.ts";

test("FREE_TIER_BUDGETS holds positive integer monthly-token budgets", () => {
  // 2026-09-02 re-audit: gemini + ollama-cloud left (no published cap), nara joined;
  // #12591 then dropped cerebras (one-time credit) → 17 legacy keys; the fork's
  // router/gateway removal took six more → 11. The 2026-11-23 re-audit (v3.8.55 merge) made
  // the map mirror the per-model catalog; without the fork-removed providers that leaves 7.
  assert.ok(Object.keys(FREE_TIER_BUDGETS).length >= 7);
  for (const [id, tokens] of Object.entries(FREE_TIER_BUDGETS)) {
    assert.ok(Number.isInteger(tokens) && tokens > 0, `${id} must be a positive integer`);
  }
  // docs.mistral.ai usage-limits (2026-11-23): the free mode has no API access.
  assert.equal(FREE_TIER_BUDGETS.mistral, undefined);
  assert.equal(FREE_TIER_BUDGETS["api-airforce"], undefined);
  // 10,000 Neurons/day priced on glm-4.7-flash (Workers AI pricing page, 2026-11-23).
  assert.equal(FREE_TIER_BUDGETS["cloudflare-ai"], 22_700_000);
  // #11773: Cerebras is a one-time $5 signup credit, not a recurring monthly grant.
  assert.equal(FREE_TIER_BUDGETS.cerebras, undefined);
  // LongCat documents paid API billing: https://longcat.chat/platform/docs/change-log (2026-11-27).
  assert.equal(FREE_TIER_BUDGETS.longcat, undefined);
  // Upstream's list minus fork-removed providers.
  for (const id of ["typhoon", "zai"]) {
    assert.equal(FREE_TIER_BUDGETS[id], undefined, `${id} has no recurring token budget`);
  }
});

test("FREE_TIER_TOS marks proxy-prohibited providers as avoid", () => {
  for (const id of ["kiro", "amazon-q", "blackbox", "fireworks"]) {
    assert.equal(FREE_TIER_TOS[id], "avoid", `${id} must be flagged avoid`);
  }
});

test("computeFreeTierTotals sums the documented budgets", () => {
  const t = computeFreeTierTotals();
  // 2026-09-02 re-audit: gemini + ollama-cloud left the legacy map (no published cap),
  // nara joined, groq → 30M; #12591 dropped cerebras → 17 providers. The fork's
  // router/gateway removal left 11 providers. The 2026-11-23 re-audit (v3.8.55 merge) leaves 7:
  // groq 24M + cloudflare-ai 22.7M + openrouter 1.2M + cohere 0.8M + sambanova 0.48M +
  // morph 0.16M + kiro 0.025M = 49,365,000.
  assert.equal(t.providerCount, 7);
  assert.equal(t.documentedMonthlyTokens, 49_365_000);
  assert.equal(typeof t.headline, "string");
  assert.match(t.headline, /over 49M /);
});

test("computeFreeTierTotals can exclude ToS-avoid providers", () => {
  const all = computeFreeTierTotals();
  const clean = computeFreeTierTotals({ excludeTosAvoid: true });
  assert.equal(all.documentedMonthlyTokens - clean.documentedMonthlyTokens, 25_000);
  // 7 legacy providers, minus kiro (ToS avoid) → 6.
  assert.equal(clean.providerCount, 6);
});
