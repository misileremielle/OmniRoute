/**
 * The catalog paid filter and the `auto/*` pool filter share one predicate:
 * a model stays listed only when its provider documents free models AND the
 * model itself qualifies as free.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { decideHidePaid } from "../../src/app/api/v1/models/catalogPaidFilter.ts";

describe("catalog decideHidePaid", () => {
  it("keeps a catalog-free model on a free-tier provider listed", () => {
    // https://developers.cloudflare.com/workers-ai/platform/pricing/ (2026-12-04)
    // documents a daily free allocation that covers GLM 4.7 Flash.
    assert.equal(decideHidePaid(true, "cloudflare-ai", "@cf/zai-org/glm-4.7-flash"), false);
  });

  it("hides a paid model even when the payload claims it is free", () => {
    assert.equal(decideHidePaid(true, "openai", "gpt-4o", undefined, true), true);
  });

  it("lists everything when the paid filter is off", () => {
    assert.equal(decideHidePaid(false, "openai", "gpt-4o", undefined, true), false);
  });

  it("lists a catalog-free model that STRICT still excludes without hard-stop proof", async () => {
    assert.equal(decideHidePaid(true, "cloudflare-ai", "@cf/zai-org/glm-4.7-flash"), false);
    const { classifyStrictZeroCostCandidate, findBudgetEntry } =
      await import("../../open-sse/services/autoCombo/strictZeroCostFilter.ts");
    const candidate = {
      provider: "cloudflare-ai",
      model: "@cf/zai-org/glm-4.7-flash",
      connectionId: "c1",
      allowedConnectionIds: ["c1"],
    };
    const verdict = classifyStrictZeroCostCandidate(
      candidate,
      findBudgetEntry(candidate),
      () => null,
      {
        minRemainingAllowance: 1,
        maxStateAgeMs: 180_000,
      }
    );
    assert.equal(verdict.outcome, "not-in-catalog");
  });
});
