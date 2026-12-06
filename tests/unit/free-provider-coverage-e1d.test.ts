import assert from "node:assert/strict";
import test from "node:test";

import { REGISTRY } from "@omniroute/open-sse/config/providerRegistry.ts";
import { isValidModel } from "@/shared/constants/models.ts";

import { assertCatalogWave, assertContributionsMatch } from "./_helpers/freeProviderWave.ts";
import { PROVIDER_EXPECTATIONS } from "./free-provider-coverage.expectations.ts";

// Upstream's W03c wave also covers api-airforce, navy and bluesminds; the fork removed them.
const WAVE = ["cloudflare-ai"];

test("W03c rows match the per-provider expectations", () => assertCatalogWave(WAVE));

test("W03c contributions match the sourced pools", () => {
  assertContributionsMatch(WAVE);
});

test("W03c free model IDs are routable and deprecated IDs leave the registry", () => {
  for (const id of WAVE) {
    const provider = REGISTRY[id];
    assert.ok(provider, id);
    for (const { modelId } of PROVIDER_EXPECTATIONS[id].live) {
      assert.ok(
        provider.models.some((model) => model.id === modelId),
        `${id}/${modelId}`
      );
      assert.ok(isValidModel(provider.alias ?? id, modelId), `${id}/${modelId}`);
    }
  }
  const cloudflare = REGISTRY["cloudflare-ai"];
  for (const modelId of PROVIDER_EXPECTATIONS["cloudflare-ai"].discontinued ?? []) {
    assert.ok(!cloudflare.models.some((model) => model.id === modelId), modelId);
  }
});
