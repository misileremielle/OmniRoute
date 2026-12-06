import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { FREE_CATALOG_CURATED_AT } from "@omniroute/open-sse/config/freeModelCatalog.data.ts";
import { FREE_TIER_BUDGETS } from "@omniroute/open-sse/config/freeTierCatalog.ts";
import {
  FREE_MODEL_BUDGETS,
  FREE_QUOTA_UNIT,
  RETIRED_FREE_ROWS,
  computePublicFreeHeadline,
  computeRowSumMirror,
  formatTokenHeadline,
  freeTypesInBucket,
  isCountingGated,
  isSocialGated,
} from "@omniroute/open-sse/config/freeModelCatalog.ts";
import {
  computeFreeCatalogCounts,
  resolveFreeAccessType,
} from "@omniroute/open-sse/config/freeModelCatalog.counts.ts";
import { FREE_TIER_PROVIDER_SET } from "@omniroute/open-sse/config/freeTierProviders.ts";
import { isCatalogFreeModel } from "@/shared/utils/freeModels.ts";
import { membershipFromProviderConstants } from "./_helpers/providerAccessMembership.ts";
import { PROVIDER_EXPECTATIONS } from "./free-provider-coverage.expectations.ts";

/**
 * Pinned at the November 2026 re-audit. A later catalog PR that moves these numbers updates them
 * in the same PR and shows the arithmetic in its body.
 *
 * Sources were reopened on 2026-11-23; each block of `open-sse/config/freeModelCatalog.data.ts`
 * carries the URL and the quoted line in its `// evidence:` comment.
 *
 * Fork: upstream's catalog is carried filtered by the providers the fork removed
 * (config/fork-removed-providers.json) and the ones dropped in the v3.8.55 sync. The blocks for
 * those providers and upstream's evidence-gate test (the fork has no evidence gate script) are
 * not carried, and the aggregate pins below are the filtered catalog's values.
 */
const rows = (provider: string) => FREE_MODEL_BUDGETS.filter((m) => m.provider === provider);
const live = (provider: string) => rows(provider).filter((m) => m.freeType !== "discontinued");
const retired = (provider: string) => rows(provider).filter((m) => m.freeType === "discontinued");
const ids = (list: Array<{ modelId: string }>) => list.map((m) => m.modelId).sort();

function assertRetired(provider: string, modelIds?: string[]) {
  const list = modelIds
    ? rows(provider).filter((m) => modelIds.includes(m.modelId))
    : rows(provider);
  assert.ok(list.length > 0, `${provider} keeps its retired rows for at least one release`);
  if (modelIds) assert.deepEqual(ids(list), [...modelIds].sort(), `${provider} retired ids`);
  for (const m of list) {
    assert.equal(m.freeType, "discontinued", `${provider}/${m.modelId}`);
    assert.equal(m.monthlyTokens, 0, `${provider}/${m.modelId}`);
    assert.equal(m.creditTokens, 0, `${provider}/${m.modelId}`);
  }
}

function assertLive(
  provider: string,
  modelIds: string[],
  expected: { monthlyTokens: number; poolKey: string | null; freeType?: string }
) {
  assert.deepEqual(ids(live(provider)), [...modelIds].sort(), `${provider} live ids`);
  for (const m of live(provider)) {
    assert.equal(m.monthlyTokens, expected.monthlyTokens, `${provider}/${m.modelId}`);
    assert.equal(m.poolKey, expected.poolKey, `${provider}/${m.modelId}`);
    if (expected.freeType) assert.equal(m.freeType, expected.freeType, `${provider}/${m.modelId}`);
  }
}

// --- Ended offers -------------------------------------------------------------------------

test("mistral: the free mode has no API access; the 5-row pool is retired", () => {
  assertRetired("mistral");
  assert.equal(rows("mistral").length, 5);
  assert.ok(rows("mistral").every((m) => m.poolKey === "mistral"));
});

test("arcee-ai and huggingface offer no free quota any more", () => {
  assertRetired("arcee-ai", ["arcee-ai/trinity-large-preview:free"]);
  assertRetired("huggingface");
  assert.equal(rows("huggingface").length, 6);
});

test("StepFun and Predibase ended their offers", () => {
  assertRetired("stepfun", ["step-1v"]);
  assertRetired("predibase", ["llama-3.3-70b"]);
});

