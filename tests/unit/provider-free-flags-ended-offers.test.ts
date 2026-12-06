import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { getProviderById } from "../../src/shared/constants/providers.ts";

// Free-offer flags re-checked on the providers' own pages on 2026-11-23.
// Rule: hasFree is true when the provider offers some API access today without
// paying for usage (recurring quota, uncapped access or a signup credit, with or
// without a card). It is false when the free plan ended, the free access is for
// paying members only, the product is gone, or the id is a duplicate.
//
// Fork: upstream also pins providers the fork removed (config/fork-removed-providers.json);
// only the providers the fork keeps are checked here.

const ENDED = [
  "mistral",
  "huggingface",
  "arcee-ai",
  "ollama-cloud",
  "stepfun",
  "poolside",
  "amazon-q",
];

test("ended free offers are no longer flagged as free", () => {
  for (const id of ENDED) {
    assert.equal(getProviderById(id)?.hasFree, false, id);
  }
});

test("every provider that lost the flag says why, with the check date", () => {
  for (const id of ENDED) {
    const note = getProviderById(id)?.freeNote ?? "";
    assert.ok(note.length > 0, `${id} needs a freeNote with the reason`);
    assert.match(note, /20\d\d-\d\d-\d\d/, `${id} freeNote needs a date`);
    assert.doesNotMatch(note, /—/, `${id} freeNote uses plain punctuation`);
  }
  assert.match(getProviderById("amazon-q")?.freeNote ?? "", /2026-05-15/);
});

test("dead registry entries are deprecated", () => {
  const clarifai = getProviderById("clarifai");
  assert.equal(clarifai?.deprecated, true);
  assert.match(clarifai?.deprecationReason ?? "", /no longer resolves/i);
});

test("confirmed free offers name their payment or account requirements", () => {
  // https://www.scaleway.com/en/docs/billing/how-to/add-payment-method/ (2026-11-27).
  for (const id of ["cerebras", "scaleway"]) {
    assert.equal(getProviderById(id)?.hasFree, true, id);
    assert.match(getProviderById(id)?.freeNote ?? "", /card|payment method/i, id);
  }
  // https://docs.cloud.google.com/gemini-enterprise-agent-platform/models/start/express-mode/overview (2026-11-27).
  assert.equal(getProviderById("vertex")?.hasFree, true);
  assert.match(
    getProviderById("vertex")?.freeNote ?? "",
    /express mode.*90 days.*no billing information/i
  );
  // https://docs.tokenfactory.nebius.com/other-capabilities/billing-new.md (2026-11-27).
  assert.equal(getProviderById("nebius")?.hasFree, false);
  assert.match(getProviderById("nebius")?.freeNote ?? "", /bank card.*Builder Program/i);
});

test("ended trials are no longer promised", () => {
  assert.doesNotMatch(getProviderById("predibase")?.freeNote ?? "", /\$25 free trial/i);
});

// What the provider onboarding wizard shows: the en.json key wins, then
// apiHint || authHint || freeNote (providerOnboardingCatalog.ts).
const EN = JSON.parse(
  readFileSync(new URL("../../src/i18n/messages/en.json", import.meta.url), "utf8")
);
const DESC: Record<string, string> = EN.providers.onboardingProviderDescriptions;
const shown = (id: string) => {
  const p = getProviderById(id);
  return DESC[id] || p?.apiHint || p?.authHint || p?.freeNote || "";
};
const OLD_PROMISE: Record<string, RegExp> = {
  mistral: /Free Experiment tier/i,
  huggingface: /Free Inference API/i,
  predibase: /\$25 free trial/i,
  // Provider sources: free-provider-coverage.expectations.ts (E2, 2026-11-27).
  ai21: /3 months/i,
  deepinfra: /free signup/i,
  deepseek: /5M free tokens/i,
  fireworks: /free starter credits/i,
  hyperbolic: /\$1-5/i,
  longcat: /10M-token/i,
  novita: /\$0\.50 trial/i,
  nscale: /\$5 free credits/i,
  scaleway: /Llama 70B/i,
  vertex: /\$300/i,
};

test("the onboarding wizard stops promising ended offers", () => {
  for (const [id, old] of Object.entries(OLD_PROMISE)) {
    const p = getProviderById(id);
    for (const text of [shown(id), p?.apiHint ?? "", p?.authHint ?? ""]) {
      assert.doesNotMatch(text, old, id);
    }
  }
  assert.match(DESC.nebius, /card|payment method/i);
  assert.match(DESC.cerebras, /payment method/i);
});
