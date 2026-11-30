import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const saved = Object.fromEntries(
  ["DATA_DIR", "REQUIRE_API_KEY", "OMNIROUTE_API_KEY", "ROUTER_API_KEY"].map((key) => [
    key,
    process.env[key],
  ])
);
const directory = mkdtempSync(join(tmpdir(), "omniroute-internal-auth-16593-"));
process.env.DATA_DIR = directory;
process.env.REQUIRE_API_KEY = "true";
delete process.env.OMNIROUTE_API_KEY;
delete process.env.ROUTER_API_KEY;

const core = await import("../../src/lib/db/core.ts");
const { enforceClientApiRouteAuth } = await import("../../src/shared/utils/clientApiRouteAuth.ts");
const { resolveSelfLoopBearer } =
  await import("../../src/shared/middleware/chatAdmissionIdentity.ts");

test.after(() => {
  mock.restoreAll();
  core.resetDbInstance();
  rmSync(directory, { recursive: true, force: true });
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test("public chat authentication rejects anonymous and forged internal callers", async () => {
  for (const headers of [
    {},
    { Authorization: "Bearer forged-internal-secret", "x-omniroute-admission-bypass": "internal" },
  ]) {
    const response = await enforceClientApiRouteAuth(
      new Request("http://localhost/api/v1/chat/completions", { headers })
    );
    assert.equal(response?.status, 401);
  }
});

test("recorded triage authenticates its internal chat call without importing memory", async () => {
  const { createRecordedTriageRun } = await import("../../src/lib/issueAgent/recordedTriage.ts");
  const { executeRecordedTriageChatCompletion } =
    await import("../../src/lib/issueAgent/execution.ts");
  const run = createRecordedTriageRun({
    issueUrl: "https://github.com/cheaper-inference/OmniRoute/issues/16593",
    recordedContext: { title: "Internal authentication", body: "Recorded diagnostic context" },
  });
  const result = await executeRecordedTriageChatCompletion({ run }, async (request) => {
    return (await enforceClientApiRouteAuth(request)) ?? Response.json({ choices: [] });
  });
  assert.equal(result.status, 200);
});

test("generated internal identity remains restricted to chat and audio", async () => {
  const { getApiKeyMetadata } = await import("../../src/lib/db/apiKeys.ts");
  // With no OMNIROUTE_API_KEY / ROUTER_API_KEY this is the generated per-process secret
  // that internal self-loop callers (vision bridge, model tests, issue agent) send.
  const bearer = resolveSelfLoopBearer();
  assert.ok(bearer);
  const metadata = await getApiKeyMetadata(bearer);
  assert.deepEqual(metadata?.allowedEndpoints, ["chat", "audio"]);
  assert.deepEqual(metadata?.scopes, ["internal:self-loop"]);
});