// --- Corrected quotas and dead ids ----------------------------------------------------------

test("groq: four models at 200K TPD; qwen/qwen3.6-27b was deprecated", () => {
  assertLive(
    "groq",
    [
      "openai/gpt-oss-120b",
      "openai/gpt-oss-20b",
      "openai/gpt-oss-safeguard-20b",
      "qwen/qwen3.8-27b",
    ],
    { monthlyTokens: 6_000_000, poolKey: null, freeType: "recurring-daily" }
  );
  assertRetired("groq", ["qwen/qwen3.6-27b"]);
});

test("cloudflare-ai: 10,000 neurons/day priced on glm-4.7-flash; four IDs are discontinued", () => {
  const byId = new Map(rows("cloudflare-ai").map((m) => [m.modelId, m]));
  assert.equal(byId.get("@cf/zai-org/glm-4.7-flash")?.monthlyTokens, 22_700_000);
  assert.equal(byId.get("@cf/meta/llama-3.3-70b-instruct-fp8-fast")?.monthlyTokens, 0);
  assertRetired("cloudflare-ai", PROVIDER_EXPECTATIONS["cloudflare-ai"].discontinued);
  assert.ok(live("cloudflare-ai").every((m) => m.poolKey === "cloudflare-ai"));
  assert.equal(FREE_QUOTA_UNIT["cloudflare-ai"], "neurons");
});

test("sambanova: 20 requests a day on the two models left in the free table", () => {
  assertLive("sambanova", ["gpt-oss-120b", "gemma-4-31B-it"], {
    monthlyTokens: 480_000,
    poolKey: "sambanova",
    freeType: "recurring-daily",
  });
  assertRetired("sambanova", ["DeepSeek-V3.1", "DeepSeek-V3.2", "Meta-Llama-3.3-70B-Instruct"]);
  assert.equal(FREE_QUOTA_UNIT.sambanova, "requests");
});

test("morph: 200 free requests a month", () => {
  assertLive("morph", ["morph-v3-fast", "morph-v3-large"], {
    monthlyTokens: 160_000,
    poolKey: "morph",
  });
});

test("openrouter: ten live :free ids share the 50 RPD pool", () => {
  // https://openrouter.ai/api/v1/models and https://openrouter.ai/docs/api_reference/limits (2026-11-27).
  assertLive("openrouter", ids(PROVIDER_EXPECTATIONS.openrouter.live), {
    monthlyTokens: 1_200_000,
    poolKey: "openrouter-free",
    freeType: "recurring-daily",
  });
  assertRetired("openrouter", ["auto", "liquid/lfm-2.5-2.6b:free", "stealth/ox-alpha"]);
});

test("cohere, kiro and modelscope keep their quotas", () => {
  assertLive("cohere", ids(rows("cohere")), { monthlyTokens: 800_000, poolKey: "cohere" });
  assert.equal(rows("cohere").length, 6);
  assertLive("kiro", ids(rows("kiro")), { monthlyTokens: 25_000, poolKey: "kiro" });
  assert.ok(rows("kiro").every((m) => m.tos === "avoid"));
  assertLive("modelscope", ids(rows("modelscope")), {
    monthlyTokens: 6_000_000,
    poolKey: "modelscope-free",
  });
  assert.ok(rows("modelscope").every((m) => m.eligibilityGate === "regional-identity"));
});

// --- Rules and aggregate pins --------------------------------------------------------------

test("only official API rows feed the real figure", () => {
  const S = freeTypesInBucket("steady-monthly");
  for (const m of FREE_MODEL_BUDGETS.filter(
    (r) =>
      S.has(r.freeType) &&
      r.monthlyTokens > 0 &&
      r.tos !== "avoid" &&
      !isCountingGated(r) &&
      !isSocialGated(r)
  ))
    assert.ok(
      ["api-key", "keyless"].includes(
        resolveFreeAccessType(m, membershipFromProviderConstants(m.provider))
      ),
      `${m.provider}/${m.modelId}`
    );
});

