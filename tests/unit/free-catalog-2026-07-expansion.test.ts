import assert from "node:assert/strict";
import test from "node:test";

import {
  FREE_MODEL_BUDGETS,
  computeFreeModelTotals,
} from "@omniroute/open-sse/config/freeModelCatalog.ts";
import { REGISTRY } from "@omniroute/open-sse/config/providerRegistry.ts";
import { AI_PROVIDERS } from "@/shared/constants/providers.ts";

/**
 * 2026-07 expansion: providers whose free tier was documented upstream but never
 * mapped here. Each assertion pins a decision that is easy to silently undo.
 */

const byProvider = (id: string) => FREE_MODEL_BUDGETS.filter((m) => m.provider === id);

test("ovhcloud and aihorde are keyless (no API key required)", () => {
  for (const id of ["ovhcloud", "aihorde"]) {
    const rows = byProvider(id);
    assert.ok(rows.length > 0, `${id} must be in the free catalog`);
    // https://oai.aihorde.net/v1/models (2026-12-02): the worker feed dropped the old IDs.
    const live = rows.filter(({ freeType }) => freeType !== "discontinued");
    assert.ok(live.length > 0, `${id} has live offers`);
    assert.ok(
      live.every((m) => m.freeType === "keyless"),
      `${id} uses keyless access`
    );
  }
});

test("providers without a published TOKEN quota never inflate the headline", () => {
  // These historical offers had no published token quota, so the retired rows carry zero.
  for (const id of ["agnes", "glm", "glm-cn"]) {
    const rows = byProvider(id);
    assert.ok(rows.length > 0, `${id} must be in the free catalog`);
    assert.ok(
      rows.every((m) => m.monthlyTokens === 0 && m.creditTokens === 0),
      `${id} has no published token quota — it must not carry invented numbers`
    );
    assert.ok(
      rows.every((m) => m.freeType === "discontinued"),
      `${id} no longer advertises free access on its registered endpoint`
    );
  }
  // W12: the zero-priced Flash routes moved to BigModel's standard API, behind a phone check.
  const bigmodelFlash = byProvider("bigmodel");
  assert.equal(bigmodelFlash.length, 6);
  assert.ok(
    bigmodelFlash.every((m) => m.freeType === "recurring-uncapped" && m.gates?.includes("phone")),
    "bigmodel lists its zero-priced Flash routes behind a phone check"
  );

  const totals = computeFreeModelTotals();
  // https://wiki.agnes-ai.com/en/docs/pricing.md (2026-12-02): free pricing is for trials.
  assert.equal(totals.uncappedProviders.includes("agnes"), false);
  // The BigModel Flash prices apply to the phone-gated standard API.
  for (const id of ["glm", "glm-cn", "bigmodel"]) {
    assert.equal(totals.uncappedProviders.includes(id), false, id);
  }
});

test("new providers are routable and canonically registered", () => {
  for (const id of ["aihorde"]) {
    assert.ok(REGISTRY[id], `${id} must exist in the execution REGISTRY`);
    assert.ok(AI_PROVIDERS[id], `${id} must exist as a canonical provider`);
  }
  // aihorde reaches the volunteer queue with its documented anonymous key.
  assert.equal(REGISTRY.aihorde.anonymousApiKey, "0000000000");
  // The volunteer queue is minutes-slow; the default timeout would abort it.
  assert.equal(REGISTRY.aihorde.timeoutMs, 120_000);
});

test("every catalog provider id resolves to a canonical provider", () => {
  const unknown = [...new Set(FREE_MODEL_BUDGETS.map((m) => m.provider))].filter(
    (id) => !AI_PROVIDERS[id]
  );
  assert.deepEqual(
    unknown,
    [],
    `free catalog references providers that do not exist: ${unknown.join(", ")}`
  );
});
