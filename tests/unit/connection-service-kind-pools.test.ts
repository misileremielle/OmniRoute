import assert from "node:assert/strict";
import test from "node:test";

process.env.NODE_ENV = "test";

const { resetDbInstance } = await import("../../src/lib/db/core.ts");
const {
  createProviderConnection,
  getProviderConnectionById,
  mergeConnectionProviderSpecificData,
  updateProviderConnection,
} = await import("../../src/lib/db/providers.ts");
const { updateSettings } = await import("../../src/lib/db/settings.ts");
const { getProviderCredentials } = await import("../../src/sse/services/auth.ts");
const { updateProviderConnectionSchema } =
  await import("../../src/shared/validation/schemas/provider.ts");
const { PUT } = await import("../../src/app/api/providers/[id]/route.ts");
const { closeCallLogSaves } = await import("../../src/lib/usage/callLogs.ts");

test.after(async () => {
  await closeCallLogSaves();
  resetDbInstance();
});

test("a connection excluded from speech to text still serves chat and other media", async (t) => {
  const text = await createProviderConnection({
    provider: "openai",
    authType: "apikey",
    name: "openai-text",
    apiKey: "text-key",
    isActive: true,
    testStatus: "active",
    priority: 1,
    providerSpecificData: { disabledKinds: ["stt"] },
  });
  const speech = await createProviderConnection({
    provider: "openai",
    authType: "apikey",
    name: "openai-speech",
    apiKey: "speech-key",
    isActive: true,
    testStatus: "active",
    priority: 2,
  });

  await t.test("preserves text and unrelated media eligibility", async () => {
    const chat = await getProviderCredentials("openai", null, null, "gpt-5.6-sol");
    assert.ok(chat && "connectionId" in chat);
    assert.equal(chat.connectionId, text.id);
    const embedding = await getProviderCredentials("openai", null, null, null, {
      serviceKind: "embedding",
    });
    assert.ok(embedding && "connectionId" in embedding);
    assert.equal(embedding.connectionId, text.id);
  });

  await t.test("a disabled pin cannot be recovered and cannot contribute a cooldown", async () => {
    const options = { serviceKind: "stt", forcedConnectionId: String(text.id) } as const;
    assert.equal(await getProviderCredentials("openai", null, null, null, options), null);

    await updateProviderConnection(String(text.id), {
      rateLimitedUntil: new Date(Date.now() + 60_000).toISOString(),
    });
    assert.equal(
      await getProviderCredentials("openai", null, [String(speech.id)], null, {
        serviceKind: "stt",
      }),
      null
    );
    const selected = await getProviderCredentials("openai", null, null, null, {
      serviceKind: "stt",
    });
    assert.ok(selected && "connectionId" in selected);
    assert.equal(selected.connectionId, speech.id);
  });
});

test("provider settings accept media opt-outs and reject invalid kinds", () => {
  const parse = (disabledKinds: unknown) =>
    updateProviderConnectionSchema.safeParse({ providerSpecificData: { disabledKinds } });

  assert.equal(parse(["stt", "webSearch"]).success, true);
  assert.equal(parse([]).success, true);
  for (const invalid of ["stt", ["llm"], ["image"], ["unknown"], [false]]) {
    const result = parse(invalid);
    assert.equal(result.success, false, JSON.stringify(invalid));
    assert.deepEqual(result.error?.issues[0].path, ["providerSpecificData", "disabledKinds"]);
  }
});

test("concurrent media changes and runtime metadata writes preserve each service setting", async () => {
  await updateSettings({ requireLogin: false });
  const connection = await createProviderConnection({
    provider: "openai",
    name: "multi-service",
    authType: "apikey",
    apiKey: "test-media-key",
    isActive: true,
    providerSpecificData: { tag: "keep" },
  });
  const id = String(connection.id);
  const put = (body: Record<string, unknown>) =>
    PUT(
      new Request(`http://localhost/api/providers/${id}`, {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
      { params: Promise.resolve({ id }) }
    );

  const updates = await Promise.all([
    put({ mediaService: { kind: "stt", enabled: false } }),
    put({ mediaService: { kind: "embedding", enabled: false } }),
  ]);
  for (const response of updates) assert.equal(response.status, 200, await response.text());

  await updateProviderConnection(id, {
    providerSpecificData: { tag: "keep", disabledKinds: ["stt"] },
  });
  await mergeConnectionProviderSpecificData(id, { disabledKinds: ["stt"], runtime: true });
  const stored = await getProviderConnectionById(id);
  assert.equal(stored?.isActive, true);
  assert.equal(stored?.providerSpecificData?.tag, "keep");
  assert.equal(stored?.providerSpecificData?.runtime, true);
  assert.deepEqual(
    new Set(stored?.providerSpecificData?.disabledKinds as string[]),
    new Set(["stt", "embedding"])
  );

  const enable = await put({ mediaService: { kind: "stt", enabled: true } });
  assert.equal(enable.status, 200);
  const saved = await enable.json();
  assert.deepEqual(saved.connection.providerSpecificData.disabledKinds, ["embedding"]);

  const replace = await put({ providerSpecificData: { disabledKinds: [] } });
  assert.equal(replace.status, 200);
  assert.deepEqual((await replace.json()).connection.providerSpecificData.disabledKinds, []);
});
