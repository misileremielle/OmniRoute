// HAND-CURATED free-tier catalog — there is no generator; edit the entries below directly.
// Provenance: seeded by the 2026-06-17 per-provider free-tier research pass (50-agent web research +
// adversarial verification); 2026-07-20 added the free tiers of providers we could already route but had
// never mapped (requesty, ovhcloud, agnes, glm), plus two new providers (navy, aihorde), and reconciled
// kilo-gateway against its live /models list; 2026-09-02 re-audited gemini, ollama-cloud, groq, nara and
// mistral against the providers' own pages; 2026-11-23 re-audited every row with a quota, every retired
// offer and the card gates against the providers' own pages (config/quality/free-catalog-evidence.json).
// Retired rows stay here as `discontinued` (0 tokens) for at least one release; their last quota lives in
// freeModelCatalog.retired.data.ts.
// Evidence: every numeric block MUST carry an `// evidence:` comment naming its source class —
//   public-page (a provider page anyone can read), api-public (an unauthenticated provider endpoint), or
//   console-verified <date> por <who> (visible only inside an account console). No evidence ⇒ no number
//   and no new recurring-uncapped claim. New uncapped rows require the per-model evidence ledger in
//   config/quality/free-catalog-evidence.json; frozen legacy debt is not proof of free access.
// Methodology: honest pool-deduped recurring tokens. "recurring-uncapped" = permanently free but no
// published token cap (rate/concurrency-limited) — NOT summed into the steady headline (see freeModelCatalog.ts).
// Deposit-unlock boosts (e.g. OpenRouter $10 -> 1000 RPD) live in FREE_TIER_BOOSTS, not per-record.
// Bump FREE_CATALOG_CURATED_AT on every change to the entries below.
import type { FreeModelBudget } from "./freeModelCatalog.ts";

/**
 * Date this catalog was last curated against provider documentation.
 *
 * Deliberately a literal instead of the data file's mtime: a standalone build
 * rewrites file timestamps on every deploy, which would report a months-old
 * catalog as "updated today". Bump this whenever the entries below change.
 */
export const FREE_CATALOG_CURATED_AT = "2026-12-07";