test("public free-token figures after the re-audit", () => {
  const pub = computePublicFreeHeadline();
  // Fork values: the filtered catalog keeps no social-gated pool (Nara, Navy and the xKiro
  // Telegram boost are removed providers).
  assert.equal(pub.steadyRecurringTokens, 49_340_000);
  assert.equal(pub.firstMonthRealisticTokens, 49_340_000);
  assert.equal(pub.gatedRecurringTokens, 6_000_000);
  assert.equal(pub.socialGatedRecurringTokens, 0);
  assert.equal(pub.boostMonthlyTokens, 24_000_000);
});

test("row-sum reading and retired ledger after the re-audit", () => {
  const m = computeRowSumMirror();
  // Fork values of the filtered catalog.
  assert.equal(m.liveTokens, 24_000_000);
  assert.equal(m.retiredTokens, 5_006_000_000);
  assert.equal(m.totalTokens, 5_030_000_000);
  assert.equal(m.realSteadyTokens, 49_340_000);
  assert.equal(formatTokenHeadline(m.totalTokens), "~5.0B");
  assert.equal(m.retiredShare, 5_006_000_000 / 5_030_000_000);
  assert.equal(Math.round(m.retiredShare * 1000) / 10, 99.5);
  assert.equal(RETIRED_FREE_ROWS.length, 75);
});

test("catalog counts after the re-audit", () => {
  const c = computeFreeCatalogCounts({ membershipOf: membershipFromProviderConstants });
  // Fork values of the filtered catalog. The v3.8.56 merge adds Typhoon and the Z.AI Flash
  // models (uncapped, API key): 25 → 27 providers, 86 → 90 rows, 79 → 81 free models.
  assert.equal(c.publishedQuotaPools, 9);
  assert.equal(c.providersWithFreeOffer.total, 27);
  assert.deepEqual(c.providersWithFreeOffer.byAccess, {
    "api-key": 24,
    keyless: 2,
    "tool-account": 1,
    "web-chat": 0,
  });
  assert.equal(c.accessRows, 90);
  assert.equal(c.freeModels, 81);
});

// --- Retired pools and their ledger --------------------------------------------------------

const RETIRED_POOLS = ["mistral", "huggingface", "arcee-ai", "stepfun", "predibase"];

test("retired pools grant no free access anywhere", () => {
  for (const p of RETIRED_POOLS) {
    assertRetired(p);
    assert.equal(FREE_TIER_PROVIDER_SET.has(p), false, `${p} must not be a free-tier provider`);
    for (const m of rows(p))
      assert.equal(isCatalogFreeModel(p, m.modelId), false, `${p}/${m.modelId} is not free`);
  }
});

const LEDGER_BLOCKS: Array<[string, number, string]> = [
  ["mistral", 1_000_000_000, "ended"],
  ["arcee-ai", 4_800_000, "paid-only"],
  ["huggingface", 200_000, "paid-only"],
];

test("the ledger keeps the last quota of every retired pool row, with its reason", () => {
  for (const [provider, tokens, reason] of LEDGER_BLOCKS) {
    const ledger = RETIRED_FREE_ROWS.filter((r) => r.provider === provider);
    assert.deepEqual(ids(ledger), ids(retired(provider)), `${provider} retired ledger ids`);
    for (const r of ledger) {
      assert.equal(r.revivedAt, undefined, `${provider}/${r.modelId}`);
      assert.equal(r.lastListedMonthlyTokens, tokens, `${provider}/${r.modelId}`);
      assert.equal(r.reason, reason, `${provider}/${r.modelId}`);
      assert.equal(r.retiredAt, "2026-11-23");
      assert.equal(r.poolKey, rows(provider).find((m) => m.modelId === r.modelId)?.poolKey);
      assert.match(r.evidence, /https:\/\/\S+ .*2026-11-23/);
    }
  }
  // Rows without a quota (uncapped or credit) stay out of the ledger.
  for (const p of ["stepfun", "predibase"])
    assert.ok(!RETIRED_FREE_ROWS.some((r) => r.provider === p), p);
});

// --- Ledger rows of the corrected pools -----------------------------------------------------

