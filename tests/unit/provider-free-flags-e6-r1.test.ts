import assert from "node:assert/strict";
import test from "node:test";

import { getEligibleFreeOnboardingProviders } from "@/lib/providers/freeOnboarding.ts";
import { getProviderById } from "@/shared/constants/providers.ts";

// Upstream's cases for providers the fork removed are left out.
const E6_OFF = ["grokified"];
const R1_DEPRECATED = [
  "lambda-ai", // https://deeptalk.lambda.ai/ — checked 2026-12-07
  "yi", // https://api.lingyiwanwu.com/v1/models — checked 2026-12-07
];

for (const id of E6_OFF) {
  test(`${id} has no general free API offer and has a dated note`, () => {
    const provider = getProviderById(id);
    assert.ok(provider);
    assert.equal(provider.hasFree, false);
    assert.match(provider.freeNote, /2026-12-07/);
  });
}

for (const id of R1_DEPRECATED) {
  test(`${id} is deprecated and excluded from free onboarding`, () => {
    const provider = getProviderById(id);
    assert.ok(provider);
    assert.equal(provider.deprecated, true);
    assert.notEqual(provider.hasFree, true);
    assert.match(provider.deprecationReason, /20\d\d-\d\d-\d\d/);
    assert.equal(provider.riskNoticeVariant, "deprecated");
    assert.equal(provider.subscriptionRisk, true);
    assert.ok(
      !getEligibleFreeOnboardingProviders()
        .map((candidate) => candidate.id)
        .includes(id)
    );
  });
}

for (const id of ["runcrate"]) {
  test(`${id} still has a free offer`, () => {
    assert.equal(getProviderById(id)?.hasFree, true);
  });
}
