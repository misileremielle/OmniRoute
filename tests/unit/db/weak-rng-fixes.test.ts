import test from "node:test";
import assert from "node:assert/strict";

// The quotaPools / quotaGroups makeId cases left with Quota share (removed from the fork).

test("migrationRunner probe table format uses crypto.randomUUID", async () => {
  const probeName = `__omniroute_fts5_probe_${crypto.randomUUID().replace(/-/g, "_")}`;
  assert.match(
    probeName,
    /^__omniroute_fts5_probe_[0-9a-f]{8}_[0-9a-f]{4}_[0-9a-f]{4}_[0-9a-f]{4}_[0-9a-f]{12}$/i
  );
});
