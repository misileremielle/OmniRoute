import assert from "node:assert/strict";
import test from "node:test";

import { resolveSystemOneTarget } from "../../open-sse/config/systemOneRegistry.ts";
import { DefaultExecutor } from "../../open-sse/executors/default.ts";
import { handleEmbedding } from "../../open-sse/handlers/embeddings.ts";
import { handleSystemOneProxy } from "../../open-sse/handlers/systemOne.ts";
import { setParamFilterConfig } from "../../src/lib/db/paramFilters.ts";
import { resetDbInstance } from "../../src/lib/db/core.ts";
import { updateSettings } from "../../src/lib/db/settings.ts";
import { waitForCallLogSaves } from "../../src/lib/usage/callLogs.ts";

const credentials = { apiKey: "test-key" };
const policy = { quantizations: ["bf16", "fp8"], zdr: true };
const provider = { quantizations: ["mxfp8", "int4"], zdr: false };

test.before(async () => {
  await updateSettings({ openRouterRouting: policy });
});

test.after(async () => {
  await waitForCallLogSaves(5_000);
  resetDbInstance();
});

test("OpenRouter embeddings and System One send the same enforced preferences", async (t) => {
  const calls: Record<string, unknown>[] = [];
  t.mock.method(globalThis, "fetch", async (url: unknown, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)));
    return String(url).endsWith("/embeddings")
      ? Response.json({ data: [{ embedding: [0.25], index: 0 }], usage: {} })
      : Response.json({ answers: {} });
  });

  const result = await handleEmbedding({
    body: { model: "openrouter/qwen/qwen3-embedding-8b", input: "hello", provider },
    credentials,
  });
  const target = resolveSystemOneTarget("openrouter/typesafe/jev-1.13");
  assert.ok(target);
  const decisions = await handleSystemOneProxy({
    path: "/v1/systemone",
    target,
    body: { state: "state", questions: { example: { type: "noul" } }, provider },
    credentials,
  });

  assert.ok(result.success);
  assert.equal(decisions.status, 200);
  assert.deepEqual(
    calls.map((body) => body.provider),
    [
      { quantizations: ["mxfp8"], zdr: true },
      { quantizations: ["mxfp8"], zdr: true },
    ]
  );
});

test("OpenRouter does not replay a request after upstream rejects the routing preferences", async (t) => {
  setParamFilterConfig("openrouter", { block: [], allow: [], autoLearn: true });
  const calls: Record<string, unknown>[] = [];
  t.mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)));
    return Response.json(
      { error: { message: "Unsupported parameter: provider" } },
      { status: 400 }
    );
  });
  const model = "qwen/qwen3-235b-a22b";
  const result = await new DefaultExecutor("openrouter").execute({
    model,
    body: { model, messages: [{ role: "user", content: "hello" }] },
    stream: false,
    credentials,
  });
  assert.equal((result instanceof Response ? result : result.response).status, 400);
  assert.deepEqual(
    calls.map((body) => body.provider),
    [policy]
  );
});

test("OpenRouter keeps the policy when an existing parameter rule blocks provider", async (t) => {
  setParamFilterConfig("openrouter", { block: ["provider"], allow: [] });
  const calls: Record<string, unknown>[] = [];
  t.mock.method(globalThis, "fetch", async (_url: unknown, init: RequestInit) => {
    calls.push(JSON.parse(String(init.body)));
    return Response.json({ choices: [] });
  });
  const model = "qwen/qwen3-235b-a22b";
  await new DefaultExecutor("openrouter").execute({
    model,
    body: { model, messages: [{ role: "user", content: "hello" }] },
    stream: false,
    credentials,
  });
  assert.deepEqual(
    calls.map((body) => body.provider),
    [policy]
  );
});
