import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { makeManagementSessionRequest } from "../helpers/managementSession.ts";
import { settleConnectionFollowUpsAfterEachTest } from "../helpers/connectionFollowUps.ts";

settleConnectionFollowUpsAfterEachTest();

const TEST_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-provider-delete-models-"));
process.env.DATA_DIR = TEST_DATA_DIR;
process.env.APP_LOG_TO_FILE = "false";
process.env.JWT_SECRET = "test-jwt-secret-for-provider-delete";
process.env.INITIAL_PASSWORD = "admin-secret";

const core = await import("../../src/lib/db/core.ts");
const providerByIdRoute = await import("../../src/app/api/providers/[id]/route.ts");
const providersDb = await import("../../src/lib/db/providers.ts");
const modelsDb = await import("../../src/lib/db/models.ts");

test.after(() => {
  core.resetDbInstance();
  fs.rmSync(TEST_DATA_DIR, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
});

test("deleting the final provider connection removes imported models but preserves manual models", async () => {
  const first = await providersDb.createProviderConnection({
    provider: "openai",
    authType: "apikey",
    name: "First",
    apiKey: "first-key",
  });
  const second = await providersDb.createProviderConnection({
    provider: "openai",
    authType: "apikey",
    name: "Second",
    apiKey: "second-key",
  });
  await modelsDb.addCustomModel("openai", "manual-model", "Manual", "manual");
  await modelsDb.addCustomModel("openai", "imported-model", "Imported", "imported");
  await modelsDb.addCustomModel("openai", "api-sync-model", "API Sync", "api-sync");
  await modelsDb.addCustomModel("openai", "auto-sync-model", "Auto Sync", "auto-sync");

  const deleteConnection = async (id: string) =>
    providerByIdRoute.DELETE(
      await makeManagementSessionRequest(`http://localhost/api/providers/${id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id }) }
    );

  assert.equal((await deleteConnection(first.id)).status, 200);
  assert.deepEqual(
    (await modelsDb.getCustomModels("openai")).map((model: { id: string }) => model.id),
    ["manual-model", "imported-model", "api-sync-model", "auto-sync-model"]
  );

  assert.equal((await deleteConnection(second.id)).status, 200);
  assert.deepEqual(await modelsDb.getCustomModels("openai"), [
    {
      id: "manual-model",
      name: "Manual",
      source: "manual",
      endpointCapabilitySource: "operator",
      apiFormat: "chat-completions",
      supportedEndpoints: ["chat"],
    },
  ]);
});