test("retired ids of corrected pools keep their last listed quota in the ledger", () => {
  const expect: Array<[string, number, string, number]> = [
    ["groq", 6_000_000, "id-retired", 1],
    ["openrouter", 1_200_000, "id-retired", 1],
    ["sambanova", 6_000_000, "id-retired", 3],
  ];
  for (const [provider, tokens, reason, n] of expect) {
    const ledger = RETIRED_FREE_ROWS.filter(
      (r) => r.provider === provider && r.reason === reason && r.retiredAt === "2026-11-23"
    );
    assert.equal(ledger.length, n, `${provider} ${reason}`);
    for (const r of ledger) {
      assert.equal(r.revivedAt, undefined, `${provider}/${r.modelId}`);
      assert.equal(r.lastListedMonthlyTokens, tokens, `${provider}/${r.modelId}`);
      const row = rows(provider).find((m) => m.modelId === r.modelId);
      assert.equal(row?.freeType, "discontinued", `${provider}/${r.modelId} is retired`);
      assert.equal(r.poolKey, row?.poolKey);
    }
  }
  // Rows that never carried a quota stay out of the ledger.
  assert.ok(!RETIRED_FREE_ROWS.some((r) => r.provider === "cloudflare-ai"));
});

// --- Card gates -----------------------------------------------------------------------------

test("gated offers keep their rows and stay out of the public token figures", () => {
  // https://www.scaleway.com/en/docs/billing/how-to/add-payment-method/ (2026-11-27).
  for (const p of ["cerebras", "scaleway"]) {
    assert.ok(live(p).length > 0, `${p} stays in the catalog`);
    for (const m of live(p)) assert.deepEqual(m.gates, ["card"], `${p}/${m.modelId}`);
  }
  // https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/start/express-mode/overview (2026-11-27).
  assert.equal(live("vertex").length, 5);
  for (const row of live("vertex")) assert.deepEqual(row.gates, ["new-accounts-only"], row.modelId);
  // https://docs.tokenfactory.nebius.com/other-capabilities/billing-new.md (2026-11-27).
  assertRetired("nebius");
  const pub = computePublicFreeHeadline();
  const ungated = computePublicFreeHeadline({
    entries: FREE_MODEL_BUDGETS.map(({ gates: _gates, ...m }) => m),
  });
  // Fork values: the gated rows left after filtering hold 1.5M first-month tokens and no
  // steady recurring tokens.
  assert.equal(ungated.firstMonthRealisticTokens - pub.firstMonthRealisticTokens, 1_500_000);
  assert.equal(ungated.steadyRecurringTokens - pub.steadyRecurringTokens, 0);
});

// --- Curation date, data-file rule and the legacy per-provider map --------------------------

test("the catalog is curated as of the re-audit day and states where retired quotas go", () => {
  // 2026-12-03 → 2026-12-04: W05b reopens the sources for the stale rows.
  // W07 and W08 verify their offers on the same day.
  assert.equal(FREE_CATALOG_CURATED_AT, "2026-12-04");
  const src = readFileSync(
    new URL("../../open-sse/config/freeModelCatalog.data.ts", import.meta.url),
    "utf8"
  );
  assert.ok(
    src
      .replace(/\n\/\/ /g, " ")
      .includes(
        "Retired rows stay here as `discontinued` (0 tokens) for at least one release; their last quota lives in freeModelCatalog.retired.data.ts"
      )
  );
});

test("legacy provider budgets agree with the per-model catalog", () => {
  const S = freeTypesInBucket("steady-monthly");
  const expected = new Map<string, number>();
  const pools = new Map<string, Map<string, number>>();
  for (const m of FREE_MODEL_BUDGETS) {
    if (!S.has(m.freeType) || !(m.monthlyTokens > 0) || isCountingGated(m) || isSocialGated(m))
      continue;
    if (m.poolKey) {
      const byPool = pools.get(m.provider) ?? new Map<string, number>();
      byPool.set(m.poolKey, Math.max(byPool.get(m.poolKey) ?? 0, m.monthlyTokens));
      pools.set(m.provider, byPool);
    } else expected.set(m.provider, (expected.get(m.provider) ?? 0) + m.monthlyTokens);
  }
  for (const [provider, byPool] of pools)
    for (const v of byPool.values()) expected.set(provider, (expected.get(provider) ?? 0) + v);
  assert.deepEqual(
    Object.fromEntries(Object.entries(FREE_TIER_BUDGETS).sort()),
    Object.fromEntries([...expected].sort())
  );
});
