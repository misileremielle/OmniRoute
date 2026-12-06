import assert from "node:assert/strict";
import test from "node:test";

import {
  FREE_MODEL_BUDGETS,
  grantsFreeAccess,
} from "@omniroute/open-sse/config/freeModelCatalog.ts";
import { REGISTRY } from "@omniroute/open-sse/config/providerRegistry.ts";
import { isValidModel } from "@/shared/constants/models.ts";

import {
  assertCatalogWave,
  assertContributionsMatch,
  providerContribution,
} from "./_helpers/freeProviderWave.ts";
import { PROVIDER_EXPECTATIONS } from "./free-provider-coverage.expectations.ts";

// Upstream's E1c wave also covers nara and xkiro; the fork removed both providers.
const WAVE = ["byteplus", "openrouter"];

test("E1c rows match the per-provider expectations", () => assertCatalogWave(WAVE));

test("E1c contributions separate signup credit and recurring pools", () => {
  assertContributionsMatch(WAVE);
  assert.equal(providerContribution(new Set(["openrouter"])).rowSumLive, 0);
});

test("all E1c free ids can be routed by their registered provider", () => {
  for (const id of WAVE) {
    const provider = REGISTRY[id];
    assert.ok(provider, id);
    const rows = FREE_MODEL_BUDGETS.filter(
      (row) => row.provider === id && grantsFreeAccess(row.freeType)
    );
    assert.equal(rows.length, PROVIDER_EXPECTATIONS[id].live.length, id);
    for (const row of rows) {
      assert.ok(
        provider.passthroughModels || provider.models.some((model) => model.id === row.modelId),
        `${id}/${row.modelId}`
      );
      assert.ok(isValidModel(provider.alias ?? id, row.modelId), `${id}/${row.modelId}`);
    }
  }
});