export const FREE_MODEL_BUDGETS: FreeModelBudget[] = [
  // evidence: public-page https://antigravity.google/docs/models?app=antigravity (2026-12-05), "Free & Plus" tab
  // Gemini 4 Hydrogen (Low, Medium, High, Extra) is the only selectable model on the Free & Plus plans:
  // "Greyed-out models are shown for reference and require a paid Google AI Pro or Google AI Ultra plan."
  // Gemini 4 Neon, Gemini 4 Carbon and Claude 5.5 are marked "Paid Pro". No token cap is published; the
  // plan is metered by a weekly and a five-hour limit.
  { provider: "agy", modelId: "gemini-4-hydrogen-xhigh", displayName: "Gemini 4 Hydrogen (XHigh)", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "agy", tos: "avoid" },
  { provider: "agy", modelId: "gemini-4-hydrogen-high", displayName: "Gemini 4 Hydrogen (High)", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "agy", tos: "avoid" },
  { provider: "agy", modelId: "gemini-4-hydrogen-medium", displayName: "Gemini 4 Hydrogen (Medium)", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "agy", tos: "avoid" },
  { provider: "agy", modelId: "gemini-4-hydrogen-low", displayName: "Gemini 4 Hydrogen (Low)", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "agy", tos: "avoid" },
  // Left the consumer Antigravity roster: absent from the "Free & Plus" selector on the same page and from
  // the live `agy models` list (CLI 1.5.25, 2026-12-05). Gemini 3.8 Flash remains Enterprise-only.
  { provider: "agy", modelId: "gemini-3.8-flash-high", displayName: "Gemini 3.8 Flash (High)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agy", tos: "avoid" },
  { provider: "agy", modelId: "gemini-3.8-flash-medium", displayName: "Gemini 3.8 Flash (Medium)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agy", tos: "avoid" },
  { provider: "agy", modelId: "gemini-3.8-flash-low", displayName: "Gemini 3.8 Flash (Low)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agy", tos: "avoid" },
  { provider: "agy", modelId: "gemini-pro-agent", displayName: "Gemini 3.1 Pro (High)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agy", tos: "avoid" },
  { provider: "agy", modelId: "gemini-3.1-pro-low", displayName: "Gemini 3.1 Pro (Low)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agy", tos: "avoid" },
  { provider: "agy", modelId: "gemini-3.1-flash-lite", displayName: "Gemini 3.1 Flash Lite", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agy", tos: "avoid" },
  { provider: "agy", modelId: "claude-opus-4-6-thinking", displayName: "Claude Opus 4.6 (Thinking)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agy", tos: "avoid" },
  { provider: "agy", modelId: "claude-sonnet-4-6", displayName: "Claude Sonnet 4.6 (Thinking)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agy", tos: "avoid" },
  { provider: "agy", modelId: "gpt-oss-120b-medium", displayName: "GPT-OSS 120B (Medium)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agy", tos: "avoid" },
  // evidence: public-page https://www.ai21.com/pricing/ (2026-11-27)
  // “$10 credits for 7 days.”
  { provider: "ai21", modelId: "jamba-large-1.7", displayName: "jamba-large-1.7", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "ai21", tos: "avoid", gates: ["new-accounts-only"] },
  { provider: "ai21", modelId: "jamba-mini-2", displayName: "jamba-mini-2", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "ai21", tos: "avoid", gates: ["new-accounts-only"] },
  // evidence: public-page https://docs.arcee.ai/get-started/pricing (2026-11-23) — paid prices only, no free,
  // trial or credit. Retired on 2026-11-23 (reason paid-only); last quota in freeModelCatalog.retired.data.ts.
  { provider: "arcee-ai", modelId: "arcee-ai/trinity-large-preview:free", displayName: "Arcee Trinity Large Preview (free)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "arcee-free", tos: "caution" },
  // evidence: public-page https://platform.baichuan-ai.com/prices (2026-12-07) — Baichuan4 costs 0.1元/千tokens.
  { provider: "baichuan", modelId: "Baichuan4", displayName: "Baichuan 4", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "baichuan", tos: "ambiguous" },
  // evidence: public-page https://cloud.baidu.com/product/qianfan.html (2026-12-02)
  // “在线推理支持按量后付费、按量包、按 TPM”
  { provider: "baidu", modelId: "ernie-4.0-8k", displayName: "ERNIE 4.0 8K", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "baidu", tos: "caution" },
  // evidence: public-page https://docs.blackbox.ai/enterprise/introduction (2026-12-02)
  // “Each key is tied to the organisation and shares the organisation's credits.”
  { provider: "blackbox", modelId: "gpt-4o", displayName: "GPT-4o", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "blackbox", tos: "avoid" },
  { provider: "blackbox", modelId: "gemini-2.5-flash", displayName: "Gemini 2.5 Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "blackbox", tos: "avoid" },
  { provider: "blackbox", modelId: "claude-sonnet-4", displayName: "Claude Sonnet 4", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "blackbox", tos: "avoid" },
  { provider: "blackbox", modelId: "deepseek-v3", displayName: "DeepSeek V3", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "blackbox", tos: "avoid" },
  { provider: "blackbox", modelId: "blackboxai", displayName: "Blackbox AI", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "blackbox", tos: "avoid" },
  { provider: "blackbox", modelId: "blackboxai-pro", displayName: "Blackbox AI Pro", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "blackbox", tos: "avoid" },
  // evidence: public-page https://ai.byteplus.com/ark/region:ap-southeast-1/docs/free-tokens-only-mode (2026-12-07).
  // "In this mode, calls to the inference API consume only the 500k free tokens granted by the platform."
  // https://ai.byteplus.com/ark/region:ap-southeast-1/docs/free-inference-quota:
  // "Free inference quota is calculated separately for different models and shared under the primary account."
  // Only verified new accounts qualify. Free Tokens Only mode is opt-in, so the catalog does not promise a hard stop.
  { provider: "byteplus", modelId: "dola-seed-2-1-turbo-260628", displayName: "Dola Seed 2.1 Turbo", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  { provider: "byteplus", modelId: "seed-2-0-lite-260428", displayName: "Seed 2.0 Lite", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  { provider: "byteplus", modelId: "seed-2-0-mini-260428", displayName: "Seed 2.0 Mini", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  { provider: "byteplus", modelId: "seed-2-0-code-preview-260328", displayName: "Seed 2.0 Code Preview", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  { provider: "byteplus", modelId: "seed-2-0-pro-260328", displayName: "Seed 2.0 Pro", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  { provider: "byteplus", modelId: "deepseek-v4-1-flash-economy-261017", displayName: "DeepSeek V4.1 Flash Economy", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  { provider: "byteplus", modelId: "deepseek-v4-1-flash-261017", displayName: "DeepSeek V4.1 Flash", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  { provider: "byteplus", modelId: "deepseek-v4-1-flash-260910", displayName: "DeepSeek V4.1 Flash (260910)", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  { provider: "byteplus", modelId: "deepseek-v4-pro-ga-260813", displayName: "DeepSeek V4 Pro GA", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  { provider: "byteplus", modelId: "deepseek-v4-flash-ga-260731", displayName: "DeepSeek V4 Flash GA", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  { provider: "byteplus", modelId: "deepseek-v4-flash-260425", displayName: "DeepSeek V4 Flash", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  { provider: "byteplus", modelId: "deepseek-v4-pro-260425", displayName: "DeepSeek V4 Pro", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  { provider: "byteplus", modelId: "glm-5-3-flash-260828", displayName: "GLM 5.3 Flash", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  { provider: "byteplus", modelId: "glm-5-2-260617", displayName: "GLM 5.2", monthlyTokens: 0, creditTokens: 500000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "new-accounts-only"] },
  // evidence: public-page https://docs.bytez.com/model-api/docs/billing.md (2026-12-04).
  // The Free plan publishes $1 in credits and "Credits refresh every 4 weeks."
  // This is a currency balance for inference by the second. The authenticated model list is required
  // to verify Free-plan access for the exact Mistral ID; retain the existing unmetered row.
  { provider: "bytez", modelId: "mistralai/Mistral-7B-Instruct-v0.3", displayName: "mistralai/Mistral-7B-Instruct-v0.3", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-credit", poolKey: "bytez", tos: "ambiguous" },
  // evidence: public-page https://inference-docs.cerebras.ai/support/deprecation (2026-12-04)
  // lists zai-glm-4.7 as deprecated; the shared catalog still lists GPT OSS 120B.
  // https://www.cerebras.ai/pricing: the $5 promotion requires a payment method and expires after
  // 30 days. Access pauses on expiry or exhaustion, and paid usage is not activated automatically.
  // Keep the existing signup row at zero tokens. Q7 excludes new rows for the promotion.
  { provider: "cerebras", modelId: "zai-glm-4.7", displayName: "GLM 4.7", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "cerebras", tos: "caution" },
  { provider: "cerebras", modelId: "gpt-oss-120b", displayName: "GPT OSS 120B", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "cerebras", tos: "caution", gates: ["card"], hardStopGuaranteed: true },
  // evidence: public-page https://developers.cloudflare.com/workers-ai/platform/pricing/ (2026-12-01) — "Our free
  // allocation allows anyone to use a total of 10,000 Neurons per day at no charge." The allocation is shared, so it
  // sits on one row: @cf/zai-org/glm-4.7-flash at "5500 neurons per M input tokens 36400 neurons per M output
  // tokens" ⇒ 22.7M tokens/month at a 3:1 input/output mix (llama-3.3-70b-instruct-fp8-fast would be 4.2M, so it
  // carries 0). Published in neurons (FREE_QUOTA_UNIT). Free accounts hit an error at the cap.
  // https://developers.cloudflare.com/changelog/post/2026-11-05-planned-model-deprecations/ lists four IDs
  // below that return HTTP 410 since 2026-11-20. They carried no quota of their own.
  { provider: "cloudflare-ai", modelId: "@cf/mistral/mistral-7b-instruct-v0.2-lora", displayName: "Mistral 7B (🆓)", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-daily", poolKey: "cloudflare-ai", tos: "caution" },
  { provider: "cloudflare-ai", modelId: "@cf/qwen/qwen2.5-coder-32b-instruct", displayName: "Qwen 2.5 Coder 32B (🆓)", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-daily", poolKey: "cloudflare-ai", tos: "caution" },
  { provider: "cloudflare-ai", modelId: "@cf/deepseek-ai/deepseek-r1-distill-qwen-32b", displayName: "DeepSeek R1 Distill 32B (🆓)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "cloudflare-ai", tos: "caution" },
  { provider: "cloudflare-ai", modelId: "@cf/meta/llama-3.3-70b-instruct-fp8-fast", displayName: "Llama 3.3 70B (FP8 Fast 🆓 ~150 resp/day)", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-daily", poolKey: "cloudflare-ai", tos: "caution" },
  { provider: "cloudflare-ai", modelId: "@cf/meta/llama-3.2-3b-instruct", displayName: "Llama 3.2 3B (🆓)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "cloudflare-ai", tos: "caution" },
  { provider: "cloudflare-ai", modelId: "@cf/qwen/qwq-32b", displayName: "QwQ 32B (🆓)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "cloudflare-ai", tos: "caution" },
  { provider: "cloudflare-ai", modelId: "@cf/zai-org/glm-4.7-flash", displayName: "GLM 4.7 Flash (🆓)", monthlyTokens: 22700000, creditTokens: 0, freeType: "recurring-daily", poolKey: "cloudflare-ai", tos: "caution" },
  { provider: "cloudflare-ai", modelId: "@cf/moonshotai/kimi-k2.6", displayName: "Kimi K2.6 (🆓)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "cloudflare-ai", tos: "caution" },
  { provider: "cloudflare-ai", modelId: "@cf/google/gemma-4-26b-a4b-it", displayName: "Gemma 4 26B (🆓)", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-daily", poolKey: "cloudflare-ai", tos: "caution" },
  { provider: "cloudflare-ai", modelId: "@cf/mistralai/mistral-small-3.1-24b-instruct", displayName: "Mistral Small 3.1 24B (🆓)", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-daily", poolKey: "cloudflare-ai", tos: "caution", hardStopGuaranteed: true },
  // evidence: public-page https://docs.cohere.com/docs/rate-limits (2026-11-23) — "Trial keys … are limited to
  // 1,000 API calls a month." 1,000 × 800 = 800K, one pool, in requests.
  { provider: "cohere", modelId: "command-a-reasoning-08-2025", displayName: "Command A Reasoning (Aug 2025)", monthlyTokens: 800000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "cohere", tos: "caution" },
  { provider: "cohere", modelId: "command-a-vision-07-2025", displayName: "Command A Vision (Jul 2025)", monthlyTokens: 800000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "cohere", tos: "caution" },
  { provider: "cohere", modelId: "command-a-03-2025", displayName: "Command A (Mar 2025)", monthlyTokens: 800000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "cohere", tos: "caution" },
  { provider: "cohere", modelId: "command-r7b-12-2024", displayName: "Command R7B (Dec 2024)", monthlyTokens: 800000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "cohere", tos: "caution" },
  { provider: "cohere", modelId: "command-r-plus-08-2024", displayName: "Command R Plus (Aug 2024)", monthlyTokens: 800000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "cohere", tos: "caution" },
  { provider: "cohere", modelId: "command-r-08-2024", displayName: "Command R (Aug 2024)", monthlyTokens: 800000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "cohere", tos: "caution" },
  // evidence: api-public https://api.coze.com/v1/chat/completions (2026-12-02)
  // "The requested API endpoint POST /v1/chat/completions does not exist." Coze documents an agent API.
  // evidence: public-page https://deepinfra.com/pricing (2026-11-27)
  // “To get started, add a card or pre-pay.”
  { provider: "deepinfra", modelId: "anthropic/claude-4-opus", displayName: "anthropic/claude-4-opus", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "anthropic/claude-4-sonnet", displayName: "anthropic/claude-4-sonnet", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "openai/gpt-oss-120b", displayName: "openai/gpt-oss-120b", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "openai/gpt-oss-20b", displayName: "openai/gpt-oss-20b", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "google/gemma-4-31B-it", displayName: "google/gemma-4-31B-it", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "google/gemma-4-26B-A4B-it", displayName: "google/gemma-4-26B-A4B-it", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "nvidia/NVIDIA-Nemotron-3-Super-120B-A12B", displayName: "nvidia/NVIDIA-Nemotron-3-Super-120B-A12B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning", displayName: "nvidia/Nemotron-3-Nano-Omni-30B-A3B-Reasoning", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "meta-llama/Llama-4-Maverick-17B-128E-Instruct-FP8", displayName: "meta-llama/Llama-4-Maverick-17B-128E-Instruct-FP8", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "meta-llama/Llama-4-Scout-17B-16E-Instruct", displayName: "meta-llama/Llama-4-Scout-17B-16E-Instruct", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "meta-llama/Llama-3.3-70B-Instruct-Turbo", displayName: "meta-llama/Llama-3.3-70B-Instruct-Turbo", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "NousResearch/Hermes-3-Llama-3.1-405B", displayName: "NousResearch/Hermes-3-Llama-3.1-405B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "deepseek-ai/DeepSeek-V4-Pro", displayName: "deepseek-ai/DeepSeek-V4-Pro", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "deepseek-ai/DeepSeek-V4-Flash", displayName: "deepseek-ai/DeepSeek-V4-Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "zai-org/GLM-5.1", displayName: "zai-org/GLM-5.1", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "moonshotai/Kimi-K2.6", displayName: "moonshotai/Kimi-K2.6", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "MiniMaxAI/MiniMax-M2.5", displayName: "MiniMaxAI/MiniMax-M2.5", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "Qwen/Qwen3.6-35B-A3B", displayName: "Qwen/Qwen3.6-35B-A3B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "Qwen/Qwen3.5-397B-A17B", displayName: "Qwen/Qwen3.5-397B-A17B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "Qwen/Qwen3.5-122B-A10B", displayName: "Qwen/Qwen3.5-122B-A10B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "XiaomiMiMo/MiMo-V2.5-Pro", displayName: "XiaomiMiMo/MiMo-V2.5-Pro", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  { provider: "deepinfra", modelId: "XiaomiMiMo/MiMo-V2.5", displayName: "XiaomiMiMo/MiMo-V2.5", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepinfra", tos: "caution" },
  // evidence: public-page https://api-docs.deepseek.com/quick_start/pricing/ (2026-11-27)
  // “The corresponding fees will be directly deducted from your topped-up balance or granted balance”
  // Pricing lists deepseek-flash as the current API ID and does not promise a signup grant.
  { provider: "deepseek", modelId: "deepseek-v4-pro", displayName: "DeepSeek V4 Pro", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepseek", tos: "ok" },
  { provider: "deepseek", modelId: "deepseek-flash", displayName: "DeepSeek Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "deepseek", tos: "ok" },
  // evidence: public-page https://docs.volcengine.com/docs/ark/free-inference-quota?lang=zh (2026-11-27)
  // “免费推理额度，不同模型分别计算，主账号下共享。”
  { provider: "doubao", modelId: "doubao-seed-2-1-pro-260915", displayName: "Doubao Seed 2.1 Pro", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "doubao", tos: "ambiguous", gates: ["region"] },
  { provider: "doubao", modelId: "doubao-seed-2-1-lite-260915", displayName: "Doubao Seed 2.1 Lite", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "doubao", tos: "ambiguous", gates: ["region"] },
  { provider: "doubao", modelId: "doubao-seed-2-1-turbo-260628", displayName: "Doubao Seed 2.1 Turbo", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "doubao", tos: "ambiguous", gates: ["region"] },
  { provider: "duckduckgo-web", modelId: "gpt-5.4-mini", displayName: "GPT-5.4 Mini", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "duckduckgo-web", tos: "avoid" },
  { provider: "duckduckgo-web", modelId: "gpt-5.6-luna", displayName: "GPT-5.6 Luna", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "duckduckgo-web", tos: "avoid" },
  { provider: "duckduckgo-web", modelId: "claude-haiku-4-5", displayName: "Claude Haiku 4.5", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "duckduckgo-web", tos: "avoid" },
  { provider: "duckduckgo-web", modelId: "mistral-small-2603", displayName: "Mistral Small 4", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "duckduckgo-web", tos: "avoid" },
  { provider: "duckduckgo-web", modelId: "tinfoil/gpt-oss-120b", displayName: "gpt-oss 120B", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "duckduckgo-web", tos: "avoid" },
  { provider: "duckduckgo-web", modelId: "tinfoil/gemma4-31b", displayName: "Gemma 4 31B", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "duckduckgo-web", tos: "avoid" },
  // evidence: public-page https://docs.fireworks.ai/faq-new/billing-pricing/how-does-billing-and-credit-usage-work (2026-11-27)
  // “Add a valid payment method and billing address, then purchase credits.”
  { provider: "fireworks", modelId: "deepseek-v4-flash", displayName: "DeepSeek V4 Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "fireworks", tos: "avoid" },
  { provider: "fireworks", modelId: "deepseek-v4-pro", displayName: "DeepSeek V4 Pro", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "fireworks", tos: "avoid" },
  { provider: "fireworks", modelId: "glm-5p1", displayName: "GLM 5.1", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "fireworks", tos: "avoid" },
  { provider: "fireworks", modelId: "gpt-oss-120b", displayName: "OpenAI gpt-oss-120b", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "fireworks", tos: "avoid" },
  { provider: "fireworks", modelId: "gpt-oss-20b", displayName: "OpenAI gpt-oss-20b", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "fireworks", tos: "avoid" },
  { provider: "fireworks", modelId: "kimi-k2p5", displayName: "Kimi K2.5", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "fireworks", tos: "avoid" },
  { provider: "fireworks", modelId: "kimi-k2p6", displayName: "Kimi K2.6", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "fireworks", tos: "avoid" },
  { provider: "fireworks", modelId: "minimax-m2p5", displayName: "MiniMax M2.5", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "fireworks", tos: "avoid" },
  { provider: "fireworks", modelId: "minimax-m2p7", displayName: "MiniMax M2.7", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "fireworks", tos: "avoid" },
  { provider: "fireworks", modelId: "qwen3p6-plus", displayName: "Qwen3.6 Plus", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "fireworks", tos: "avoid" },
  // evidence: public-page https://friendli.ai/docs/guides/suite/credits.md (2026-12-02)
  // “Purchase credits ($10 minimum) to continue using the platform.”
  { provider: "friendliai", modelId: "meta-llama-3.1-70b-instruct", displayName: "meta-llama-3.1-70b-instruct", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "friendliai", tos: "avoid" },
  { provider: "friendliai", modelId: "meta-llama-3.1-8b-instruct", displayName: "meta-llama-3.1-8b-instruct", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "friendliai", tos: "avoid" },
  // evidence: public-page https://ai.google.dev/gemini-api/docs/rate-limits (2026-08-18) — the per-model
  // free-tier table was removed on 2025-12-23; the page now only says limits "can be viewed in Google AI
  // Studio" and are "applied per project". No published token/RPD figure ⇒ recurring-uncapped (listed,
  // never summed). Re-verify if Google republishes a table.
  { provider: "gemini", modelId: "gemini-2.5-flash", displayName: "Gemini 2.5 Flash", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "gemini-free", tos: "caution" },
  { provider: "gemini", modelId: "gemini-2.5-flash-lite", displayName: "Gemini 2.5 Flash-Lite", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "gemini-free", tos: "caution" },
  { provider: "gemini", modelId: "gemini-3-flash-preview", displayName: "Gemini 3 Flash Preview", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "gemini-free", tos: "caution" },
  { provider: "gemini", modelId: "gemini-3.1-flash-lite", displayName: "Gemini 3.1 Flash-Lite", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "gemini-free", tos: "caution" },
  // evidence: public-page https://docs.bigmodel.cn/cn/coding-plan/overview.md (2026-11-27)
  // “所有套餐均支持 **GLM-5.4**、GLM-5.3、GLM-5.3-Flash。”
  // Free Flash pricing applies to the standard API. Reconcile those routes under bigmodel in W12.
  { provider: "glm-cn", modelId: "glm-4-flash", displayName: "GLM-4-Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "glm-cn", tos: "ok" },
  { provider: "glm-cn", modelId: "glm-4.7-flash", displayName: "GLM-4.7-Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "glm-cn", tos: "ok" },
  // evidence: public-page https://console.groq.com/docs/rate-limits.md (2026-11-23) — "| openai/gpt-oss-120b | 30 |
  // 1K | 8K | 200K |" … "| qwen/qwen3.8-27b | 30 | 1K | 8K | 200K |": 200K TPD per model for the four live models
  // below. 200K × 30 = 6M per model; the cap is per model, so each row counts on its own (poolKey null).
  // https://console.groq.com/docs/deprecations.md (2026-11-23) — "qwen/qwen3.6-27b | 09/14/26 | qwen/qwen3.8-27b"
  // ⇒ discontinued. hardStopGuaranteed: same rate-limits page — "When you exceed rate limits, our API returns a 429
  // Too Many Requests"; https://console.groq.com/docs/billing-faqs — the Free tier has no payment method on file.
  // Retired earlier (deprecations): llama-4-scout and qwen3-32b (2026-07-17), llama-3.3-70b-versatile (2026-08-16)
  // — deliberately absent below.
  { provider: "groq", modelId: "openai/gpt-oss-120b", displayName: "GPT-OSS 120B", monthlyTokens: 6000000, creditTokens: 0, freeType: "recurring-daily", poolKey: null, tos: "caution", hardStopGuaranteed: true },
  { provider: "groq", modelId: "openai/gpt-oss-20b", displayName: "GPT-OSS 20B", monthlyTokens: 6000000, creditTokens: 0, freeType: "recurring-daily", poolKey: null, tos: "caution", hardStopGuaranteed: true },
  { provider: "groq", modelId: "openai/gpt-oss-safeguard-20b", displayName: "GPT-OSS Safeguard 20B", monthlyTokens: 6000000, creditTokens: 0, freeType: "recurring-daily", poolKey: null, tos: "caution", hardStopGuaranteed: true },
  { provider: "groq", modelId: "qwen/qwen3.6-27b", displayName: "Qwen3.6 27B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: null, tos: "caution", hardStopGuaranteed: true },
  { provider: "groq", modelId: "qwen/qwen3.8-27b", displayName: "Qwen3.8 27B", monthlyTokens: 6000000, creditTokens: 0, freeType: "recurring-daily", poolKey: null, tos: "caution", hardStopGuaranteed: true },
  // evidence: same page as huggingchat (2026-11-23) — "Free users can use Inference Providers by purchasing
  // credits, or by upgrading to PRO". Retired on 2026-11-23 (reason paid-only).
  { provider: "huggingface", modelId: "meta-llama/llama-3.1-8b-instruct", displayName: "Llama 3.1 8B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "huggingface", tos: "caution" },
  { provider: "huggingface", modelId: "meta-llama/llama-3.2-11b-instruct", displayName: "Llama 3.2 11B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "huggingface", tos: "caution" },
  { provider: "huggingface", modelId: "mistralai/mistral-7b-instruct", displayName: "Mistral 7B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "huggingface", tos: "caution" },
  { provider: "huggingface", modelId: "google/gemma-2-9b-it", displayName: "Gemma 2 9B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "huggingface", tos: "caution" },
  { provider: "huggingface", modelId: "Qwen/Qwen2.5-7B-Instruct", displayName: "Qwen 2.5 7B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "huggingface", tos: "caution" },
  { provider: "huggingface", modelId: "deepseek-ai/DeepSeek-V3", displayName: "DeepSeek V3", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "huggingface", tos: "caution" },
  // evidence: public-page https://www.hyperbolic.ai/docs/inference/overview (2026-11-27)
  // “Personal accounts on the Free Tier can’t use inference. To upgrade, make a one-time deposit of $5 or more.”
  // The phone-verification credit is usable only after upgrading a personal account to Pro.
  { provider: "hyperbolic", modelId: "Qwen/QwQ-32B", displayName: "QwQ 32B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "hyperbolic", tos: "ok" },
  { provider: "hyperbolic", modelId: "deepseek-ai/DeepSeek-R1", displayName: "DeepSeek R1", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "hyperbolic", tos: "ok" },
  { provider: "hyperbolic", modelId: "deepseek-ai/DeepSeek-V3", displayName: "DeepSeek V3", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "hyperbolic", tos: "ok" },
  { provider: "hyperbolic", modelId: "meta-llama/Llama-3.3-70B-Instruct", displayName: "Llama 3.3 70B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "hyperbolic", tos: "ok" },
  { provider: "hyperbolic", modelId: "meta-llama/Llama-3.2-3B-Instruct", displayName: "Llama 3.2 3B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "hyperbolic", tos: "ok" },
  { provider: "hyperbolic", modelId: "Qwen/Qwen2.5-72B-Instruct", displayName: "Qwen 2.5 72B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "hyperbolic", tos: "ok" },
  { provider: "hyperbolic", modelId: "Qwen/Qwen2.5-Coder-32B-Instruct", displayName: "Qwen 2.5 Coder 32B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "hyperbolic", tos: "ok" },
  { provider: "hyperbolic", modelId: "NousResearch/Hermes-3-Llama-3.1-70B", displayName: "Hermes 3 70B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "hyperbolic", tos: "ok" },
  // evidence: public-page https://www.xfyun.cn/doc/spark/HTTP%E8%B0%83%E7%94%A8%E6%96%87%E6%A1%A3.html (2026-12-04).
  // The OpenAI-compatible API requires APIPassword. Model lite is free; generalv3.5 was the Max plan.
  { provider: "iflytek", modelId: "generalv3.5", displayName: "General V3.5", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "iflytek", tos: "avoid" },
  { provider: "iflytek", modelId: "lite", displayName: "Spark Lite", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "iflytek", tos: "avoid" },
  // evidence: api-public https://api.inference.net/v1/models (2026-12-02)
  // All 72 returned models list positive input and output prices. The former IDs are absent.
  { provider: "inference-net", modelId: "meta-llama/Llama-3.3-70B-Instruct", displayName: "meta-llama/Llama-3.3-70B-Instruct", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "inference-net", tos: "caution" },
  { provider: "inference-net", modelId: "deepseek-ai/DeepSeek-R1", displayName: "deepseek-ai/DeepSeek-R1", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "inference-net", tos: "caution" },
  { provider: "inference-net", modelId: "Qwen/Qwen2.5-72B-Instruct", displayName: "Qwen/Qwen2.5-72B-Instruct", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "inference-net", tos: "caution" },
  // evidence: public-page https://kiro.dev/pricing/ (2026-11-23) — "KIRO FREE $0 per month 50 credits" (credits,
  // not tokens; 25K is the token estimate). tos: avoid, so it never feeds the real figure.
  { provider: "kiro", modelId: "claude-sonnet-4.5", displayName: "Claude Sonnet 4.5", monthlyTokens: 25000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "kiro", tos: "avoid" },
  { provider: "kiro", modelId: "claude-haiku-4.5", displayName: "Claude Haiku 4.5", monthlyTokens: 25000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "kiro", tos: "avoid" },
  { provider: "kiro", modelId: "deepseek-3.2", displayName: "DeepSeek V3.2", monthlyTokens: 25000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "kiro", tos: "avoid" },
  { provider: "kiro", modelId: "minimax-m2.5", displayName: "MiniMax M2.5", monthlyTokens: 25000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "kiro", tos: "avoid" },
  { provider: "kiro", modelId: "minimax-m2.1", displayName: "MiniMax M2.1", monthlyTokens: 25000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "kiro", tos: "avoid" },
  { provider: "kiro", modelId: "glm-5", displayName: "GLM-5", monthlyTokens: 25000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "kiro", tos: "avoid" },
  { provider: "kiro", modelId: "qwen3-coder-next", displayName: "Qwen3 Coder Next", monthlyTokens: 25000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "kiro", tos: "avoid" },
  // evidence: public-page https://longcat.chat/platform/docs/change-log (2026-11-27)
  // “API Pay-As-You-Go : Top up your balance and get charged based on actual Token consumption.”
  { provider: "longcat", modelId: "LongCat-2.0", displayName: "LongCat-2.0", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "longcat-free", tos: "caution" },
  // evidence: public-page https://docs.mistral.ai/admin/billing-usage/usage-limits (2026-11-23) — "Free mode
  // includes a monthly usage budget for trying Vibe and Studio. It doesn't include API access. Creating API keys
  // and using the API require billing activation and pay-as-you-go." Retired on 2026-11-23 (owner decision
  // 2026-11-21: retire now; reopen only if a dated console check shows an API allowance). The 1B/month the
  // console showed on 2026-09-02 lives in freeModelCatalog.retired.data.ts.
  { provider: "mistral", modelId: "mistral-large-latest", displayName: "Mistral Large 3", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "mistral", tos: "caution" },
  { provider: "mistral", modelId: "mistral-medium-3-5", displayName: "Mistral Medium 3.5", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "mistral", tos: "caution" },
  { provider: "mistral", modelId: "mistral-small-latest", displayName: "Mistral Small 4", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "mistral", tos: "caution" },
  { provider: "mistral", modelId: "devstral-latest", displayName: "Devstral 2", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "mistral", tos: "caution" },
  { provider: "mistral", modelId: "codestral-latest", displayName: "Codestral", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "mistral", tos: "caution" },
  // evidence: public-page https://www.modelscope.cn/docs/model-service/API-Inference/limits.md and
  // https://www.modelscope.cn/docs/magicube/intro.md (2026-11-23) — calls are paid with 魔粒: "注册并登录 200 魔粒/日"
  // + "绑定阿里云账号 50 魔粒/日", "主流模型（1 魔粒/次）" ⇒ ~250 calls/day ⇒ 250 × 800 × 30 = 6M/month, one balance
  // per account (single pool; 3M if these models are billed as 旗舰 at 2 魔粒/次 — the docs do not say).
  // eligibilityGate: "要求您的ModelScope账号必须首先绑定阿里云账号 … 对应云账号需已通过实名认证后，才可正常使用
  // API-Inference" (Alibaba Cloud binding + mainland real-name verification). The docs also call the product
  // "非商业化，非盈利" — hence tos: caution.
  { provider: "modelscope", modelId: "Qwen/Qwen3.5-397B-A17B", displayName: "Qwen3.5 397B A17B (ModelScope)", monthlyTokens: 6000000, creditTokens: 0, freeType: "recurring-daily", poolKey: "modelscope-free", tos: "caution", eligibilityGate: "regional-identity" },
  { provider: "modelscope", modelId: "deepseek-ai/DeepSeek-V4-Pro", displayName: "DeepSeek V4 Pro (ModelScope)", monthlyTokens: 6000000, creditTokens: 0, freeType: "recurring-daily", poolKey: "modelscope-free", tos: "caution", eligibilityGate: "regional-identity" },
  { provider: "monsterapi", modelId: "llama-3-8b-fuse", displayName: "Llama 3 8B Fuse", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "monsterapi", tos: "ambiguous" },
  // evidence: public-page https://morphllm.com/pricing (2026-11-23) — "200 req free every month" ⇒ 200 × 800 =
  // 160K, one pool, in requests. The "First top-up +$ 5 free" bonus is a deposit bonus, not a quota.
  { provider: "morph", modelId: "morph-v3-large", displayName: "morph-v3-large", monthlyTokens: 160000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "morph", tos: "ok" },
  { provider: "morph", modelId: "morph-v3-fast", displayName: "morph-v3-fast", monthlyTokens: 160000, creditTokens: 0, freeType: "recurring-monthly", poolKey: "morph", tos: "ok" },
  // evidence: public-page https://docs.tokenfactory.nebius.com/other-capabilities/billing-new.md (2026-11-27)
  // “Setting up a billing account requires a bank card.”
  { provider: "nebius", modelId: "meta-llama/Llama-3.3-70B-Instruct", displayName: "Llama 3.3 70B Instruct", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "nebius", tos: "caution" },
  // evidence: public-page https://docs.nlpcloud.com/#chatbot (2026-12-04) lists chatdolphin.
  // https://nlpcloud.com/ describes limited throughput on the Free plan; new signups are waitlisted.
  { provider: "nlpcloud", modelId: "chatdolphin", displayName: "ChatDolphin", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "nlpcloud", tos: "avoid" },
  // evidence: public-page https://portal.nousresearch.com/compare (2026-12-04).
  // Portal API keys use pay-as-you-go credits separately from the free Hermes plan.
  // evidence: public-page https://novita.ai/referral (2026-11-27)
  // “Give $10, Earn $10 In LLM API credits”
  // The referral credit is in USD; the former Llama model ID is absent from the public model list.
  // evidence: public-page https://docs.nscale.com/docs/manage/credit.md (2026-11-27)
  // “To use the Nscale services, you'll need to purchase credits.”
  { provider: "nscale", modelId: "moonshotai/Kimi-K2.5", displayName: "moonshotai/Kimi-K2.5", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "nscale", tos: "caution" },
  { provider: "nscale", modelId: "Qwen/Qwen3-235B-A22B-Instruct-2507", displayName: "Qwen/Qwen3-235B-A22B-Instruct-2507", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "nscale", tos: "caution" },
  { provider: "nscale", modelId: "openai/gpt-oss-120b", displayName: "openai/gpt-oss-120b", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "nscale", tos: "caution" },
  { provider: "nscale", modelId: "openai/gpt-oss-20b", displayName: "openai/gpt-oss-20b", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "nscale", tos: "caution" },
  { provider: "nscale", modelId: "meta-llama/Llama-4-Scout-17B-16E-Instruct", displayName: "meta-llama/Llama-4-Scout-17B-16E-Instruct", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "nscale", tos: "caution" },
  { provider: "nscale", modelId: "meta-llama/Llama-3.3-70B-Instruct", displayName: "meta-llama/Llama-3.3-70B-Instruct", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "nscale", tos: "caution" },
  // evidence: api-public https://integrate.api.nvidia.com/v1/models (2026-12-04)
  // lists Nemotron and omits Gemma 4 31B and GPT OSS 20B. The Gemma model page confirms deprecation.
  // https://docs.api.nvidia.com/nim/docs/product documents free Developer Program prototyping access.
  // https://build.nvidia.com/nvidia/nemotron-3.5-super-vl-120b-a12b/modelcard links the API Trial Terms.
  // The hosted Nemotron offer has no published expiry or token allowance. Section 3.3 permits model improvement.
  { provider: "nvidia", modelId: "google/gemma-4-31b-it", displayName: "Gemma 4 31B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "nvidia", tos: "caution" },
  { provider: "nvidia", modelId: "nvidia/nemotron-3.5-super-vl-120b-a12b", displayName: "Nemotron 3.5 Super VL 120B A12B", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "nvidia", tos: "caution", trainsOnPrompts: true },
  { provider: "nvidia", modelId: "openai/gpt-oss-20b", displayName: "GPT OSS 20B", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "nvidia", tos: "caution", trainsOnPrompts: true },
  // OpenCode's free-tier chat offers require its own client (checked 2026-10-27):
  // https://opencode.ai/v2/docs/console/models/#endpoints
  // Public zero prices do not grant generic proxy eligibility. Keep the provider
  // available for manual/paid use, but do not count these offers as free access.
  // evidence: public-page https://openrouter.ai/docs/api_reference/limits.md (2026-11-27):
  // "| Less than 10 | 20 | 50 |" ⇒ 50 requests/day × 800 × 30 = 1.2M per account, shared by all :free variants.
  // api-public https://openrouter.ai/api/v1/models lists the :free chat IDs below with "pricing":{"prompt":"0","completion":"0"}.
  // The optional top-up tier is tracked in FREE_TIER_BOOSTS["openrouter-free"].
  { provider: "openrouter", modelId: "google/gemma-4-31b-it:free", displayName: "Gemma 4 31B (free)", monthlyTokens: 1200000, creditTokens: 0, freeType: "recurring-daily", poolKey: "openrouter-free", tos: "caution" },
  { provider: "openrouter", modelId: "baidu/ernie-5.5-flash-preview:free", displayName: "Baidu: ERNIE-5.5-Flash-Preview (free)", monthlyTokens: 1200000, creditTokens: 0, freeType: "recurring-daily", poolKey: "openrouter-free", tos: "caution" },
  { provider: "openrouter", modelId: "google/gemma-4-26b-a4b-it:free", displayName: "Google: Gemma 4 26B A4B (free)", monthlyTokens: 1200000, creditTokens: 0, freeType: "recurring-daily", poolKey: "openrouter-free", tos: "caution" },
  { provider: "openrouter", modelId: "liquid/lfm-3-1.7b:free", displayName: "LiquidAI: LFM3-1.7B (free)", monthlyTokens: 1200000, creditTokens: 0, freeType: "recurring-daily", poolKey: "openrouter-free", tos: "caution" },
  { provider: "openrouter", modelId: "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", displayName: "NVIDIA: Nemotron 3 Nano Omni (free)", monthlyTokens: 1200000, creditTokens: 0, freeType: "recurring-daily", poolKey: "openrouter-free", tos: "caution" },
  { provider: "openrouter", modelId: "nvidia/nemotron-3-ultra-550b-a55b:free", displayName: "NVIDIA: Nemotron 3 Ultra (free)", monthlyTokens: 1200000, creditTokens: 0, freeType: "recurring-daily", poolKey: "openrouter-free", tos: "caution" },
  { provider: "openrouter", modelId: "nvidia/nemotron-3.5-lightning:free", displayName: "NVIDIA: Nemotron 3.5 Lightning (free)", monthlyTokens: 1200000, creditTokens: 0, freeType: "recurring-daily", poolKey: "openrouter-free", tos: "caution" },
  { provider: "openrouter", modelId: "nvidia/nemotron-3.5-super-vl:free", displayName: "NVIDIA: Nemotron 3.5 Super VL (free)", monthlyTokens: 1200000, creditTokens: 0, freeType: "recurring-daily", poolKey: "openrouter-free", tos: "caution" },
  { provider: "openrouter", modelId: "particle-ai/particle-1:free", displayName: "Particle AI: Particle-1 (free)", monthlyTokens: 1200000, creditTokens: 0, freeType: "recurring-daily", poolKey: "openrouter-free", tos: "caution" },
  { provider: "openrouter", modelId: "recursive/flint-v1.0:free", displayName: "Recursive: Flint (free)", monthlyTokens: 1200000, creditTokens: 0, freeType: "recurring-daily", poolKey: "openrouter-free", tos: "caution" },
  { provider: "openrouter", modelId: "auto", displayName: "Auto (Best Available)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "openrouter-free", tos: "caution" },
  { provider: "openrouter", modelId: "stealth/ox-alpha", displayName: "Stealth Ox Alpha (free)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "openrouter-free", tos: "caution" },
  { provider: "openrouter", modelId: "liquid/lfm-2.5-2.6b:free", displayName: "LiquidAI: LFM2.5-2.6B (free)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "openrouter-free", tos: "caution" },
  // evidence: public-page https://gen.pollinations.ai/docs (2026-12-02)
  // “Use a secret key from enter.pollinations.ai for generation requests.”
  { provider: "pollinations", modelId: "openai", displayName: "OpenAI (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "openai-fast", displayName: "OpenAI Fast (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "openai-large", displayName: "OpenAI Large (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "qwen-coder", displayName: "Qwen Coder (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "mistral", displayName: "Mistral (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "gemini", displayName: "Gemini (Pollinations) — requires API key", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: null, tos: "caution" },
  { provider: "pollinations", modelId: "gemini-flash-lite-3.1", displayName: "Gemini Flash Lite 3.1 (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "gemini-fast", displayName: "Gemini Fast (Pollinations) — requires API key", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: null, tos: "caution" },
  { provider: "pollinations", modelId: "deepseek", displayName: "DeepSeek (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "grok", displayName: "Grok (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "grok-large", displayName: "Grok Large (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "gemini-search", displayName: "Gemini Search (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "midijourney", displayName: "Midijourney (Pollinations) — requires API key", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: null, tos: "caution" },
  { provider: "pollinations", modelId: "midijourney-large", displayName: "Midijourney Large (Pollinations) — requires API key", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: null, tos: "caution" },
  { provider: "pollinations", modelId: "claude-fast", displayName: "Claude Fast (Pollinations) — requires API key", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: null, tos: "caution" },
  { provider: "pollinations", modelId: "claude", displayName: "Claude (Pollinations) — requires API key", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: null, tos: "caution" },
  { provider: "pollinations", modelId: "claude-large", displayName: "Claude Large (Pollinations) — requires API key", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: null, tos: "caution" },
  { provider: "pollinations", modelId: "perplexity-fast", displayName: "Perplexity Fast (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "perplexity-reasoning", displayName: "Perplexity Reasoning (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "kimi", displayName: "Kimi (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "gemini-large", displayName: "Gemini Large (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "nova-fast", displayName: "Nova Fast (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "nova", displayName: "Nova (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "glm", displayName: "GLM (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "minimax", displayName: "MiniMax (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "mistral-large", displayName: "Mistral Large (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "polly", displayName: "Polly (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "qwen-coder-large", displayName: "Qwen Coder Large (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "qwen-large", displayName: "Qwen Large (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "qwen-vision", displayName: "Qwen Vision (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  { provider: "pollinations", modelId: "qwen-safety", displayName: "Qwen Safety (Pollinations)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "pollinations", tos: "caution" },
  // evidence: https://predibase.com/pricing (2026-11-23) redirects to rubrik.com/products/rubrik-agent-cloud — the
  // product is gone. Retired on 2026-11-23 (no recurring quota, so no ledger row).
  { provider: "predibase", modelId: "llama-3.3-70b", displayName: "llama-3.3-70b", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "predibase", tos: "caution" },
  // evidence: public-page https://platform.publicai.co/models (2026-12-04) lists Apertus and
  // Qwen SEA-LION below, with usage prices, and omits Olmo 3 32B Think.
  // https://platform.publicai.co/plans lists $2 in starter credit and a 100 RPM cap per Free key.
  { provider: "publicai", modelId: "swiss-ai/apertus-70b-instruct", displayName: "swiss-ai/apertus-70b-instruct", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "publicai", tos: "caution" },
  { provider: "publicai", modelId: "aisingapore/Qwen-SEA-LION-v4-32B-IT", displayName: "aisingapore/Qwen-SEA-LION-v4-32B-IT", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "publicai", tos: "caution" },
  { provider: "publicai", modelId: "allenai/Olmo-3-32B-Think", displayName: "allenai/Olmo-3-32B-Think", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "publicai", tos: "caution" },
  // evidence: public-page https://docs.qoder.com/account/pricing.md (2026-11-27)
  // “Eligible new users can receive a free 14-day Pro Trial with 300 Credits.”
  // The trial is for the Qoder client. Only the registered ID confirmed by the current model selector is kept.
  // https://docs.qoder.com/qoder/model-selector.md
  { provider: "qoder", modelId: "deepseek-v4-pro", displayName: "DeepSeek-V4-Pro", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "qoder", tos: "caution", gates: ["new-accounts-only"] },
  // evidence: public-page https://docs.reka.ai/resources/faqs (2026-12-02)
  // “Add credits to your account before making requests.”
  { provider: "reka", modelId: "reka-flash-3", displayName: "Reka Flash 3", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "reka", tos: "caution" },
  { provider: "reka", modelId: "reka-edge-2603", displayName: "Reka Edge 2603", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "reka", tos: "caution" },
  // evidence: public-page https://docs.sambanova.ai/docs/en/models/rate-limits (2026-11-23) — "Free Tier : Applied
  // when there is no payment method linked with your account" · "OpenAI gpt-oss-120b 20 20 200000 Google
  // gemma-4-31B-it 20 20 200000" (RPM, RPD, TPD). 20 requests/day × 800 × 30 = 480K per account, one pool, in
  // requests (the TPD column is never reached at 20 RPD). https://docs.sambanova.ai/docs/en/models/deprecations
  // (2026-11-23): DeepSeek-V3.1 and DeepSeek-V3.2 left on 11/3/2026, Meta-Llama-3.3-70B-Instruct on 11/17/2026 ⇒
  // discontinued. Contradictory official pages: https://cloud.sambanova.ai/plans (2026-11-23) says "Add a payment
  // method and purchase credits to run your first requests", so the pool is an upper bound.
  { provider: "sambanova", modelId: "DeepSeek-V3.2", displayName: "DeepSeek-V3.2", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "sambanova", tos: "caution" },
  { provider: "sambanova", modelId: "Meta-Llama-3.3-70B-Instruct", displayName: "Meta-Llama-3.3-70B-Instruct", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "sambanova", tos: "caution" },
  { provider: "sambanova", modelId: "gpt-oss-120b", displayName: "gpt-oss-120b", monthlyTokens: 480000, creditTokens: 0, freeType: "recurring-daily", poolKey: "sambanova", tos: "caution" },
  { provider: "sambanova", modelId: "DeepSeek-V3.1", displayName: "DeepSeek-V3.1", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "sambanova", tos: "caution" },
  { provider: "sambanova", modelId: "gemma-4-31B-it", displayName: "gemma-4-31B-it", monthlyTokens: 480000, creditTokens: 0, freeType: "recurring-daily", poolKey: "sambanova", tos: "caution" },
  // evidence: public-page https://www.scaleway.com/en/generative-apis-signup/ (2026-11-27)
  // “Every new customer gets 1,000,000 free tokens—start paying only from the 1,000,001st token.”
  // A payment method (card or SEPA) is required; the allowance is shared and usage above it is billed.
  // https://www.scaleway.com/en/docs/billing/how-to/add-payment-method/
  { provider: "scaleway", modelId: "qwen3-235b-a22b-instruct-2507", displayName: "Qwen3 235B A22B", monthlyTokens: 0, creditTokens: 1000000, freeType: "one-time-initial", poolKey: "scaleway", tos: "ok", gates: ["card"] },
  { provider: "scaleway", modelId: "mistral-small-3.2-24b-instruct-2506", displayName: "Mistral Small 3.2", monthlyTokens: 0, creditTokens: 1000000, freeType: "one-time-initial", poolKey: "scaleway", tos: "ok", gates: ["card"] },
  { provider: "scaleway", modelId: "gpt-oss-120b", displayName: "GPT-OSS 120B", monthlyTokens: 0, creditTokens: 1000000, freeType: "one-time-initial", poolKey: "scaleway", tos: "ok", gates: ["card"] },
  { provider: "sensenova", modelId: "sensechat", displayName: "SenseChat", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "sensenova", tos: "caution" },
  // #17028: Do not pre-label SiliconFlow paid flagship models as free. Evaluate only explicit
  // live provider evidence; a one-time signup credit does not mean a model is free.
  // evidence: public-page https://www.xfyun.cn/doc/spark/HTTP%E8%B0%83%E7%94%A8%E6%96%87%E6%A1%A3.html (2026-12-04).
  // Spark Lite is a free model on the authenticated API. Both Spark integrations use the same endpoint.
  { provider: "sparkdesk", modelId: "lite", displayName: "Spark Lite", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "sparkdesk", tos: "caution" },
  // evidence: public-page https://platform.stepfun.com/docs/zh/guides/pricing/details (2026-11-23) — pay-per-use
  // pricing only; step-1v is not on the price table. Retired on 2026-11-23 (no quota, so no ledger row).
  { provider: "stepfun", modelId: "step-1v", displayName: "Step 1V", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "stepfun", tos: "ok" },
  // Tencent hunyuan-pro retired 2026-06-22: cloud.tencent.com/document/product/1729/131925.
  // 2026-11-25 (#19385): uncloseai closed its public beta; upstream HTTP 401 "The public beta is
  // closed for now. This endpoint needs an API key, and key registration is closed".
  { provider: "uncloseai", modelId: "turboderp/Qwen3.8-27B-exl3", displayName: "Qwen3.8 27B exl3 (UncloseAI)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: null, tos: "caution" },
  // evidence: public-page https://cloud.google.com/vertex-ai/generative-ai/docs/start/express-mode/overview (2026-11-27)
  // “You don't need to provide billing information to sign up in the free tier.”
  // The separate Google Cloud $300 trial excludes Vertex for new signups or upgrades since 2026-11-16.
  // https://docs.cloud.google.com/free/docs/free-cloud-features#during
  { provider: "vertex", modelId: "gemini-3.1-pro-preview", displayName: "Gemini 3.1 Pro Preview (Vertex)", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "vertex", tos: "caution", gates: ["new-accounts-only"] },
  { provider: "vertex", modelId: "gemini-3.1-flash-lite", displayName: "Gemini 3.1 Flash Lite (Vertex)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "vertex", tos: "caution" },
  { provider: "vertex", modelId: "gemini-3-flash-preview", displayName: "Gemini 3 Flash Preview (Vertex)", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "vertex", tos: "caution", gates: ["new-accounts-only"] },
  { provider: "vertex", modelId: "gemini-3.7-flash", displayName: "Gemini 3.7 Flash (Vertex)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "vertex", tos: "caution" },
  { provider: "vertex", modelId: "gemini-3.6-flash", displayName: "Gemini 3.6 Flash (Vertex)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "vertex", tos: "caution" },
  { provider: "vertex", modelId: "gemini-3.5-flash", displayName: "Gemini 3.5 Flash (Vertex)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "vertex", tos: "caution" },
  { provider: "vertex", modelId: "gemini-3.5-flash-lite", displayName: "Gemini 3.5 Flash-Lite (Vertex)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "vertex", tos: "caution" },
  { provider: "vertex", modelId: "gemini-2.5-pro", displayName: "Gemini 2.5 Pro (Vertex)", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "vertex", tos: "caution", gates: ["new-accounts-only"] },
  { provider: "vertex", modelId: "gemini-2.5-flash", displayName: "Gemini 2.5 Flash (Vertex)", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "vertex", tos: "caution", gates: ["new-accounts-only"] },
  { provider: "vertex", modelId: "gemini-2.5-flash-lite", displayName: "Gemini 2.5 Flash-Lite (Vertex)", monthlyTokens: 0, creditTokens: 0, freeType: "one-time-initial", poolKey: "vertex", tos: "caution", gates: ["new-accounts-only"] },
  { provider: "vertex", modelId: "deepseek-ai/deepseek-v3.2-maas", displayName: "DeepSeek V3.2 (Vertex MaaS)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "vertex", tos: "caution" },
  { provider: "vertex", modelId: "deepseek-ai/deepseek-v3.1-maas", displayName: "DeepSeek V3.1 (Vertex MaaS)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "vertex", tos: "caution" },
  { provider: "vertex", modelId: "qwen/qwen3-next-80b-a3b-instruct-maas", displayName: "Qwen3 Next 80B Instruct (Vertex MaaS)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "vertex", tos: "caution" },
  { provider: "vertex", modelId: "zai-org/glm-5-maas", displayName: "GLM 5 (Vertex MaaS)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "vertex", tos: "caution" },
  { provider: "vertex", modelId: "claude-opus-4-7", displayName: "Claude Opus 4.7 (Vertex)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "vertex", tos: "caution" },
  { provider: "vertex", modelId: "claude-sonnet-4-6", displayName: "Claude Sonnet 4.6 (Vertex)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "vertex", tos: "caution" },
  { provider: "ovhcloud", modelId: "gpt-oss-120b", displayName: "GPT-OSS 120B (OVH anonymous)", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "ovhcloud-anon", tos: "ok" },
  { provider: "ovhcloud", modelId: "gpt-oss-20b", displayName: "GPT-OSS 20B (OVH anonymous)", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "ovhcloud-anon", tos: "ok" },
  { provider: "ovhcloud", modelId: "Qwen3.6-27B", displayName: "Qwen3.6 27B (OVH anonymous)", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "ovhcloud-anon", tos: "ok" },
  { provider: "ovhcloud", modelId: "Mistral-Small-3.2-24B-Instruct-2506", displayName: "Mistral Small 3.2 24B (OVH anonymous)", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "ovhcloud-anon", tos: "ok" },
  { provider: "ovhcloud", modelId: "Qwen2.5-VL-72B-Instruct", displayName: "Qwen2.5 VL 72B (OVH anonymous)", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "ovhcloud-anon", tos: "ok" },
  // evidence: public-page https://wiki.agnes-ai.com/en/docs/pricing.md (2026-12-02)
  // Zero price applies to default-user trials. Section 8.2 permits use of client data for training.
  // https://wiki.agnes-ai.com/en/docs/terms-of-service.md (2026-12-02)
  { provider: "agnes", modelId: "agnes-2.0-flash", displayName: "Agnes 2.0 Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agnes-free", tos: "caution", trainsOnPrompts: true },
  { provider: "agnes", modelId: "agnes-2.5-flash", displayName: "Agnes 2.5 Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agnes-free", tos: "caution", trainsOnPrompts: true },
  { provider: "agnes", modelId: "agnes-3.0-flash", displayName: "Agnes 3.0 Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agnes-free", tos: "caution", trainsOnPrompts: true },
  // evidence: public-page https://wiki.agnes-ai.cn/zh-Hans/docs/pricing.md (2026-12-02)
  // Zero price applies to default-user trials. Section 8.2 permits use of client data for training.
  // https://wiki.agnes-ai.cn/zh-Hans/docs/terms-of-service.md (2026-12-02)
  { provider: "agnes-cn", modelId: "agnes-2.0-flash", displayName: "Agnes 2.0 Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agnes-cn-free", tos: "caution", trainsOnPrompts: true },
  { provider: "agnes-cn", modelId: "agnes-2.5-flash", displayName: "Agnes 2.5 Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agnes-cn-free", tos: "caution", trainsOnPrompts: true },
  { provider: "agnes-cn", modelId: "agnes-3.0-flash", displayName: "Agnes 3.0 Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "agnes-cn-free", tos: "caution", trainsOnPrompts: true },
  // The standard API prices do not apply to the Coding Plan endpoint used by glm.
  { provider: "glm", modelId: "glm-4.7-flash", displayName: "GLM-4.7-Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "zhipu-flash-free", tos: "ok" },
  { provider: "glm", modelId: "glm-4.5-flash", displayName: "GLM-4.5-Flash", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "zhipu-flash-free", tos: "ok" },
  // evidence: api-public https://oai.aihorde.net/v1/models (2026-12-02)
  // The current volunteer worker feed replaces the three formerly listed IDs.
  { provider: "aihorde", modelId: "aphrodite/TheDrummer/Cydonia-24B-v4.3", displayName: "Cydonia 24B (AI Horde)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "aihorde-anon", tos: "ok" },
  { provider: "aihorde", modelId: "aphrodite/TheDrummer/Skyfall-31B-v4.2", displayName: "Skyfall 31B (AI Horde)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "aihorde-anon", tos: "ok" },
  { provider: "aihorde", modelId: "google/gemma-4-31b", displayName: "Gemma 4 31B (AI Horde)", monthlyTokens: 0, creditTokens: 0, freeType: "discontinued", poolKey: "aihorde-anon", tos: "ok" },
  { provider: "aihorde", modelId: "koboldcpp/Apertus-v1.5-8B", displayName: "Apertus v1.5 8B (AI Horde)", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "aihorde-anon", tos: "ok" },
  { provider: "aihorde", modelId: "koboldcpp/Llama-3.2-3B-Instruct-Q4_K_M", displayName: "Llama 3.2 3B Instruct (AI Horde)", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "aihorde-anon", tos: "ok" },
  { provider: "aihorde", modelId: "Qwen/Qwen3.8-Flash-Next", displayName: "Qwen3.8 Flash Next (AI Horde)", monthlyTokens: 0, creditTokens: 0, freeType: "keyless", poolKey: "aihorde-anon", tos: "ok" },
  // evidence: public-page https://docs.sea-lion.ai/guides/inferencing/api.md (2026-12-04).
  // "10 requests per minute per user." Current chat examples confirm Llama v3.5 70B R and Qwen v4.5 27B.
  // The full /v1/models feed requires an API key; keep the other three existing rows pending a feed check.
  { provider: "sealion", modelId: "aisingapore/Llama-SEA-LION-v3.5-70B-R", displayName: "Llama SEA-LION v3.5 70B R", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "sealion-free", tos: "ok" },
  { provider: "sealion", modelId: "aisingapore/Llama-SEA-LION-v3-70B-IT", displayName: "Llama SEA-LION v3 70B IT", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "sealion-free", tos: "ok" },
  { provider: "sealion", modelId: "aisingapore/Gemma-SEA-LION-v4-27B-IT", displayName: "Gemma SEA-LION v4 27B IT", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "sealion-free", tos: "ok" },
  { provider: "sealion", modelId: "aisingapore/Qwen-SEA-LION-v4.5-27B-IT", displayName: "Qwen SEA-LION v4.5 27B IT", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "sealion-free", tos: "ok" },
  { provider: "sealion", modelId: "aisingapore/Qwen-SEA-LION-v4-32B-IT", displayName: "Qwen SEA-LION v4 32B IT", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "sealion-free", tos: "ok" },

  // evidence: public-page https://docs.opentyphoon.ai/en/faq/ and api-public https://api.opentyphoon.ai/v1/models (2026-12-04).
  // The research API is free. https://opentyphoon.ai/tac grants rights to use inputs for "developing and training the Company's Artificial Intelligence models".
  { provider: "typhoon", modelId: "typhoon-v2.5-30b-a3b-instruct", displayName: "Typhoon v2.5 30B A3B Instruct", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "typhoon", tos: "caution", trainsOnPrompts: true },

  // evidence: public-page https://docs.z.ai/guides/overview/pricing.md (2026-12-05).
  // Free input and output on the standard API, with no published monthly token allowance.
  // https://docs.z.ai/legal-agreement/terms-of-use.md permits ML improvement using individual users'
  // non-personal content and requires explicit consent to use API customers' content for improvement.
  { provider: "zai", modelId: "glm-4.7-flash", displayName: "GLM 4.7 Flash", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "zai-flash-free", tos: "caution", trainsOnPrompts: true },
  { provider: "zai", modelId: "glm-4.5-flash", displayName: "GLM 4.5 Flash", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "zai-flash-free", tos: "caution", trainsOnPrompts: true },
  { provider: "zai", modelId: "glm-4.6v-flash", displayName: "GLM 4.6V Flash", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "zai-flash-free", tos: "caution", trainsOnPrompts: true },

  // evidence: public-page https://www.alibabacloud.com/help/en/model-studio/model-pricing and
  // https://www.alibabacloud.com/help/en/model-studio/new-free-quota (2026-12-07).
  // Singapore first activation, 90 days, separate grant for each listed model. Complete signup
  // requires a phone and payment method. PayPal may be available alongside cards.
  { provider: "alibaba", modelId: "qwen3.8-max", displayName: "Qwen 3.8 Max", monthlyTokens: 0, creditTokens: 1_000_000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["card", "region", "new-accounts-only", "phone"] },
  { provider: "alibaba", modelId: "qwen3.7-plus", displayName: "Qwen 3.7 Plus", monthlyTokens: 0, creditTokens: 1_000_000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["card", "region", "new-accounts-only", "phone"] },

  // evidence: public-page https://help.aliyun.com/zh/model-studio/model-pricing and
  // https://help.aliyun.com/zh/model-studio/new-free-quota (2026-12-07).
  // Beijing's real-name-verified first activation grants each listed allowance separately for 90 days.
  { provider: "alibaba-cn", modelId: "qwen3.8-max", displayName: "Qwen 3.8 Max", monthlyTokens: 0, creditTokens: 1_000_000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "region", "new-accounts-only"] },
  { provider: "alibaba-cn", modelId: "qwen3.7-plus", displayName: "Qwen 3.7 Plus", monthlyTokens: 0, creditTokens: 1_000_000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "region", "new-accounts-only"] },
  { provider: "alibaba-cn", modelId: "kimi-k2.7-code", displayName: "Kimi K2.7 Code", monthlyTokens: 0, creditTokens: 1_000_000, freeType: "one-time-initial", poolKey: null, tos: "caution", gates: ["kyc", "region", "new-accounts-only"] },

  // evidence: public-page https://developers.sber.ru/docs/ru/gigachat/tariffs/individual-tariffs (2026-12-07).
  // Divide each 12-month allowance by 12, rounding down. One pool per tier, no alias duplicates.
  // Lite's documented request IDs differ from the registry. Ultra requires the new API host.
  { provider: "gigachat", modelId: "GigaChat-2-Pro", displayName: "GigaChat 2 Pro", monthlyTokens: 3_333_333, creditTokens: 0, freeType: "recurring-monthly", poolKey: "gigachat-pro", tos: "caution", gates: ["phone", "region"] },
  { provider: "gigachat", modelId: "GigaChat-2-Max", displayName: "GigaChat 2 Max", monthlyTokens: 2_083_333, creditTokens: 0, freeType: "recurring-monthly", poolKey: "gigachat-max", tos: "caution", gates: ["phone", "region"] },

  // evidence: public-page https://docs.bigmodel.cn/cn/guide/start/pricing.md (2026-12-07).
  // Input and output are zero-priced for these exact IDs on the standard API. The limited-time
  // label is for cache storage. https://docs.bigmodel.cn/cn/terms/privacy-policy.md requires
  // a phone number and SMS verification for platform account registration.
  { provider: "bigmodel", modelId: "glm-4.7-flash", displayName: "GLM-4.7-Flash", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "bigmodel-flash-free", tos: "caution", gates: ["phone"] },
  { provider: "bigmodel", modelId: "glm-4-flash-250414", displayName: "GLM-4-Flash-250414", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "bigmodel-flash-free", tos: "caution", gates: ["phone"] },
  { provider: "bigmodel", modelId: "glm-z1-flash", displayName: "GLM-Z1-Flash", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "bigmodel-flash-free", tos: "caution", gates: ["phone"] },
  { provider: "bigmodel", modelId: "glm-4.6v-flash", displayName: "GLM-4.6V-Flash", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "bigmodel-flash-free", tos: "caution", gates: ["phone"] },
  { provider: "bigmodel", modelId: "glm-4v-flash", displayName: "GLM-4V-Flash", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "bigmodel-flash-free", tos: "caution", gates: ["phone"] },
  { provider: "bigmodel", modelId: "glm-4.1v-thinking-flash", displayName: "GLM-4.1V-Thinking-Flash", monthlyTokens: 0, creditTokens: 0, freeType: "recurring-uncapped", poolKey: "bigmodel-flash-free", tos: "caution", gates: ["phone"] },
];
