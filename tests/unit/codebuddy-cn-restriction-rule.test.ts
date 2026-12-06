// The CN CodeBuddy family must carry the restriction rule in the provider rule
// registry, like the international family does. Without it, CN 400 errors that
// lack `structuredError.code` miss the rule's scope and cooldown.
import test from "node:test";
import assert from "node:assert/strict";

import { providerRuleRegistry } from "../../open-sse/config/providerErrorRules.ts";

for (const id of ["codebuddy-cn", "cbcn", "codebuddy-intl"]) {
  test(`${id} registers the codebuddy-restriction rule`, () => {
    const ids = (providerRuleRegistry.get(id) ?? []).map((rule) => rule.id);
    assert.ok(ids.includes("codebuddy-restriction"), `${id} rules: ${ids.join(", ")}`);
  });
}
