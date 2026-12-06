import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  isCatalogFreeModel,
  isFreeModel,
  isModelFreeBadge,
  selectModelsForImport,
} from "../../src/shared/utils/freeModels.ts";
import { RETIRED_FREE_ROWS } from "../../open-sse/config/freeModelCatalog.ts";

// Official Ollama PAYG sources checked 2026-10-27/28 name these exact API IDs.
// gemma4:31b is bound by https://ollama.com/library/gemma4:31b-cloud.
// Ollama then ended the free tier for every account on 2026-11-09 (#19334), so the provider is
// out of the free catalog and a payload "free" flag has no documented tier to apply to.
const pricedCloudIds = [
  "deepseek-v4-pro",
  "kimi-k2.6",
  "minimax-m2.7",
  "nemotron-3-super",
  "gemma4:31b",
];

for (const id of pricedCloudIds) {
  test(`#17028 Ollama ${id} has no static grant and no free tier for live evidence (#19334)`, () => {
    const model = { id };
    assert.equal(isCatalogFreeModel("ollama-cloud", id), false);
    assert.equal(isFreeModel("ollama-cloud", model), false);
    assert.equal(isModelFreeBadge("ollama-cloud", model), false);
    assert.deepEqual(selectModelsForImport("ollama-cloud", [model], true).models, []);
    assert.deepEqual(selectModelsForImport("ollama-cloud", [model], false), {
      models: [model],
      freeFilterEmpty: false,
    });
    // With no free tier left, a payload free flag is ignored; contradictory prices stay vetoed.
    assert.equal(isFreeModel("ollama-cloud", { id, isFree: true }), false);
    assert.equal(isFreeModel("ollama-cloud", { id, isFree: true, pricing: { input: 1 } }), false);
  });
}

test("#17028 exact free offers have evidence while regional and account gaps remain debt", () => {
  const policy = JSON.parse(
    readFileSync(
      new URL("../../config/quality/free-catalog-evidence.json", import.meta.url),
      "utf8"
    )
  );
  const evidence = new Set(
    policy.evidence.map(
      (row: { provider: string; modelId: string }) => `${row.provider}/${row.modelId}`
    )
  );
  for (const key of ["gemini/gemini-2.5-flash", "gemini/gemini-2.5-flash-lite"]) {
    assert.ok(evidence.has(key), key);
    assert.equal(policy.debt.includes(key), false, key);
  }
  // https://docs.bigmodel.cn/cn/coding-plan/overview.md (2026-11-27): glm-4.5-flash left the
  // GLM China free offer, so its row and evidence record are gone.
  for (const key of [
    "glm-cn/glm-4.5-flash",
    // https://wiki.agnes-ai.com/en/docs/pricing.md (2026-12-02): trial pricing only.
    "agnes/agnes-2.5-flash",
    "agnes/agnes-3.0-flash",
    // https://wiki.agnes-ai.cn/zh-Hans/docs/pricing.md (2026-12-02): 2.5 Flash retired.
    "agnes-cn/agnes-2.5-flash",
  ]) {
    assert.equal(evidence.has(key), false, key);
    assert.equal(policy.debt.includes(key), false, key);
  }
  for (const [provider, modelId, reason] of [
    ["agnes", "agnes-2.5-flash", "id-retired"],
    ["agnes", "agnes-3.0-flash", "ended"],
    ["agnes-cn", "agnes-2.5-flash", "id-retired"],
  ]) {
    const retirement = RETIRED_FREE_ROWS.find(
      (row) => row.provider === provider && row.modelId === modelId
    );
    assert.equal(retirement?.reason, reason, `${provider}/${modelId}`);
    assert.match(retirement.evidence, /https:\/\/wiki\.agnes-ai\.(com|cn)\/\S+ \(2026-12-02\)/);
  }
  // Removed from the catalog with the end of Ollama's free tier (#19334): neither evidence nor debt.
  assert.equal(evidence.has("ollama-cloud/qwen3.5:397b"), false);
  assert.equal(policy.debt.includes("ollama-cloud/qwen3.5:397b"), false);
});
