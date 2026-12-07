import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const root = new URL("../../", import.meta.url);

test("news.json is a v2 feed without commercial details", async () => {
  const source = await readFile(new URL("news.json", root), "utf8");
  const payload = JSON.parse(source);

  assert.equal(payload.schemaVersion, 2);
  assert.doesNotMatch(source, /R\$|US\$|coupon|cupom|discount|desconto/i);
});

test("the generic banner is ID-dismissable", async () => {
  const source = await readFile(
    new URL("src/app/(dashboard)/dashboard/NewsBanner.tsx", root),
    "utf8"
  );

  assert.match(source, /selectVisibleNews/);
  assert.match(source, /parseDismissedNewsIds/);
  assert.match(source, /localStorage/);
  assert.match(source, /announcement\.id/);
  assert.doesNotMatch(source, /method:\s*["']POST["']/);
});

test("public/announcements/v3.json mirrors the v2 ids and activation state", async () => {
  const releaseNotes = await import("../../src/shared/utils/releaseNotes.ts");
  const v2 = JSON.parse(await readFile(new URL("news.json", root), "utf8"));
  const source = await readFile(new URL("public/announcements/v3.json", root), "utf8");
  const v3 = JSON.parse(source);

  assert.equal(v3.schemaVersion, 3);
  assert.deepEqual(
    v3.items.map((item: { id: string; active: boolean }) => [item.id, item.active]),
    v2.items.map((item: { id: string; active: boolean }) => [item.id, item.active])
  );
  for (const item of v3.items) {
    assert.equal(item.severity, "info");
    assert.equal(item.expiresAt, undefined);
  }
  // Radar was removed from this fork, so upstream's two Radar items are not shipped.
  assert.equal(
    v3.items.some((item: { id: string }) => item.id.startsWith("radar")),
    false
  );
  assert.doesNotMatch(source, /R\$|US\$|coupon|cupom|discount|desconto/i);

  // Closed schema: the file parses as a v3 feed (an invalid one would read as no announcements
  // and the distribution fixture would pass vacuously), and no item is active.
  assert.equal(releaseNotes.parseSeverityNewsPayload(v3)?.length, v2.items.length);
  const now = new Date("2026-12-01T00:00:00.000Z");
  assert.deepEqual(
    releaseNotes
      .listVisibleNews(v3, "en", { severityEnabled: true, now })
      .map((item: { id: string }) => item.id),
    []
  );
});

test("the announcement severity flag is registered off and the readers share one clock hook", async () => {
  const flags = await import("../../src/shared/constants/featureFlagDefinitions.ts");
  const flag = flags.FEATURE_FLAG_DEFINITIONS.find(
    (entry: { key: string }) => entry.key === "ANNOUNCEMENT_SEVERITY_ENABLED"
  );
  assert.equal(flag?.defaultValue, "false");
  assert.equal(flag?.type, "boolean");

  // The fork has no changelog page (upstream's NewsViewer), so the banner is the only reader.
  for (const file of ["src/app/(dashboard)/dashboard/NewsBanner.tsx"]) {
    const source = await readFile(new URL(file, root), "utf8");
    assert.match(source, /useNewsFeed/);
    assert.doesNotMatch(source, /dangerouslySetInnerHTML/);
    assert.doesNotMatch(source, /method:\s*["']POST["']/);
  }
});
