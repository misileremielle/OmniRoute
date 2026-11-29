import test from "node:test";
import assert from "node:assert/strict";

const { keyTemplatePolicySchema } =
  await import("../../src/shared/validation/schemas/keyTemplates.ts");
const { createDefaultKeyTemplatePolicy } = await import("../../src/shared/types/keyTemplates.ts");

// The fork removed per-key dollar budgets. Templates saved before the removal carry
// `related.domainBudget` (null or a budget object); they must still load.
function legacyPolicy(domainBudget: unknown) {
  const policy = createDefaultKeyTemplatePolicy();
  return { ...policy, related: { ...policy.related, domainBudget } };
}

test("a template saved with a domain budget still parses, without the budget", () => {
  const parsed = keyTemplatePolicySchema.safeParse(
    legacyPolicy({
      dailyLimitUsd: 5,
      weeklyLimitUsd: 0,
      monthlyLimitUsd: 0,
      warningThreshold: 0.8,
      resetInterval: "daily",
      resetTime: "00:00",
    })
  );
  assert.equal(parsed.success, true);
  assert.equal("domainBudget" in parsed.data.related, false);
});

test("a template saved with domainBudget: null still parses", () => {
  const parsed = keyTemplatePolicySchema.safeParse(legacyPolicy(null));
  assert.equal(parsed.success, true);
  assert.equal("domainBudget" in parsed.data.related, false);
});

test("other unknown related fields are still rejected", () => {
  const policy = createDefaultKeyTemplatePolicy();
  const parsed = keyTemplatePolicySchema.safeParse({
    ...policy,
    related: { ...policy.related, somethingElse: 1 },
  });
  assert.equal(parsed.success, false);
});
