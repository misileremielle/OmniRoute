// Historical quotas of free rows retired since RETIRED_LEDGER_SINCE. Counts from this ledger
// feed only computeRowSumMirror. An ended offer counts for 12 months after retirement. A revived
// row keeps its entry with revivedAt so the row-sum can use the larger of the two quotas.
// Providers listed in docs/reference/REMOVED_PROVIDERS.md are excluded.
// The catalog row of a retired offer stays in FREE_MODEL_BUDGETS as `discontinued` with
// `monthlyTokens: 0` and `creditTokens: 0` for at least one release cycle; its last quota lives
// only here. Invariants: tests/unit/free-catalog-retired-ledger.test.ts.

export interface RetiredFreeRow {
  provider: string;
  modelId: string;
  poolKey: string | null;
  /** Last published monthly quota, or zero when none was published. Retain the peak on revival. */
  lastListedMonthlyTokens: number;
  /** ISO date (YYYY-MM-DD) the row left the live catalog. */
  retiredAt: string;
  /** ISO date (YYYY-MM-DD) the row returned. Required when the same pair is live in the catalog. */
  revivedAt?: string;
  reason: "ended" | "no-models" | "paid-only" | "id-retired" | "unverifiable";
  /** Where the end of the offer was seen (URL or evidence class), reopened on the retirement day. */
  evidence: string;
}

export const RETIRED_LEDGER_SINCE = "2026-11-18";

/** Day the November 2026 re-audit reopened the sources and retired these rows. */
const NOV_2026_REAUDIT = "2026-11-23";

// One block per retired offer: every model id of the block shares the pool, the last listed
// quota, the reason and the evidence.
function block(
  provider: string,
  poolKey: string | null,
  modelIds: string[],
  lastListedMonthlyTokens: number,
  reason: RetiredFreeRow["reason"],
  evidence: string,
  revivedAt?: string
): RetiredFreeRow[] {
  return modelIds.map((modelId) => ({
    provider,
    modelId,
    poolKey,
    lastListedMonthlyTokens,
    retiredAt: NOV_2026_REAUDIT,
    reason,
    evidence,
    ...(revivedAt === undefined ? {} : { revivedAt }),
  }));
}

// W05 and later waves record retired offers that carried no published monthly quota.
function retireUnmetered(
  provider: string,
  poolKey: string | null,
  modelIds: readonly string[],
  reason: RetiredFreeRow["reason"],
  evidence: string,
  retiredAt = "2026-12-02"
): RetiredFreeRow[] {
  return modelIds.map((modelId) => ({
    provider,
    modelId,
    poolKey,
    lastListedMonthlyTokens: 0,
    retiredAt,
    reason,
    evidence,
  }));
}

