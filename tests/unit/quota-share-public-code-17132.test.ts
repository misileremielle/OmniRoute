import test from "node:test";
import assert from "node:assert/strict";
import { createErrorResult } from "../../open-sse/utils/error.ts";
import { isComboRequestScopedFailure } from "../../open-sse/services/combo/comboPredicates.ts";

test("the removed quota_share_blocked identifier is no longer public or request-scoped", async () => {
  // Quota share was removed: its 429 code is now an unknown internal identifier.
  const result = createErrorResult(429, "Try later", 60000, "quota_share_blocked");
  const body = await result.response.clone().json();
  assert.equal(body.error.code, "rate_limit_exceeded");
  assert.equal(JSON.stringify(body).includes("quota_share_blocked"), false);
  assert.equal(result.response.headers.get("retry-after"), "60");
  assert.equal(isComboRequestScopedFailure(result.response, body.error.message, body.error), false);
});

test("an unknown internal error identifier is still projected to the safe public 429 default", async () => {
  const result = createErrorResult(429, "Try later", 3000, "private_unrecognized_error_17132");
  const body = await result.response.json();
  assert.equal(result.errorCode, "private_unrecognized_error_17132");
  assert.equal(body.error.code, "rate_limit_exceeded");
  assert.equal(JSON.stringify(body).includes("private_unrecognized_error_17132"), false);
  assert.equal(result.response.headers.get("retry-after"), "3");
});

test("other 429 classifications and absent retry hints keep their existing public behavior", async () => {
  for (const code of [undefined, "rate_limit_exceeded", "quota_exhausted"]) {
    const result = createErrorResult(429, "Provider quota unavailable", null, code);
    const body = await result.response.json();
    assert.equal(result.status, 429);
    assert.equal(body.error.code, code ?? "rate_limit_exceeded");
    assert.equal(result.response.headers.get("retry-after"), null);
    assert.equal(
      isComboRequestScopedFailure(result.response, body.error.message, body.error),
      false
    );
  }
});
