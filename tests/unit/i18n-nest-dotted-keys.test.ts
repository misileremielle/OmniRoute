import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

test("all shipped locale catalogs are valid next-intl message trees (no dotted keys)", () => {
  const messagesDir = join(process.cwd(), "src", "i18n", "messages");
  const invalidKeys: string[] = [];

  function visit(value: unknown, path: string): void {
    if (value === null || typeof value !== "object" || Array.isArray(value)) return;
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      const qualified = path ? `${path}.${key}` : key;
      if (key.includes(".")) invalidKeys.push(qualified);
      visit(child, qualified);
    }
  }

  for (const fileName of readdirSync(messagesDir).filter((name) => name.endsWith(".json"))) {
    const raw = JSON.parse(readFileSync(join(messagesDir, fileName), "utf8")) as Record<
      string,
      unknown
    >;
    visit(raw, fileName);
  }

  assert.deepEqual(invalidKeys, []);
});