export const RETIRED_FREE_ROWS: RetiredFreeRow[] = [
  ...retireUnmetered(
    "baichuan",
    "baichuan",
    ["Baichuan4"],
    "paid-only",
    "public-page https://platform.baichuan-ai.com/prices (2026-12-07) — Baichuan4: 0.1元/千tokens",
    "2026-12-07"
  ),
  ...retireUnmetered(
    "glm",
    "zhipu-flash-free",
    ["glm-4.7-flash", "glm-4.5-flash"],
    "unverifiable",
    "public-page https://docs.z.ai/devpack/overview (2026-12-07) — the Coding Plan is a subscription separate from the standard API prices at https://docs.z.ai/guides/overview/pricing.md",
    "2026-12-07"
  ),
  ...block(
    "mistral",
    "mistral",
    [
      "mistral-large-latest",
      "mistral-medium-3-5",
      "mistral-small-latest",
      "devstral-latest",
      "codestral-latest",
    ],
    1_000_000_000,
    "ended",
    'public-page https://docs.mistral.ai/admin/billing-usage/usage-limits (2026-11-23) — "Free mode includes a monthly usage budget for trying Vibe and Studio. It doesn\'t include API access."'
  ),
  ...block(
    "arcee-ai",
    "arcee-free",
    ["arcee-ai/trinity-large-preview:free"],
    4_800_000,
    "paid-only",
    "public-page https://docs.arcee.ai/get-started/pricing (2026-11-23) — paid prices only; no free, trial or credit"
  ),
  ...block(
    "huggingface",
    "huggingface",
    [
      "meta-llama/llama-3.1-8b-instruct",
      "meta-llama/llama-3.2-11b-instruct",
      "mistralai/mistral-7b-instruct",
      "google/gemma-2-9b-it",
      "Qwen/Qwen2.5-7B-Instruct",
      "deepseek-ai/DeepSeek-V3",
    ],
    200_000,
    "paid-only",
    'public-page https://huggingface.co/docs/inference-providers/pricing (2026-11-23) — "Free Users None - yes (credits purchase required)"'
  ),
  ...block(
    "groq",
    null,
    ["qwen/qwen3.6-27b"],
    6_000_000,
    "id-retired",
    'public-page https://console.groq.com/docs/deprecations.md (2026-11-23) — "| qwen/qwen3.6-27b | 09/14/26 | qwen/qwen3.8-27b |"'
  ),
  ...block(
    "openrouter",
    "openrouter-free",
    ["auto"],
    1_200_000,
    "id-retired",
    'api-public https://openrouter.ai/api/v1/models (2026-11-23) — the id "auto" is not listed'
  ),
  ...block(
    "sambanova",
    "sambanova",
    ["DeepSeek-V3.2", "Meta-Llama-3.3-70B-Instruct", "DeepSeek-V3.1"],
    6_000_000,
    "id-retired",
    "public-page https://docs.sambanova.ai/docs/en/models/deprecations (2026-11-23) — DeepSeek-V3.1 and DeepSeek-V3.2 retired 11/3/2026, Meta-Llama-3.3-70B-Instruct 11/17/2026"
  ),

  ...retireUnmetered(
    "agy",
    "agy",
    [
      "gemini-3.8-flash-high",
      "gemini-3.8-flash-medium",
      "gemini-3.8-flash-low",
      "claude-opus-4-6-thinking",
      "claude-sonnet-4-6",
      "gpt-oss-120b-medium",
    ],
    "id-retired",
    "public-page https://antigravity.google/docs/models?app=antigravity (2026-12-02) — Gemini 3.8 Flash ❌ ❌ ❌ ✅; Claude 4.6 and GPT-OSS 120B are absent from the current reasoning table"
  ),
  ...retireUnmetered(
    "agy",
    "agy",
    ["gemini-pro-agent", "gemini-3.1-pro-low", "gemini-3.1-flash-lite"],
    "id-retired",
    'public-page https://antigravity.google/docs/models?app=antigravity (2026-12-05) — the "Free & Plus" selector lists Gemini 4 Hydrogen only; Gemini 3.1 Pro and Gemini 3.1 Flash Lite are absent from it and from the live agy model list',
    "2026-12-05"
  ),
  ...retireUnmetered(
    "baidu",
    "baidu",
    ["ernie-4.0-8k"],
    "paid-only",
    "public-page https://cloud.baidu.com/product/qianfan.html (2026-12-02) — 在线推理支持按量后付费、按量包、按 TPM"
  ),
  ...retireUnmetered(
    "blackbox",
    "blackbox",
    [
      "gpt-4o",
      "gemini-2.5-flash",
      "claude-sonnet-4",
      "deepseek-v3",
      "blackboxai",
      "blackboxai-pro",
    ],
    "ended",
    "public-page https://docs.blackbox.ai/enterprise/introduction (2026-12-02) — Each key is tied to the organisation and shares the organisation's credits."
  ),
  ...retireUnmetered(
    "friendliai",
    "friendliai",
    ["meta-llama-3.1-70b-instruct", "meta-llama-3.1-8b-instruct"],
    "paid-only",
    "public-page https://friendli.ai/docs/guides/suite/credits.md (2026-12-02) — Purchase credits ($10 minimum) to continue using the platform."
  ),
  ...retireUnmetered(
    "inference-net",
    "inference-net",
    ["meta-llama/Llama-3.3-70B-Instruct", "deepseek-ai/DeepSeek-R1", "Qwen/Qwen2.5-72B-Instruct"],
    "no-models",
    "api-public https://api.inference.net/v1/models (2026-12-02) — 72 models; the three former IDs are absent and all returned prompt and completion prices are positive"
  ),
  ...retireUnmetered(
    "pollinations",
    "pollinations",
    [
      "openai",
      "openai-fast",
      "openai-large",
      "qwen-coder",
      "mistral",
      "gemini-flash-lite-3.1",
      "deepseek",
      "grok",
      "grok-large",
      "gemini-search",
      "perplexity-fast",
      "perplexity-reasoning",
      "kimi",
      "gemini-large",
      "nova-fast",
      "nova",
      "glm",
      "minimax",
      "mistral-large",
      "polly",
      "qwen-coder-large",
      "qwen-large",
      "qwen-vision",
      "qwen-safety",
    ],
    "ended",
    "public-page https://gen.pollinations.ai/docs (2026-12-02) — Use a secret key from enter.pollinations.ai for generation requests."
  ),
  ...retireUnmetered(
    "reka",
    "reka",
    ["reka-flash-3", "reka-edge-2603"],
    "paid-only",
    "public-page https://docs.reka.ai/resources/faqs (2026-12-02) — Add credits to your account before making requests."
  ),
  ...retireUnmetered(
    "agnes",
    "agnes-free",
    ["agnes-2.0-flash"],
    "id-retired",
    "public-page https://wiki.agnes-ai.com/en/docs/agnes-20-flash.md (2026-12-02) — Agnes 2.0 Flash (Deprecated)"
  ),
  ...retireUnmetered(
    "agnes",
    "agnes-free",
    ["agnes-2.5-flash"],
    "id-retired",
    "public-page https://wiki.agnes-ai.com/en/docs/pricing.md (2026-12-02) — Retires on November 30, 2026"
  ),
  ...retireUnmetered(
    "agnes",
    "agnes-free",
    ["agnes-3.0-flash"],
    "ended",
    "public-page https://wiki.agnes-ai.com/en/docs/pricing.md (2026-12-02) — apply only to model trials for default users"
  ),
  ...retireUnmetered(
    "agnes-cn",
    "agnes-cn-free",
    ["agnes-2.0-flash"],
    "id-retired",
    "public-page https://wiki.agnes-ai.cn/zh-Hans/docs/agnes-20-flash.md (2026-12-02) — Agnes 2.0 Flash（已废弃）"
  ),
  ...retireUnmetered(
    "agnes-cn",
    "agnes-cn-free",
    ["agnes-2.5-flash"],
    "id-retired",
    "public-page https://wiki.agnes-ai.cn/zh-Hans/docs/pricing.md (2026-12-02) — 计划于 2026-11-30 下线"
  ),
  ...retireUnmetered(
    "agnes-cn",
    "agnes-cn-free",
    ["agnes-3.0-flash"],
    "ended",
    "public-page https://wiki.agnes-ai.cn/zh-Hans/docs/pricing.md (2026-12-02) — 仅用于默认用户（`default`）试用模型"
  ),
  ...retireUnmetered(
    "aihorde",
    "aihorde-anon",
    [
      "aphrodite/TheDrummer/Cydonia-24B-v4.3",
      "aphrodite/TheDrummer/Skyfall-31B-v4.2",
      "google/gemma-4-31b",
    ],
    "id-retired",
    "api-public https://oai.aihorde.net/v1/models (2026-12-02) — The public worker feed no longer lists the three previous model IDs"
  ),
  ...retireUnmetered(
    "cerebras",
    "cerebras",
    ["zai-glm-4.7"],
    "id-retired",
    "public-page https://inference-docs.cerebras.ai/support/deprecation (2026-12-04) — Deprecated zai-glm-4.7",
    "2026-12-04"
  ),
  ...retireUnmetered(
    "iflytek",
    "iflytek",
    ["generalv3.5"],
    "id-retired",
    "public-page https://www.xfyun.cn/doc/spark/HTTP%E8%B0%83%E7%94%A8%E6%96%87%E6%A1%A3.html (2026-12-04) — Max was retired and upgraded to Ultra; lite is the free model ID",
    "2026-12-04"
  ),
  ...retireUnmetered(
    "nvidia",
    "nvidia",
    ["google/gemma-4-31b-it", "openai/gpt-oss-20b"],
    "id-retired",
    "api-public https://integrate.api.nvidia.com/v1/models (2026-12-04) — Neither model ID appears in the public hosted-model feed",
    "2026-12-04"
  ),
  ...retireUnmetered(
    "publicai",
    "publicai",
    ["allenai/Olmo-3-32B-Think"],
    "id-retired",
    "public-page https://platform.publicai.co/models (2026-12-04) — The model ID is absent from the gateway catalog",
    "2026-12-04"
  ),
];
