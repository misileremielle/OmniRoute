// W14 free-offer expectations are based on provider sources reviewed on 2026-12-07.
import assert from "node:assert/strict";
import test from "node:test";

import { getProviderById } from "@/shared/constants/providers.ts";

// Upstream's cases for providers the fork removed are left out.
const E7_ON = [
  "ovhcloud",
  "kie",
  "bedrock",
  "codebuddy-intl",
  "workbuddy",
  "kilocode",
  "trae",
  "zed-hosted",
];

for (const id of E7_ON) {
  test(`${id} has a free offer with a dated note`, () => {
    const provider = getProviderById(id);
    assert.ok(provider, `${id} must be registered`);
    assert.equal(provider.hasFree, true);
    assert.match(provider.freeNote, /2026-12-07/);
  });
}

for (const id of ["codebuddy-intl", "workbuddy", "kilocode", "zed-hosted"]) {
  test(`${id} retains its OAuth subscription risk notice`, () => {
    const provider = getProviderById(id);
    assert.ok(provider, `${id} must be registered`);
    assert.equal(provider.subscriptionRisk, true);
    assert.equal(provider.riskNoticeVariant, "oauth");
  });
}
