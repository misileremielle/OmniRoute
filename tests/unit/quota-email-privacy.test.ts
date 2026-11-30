/**
 * tests/unit/quota-email-privacy.test.ts
 *
 * Email privacy for account labels. The control is consolidated into Settings → Appearance
 * (#3822: a single global switch), and the shared mask helpers behave as the quota labels
 * expect. The Quota share screen these checks once also scanned was removed from the fork.
 */

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "../../");

function readSrc(relPath: string): string {
  return fs.readFileSync(path.join(root, relPath), "utf8");
}

const settingsDir = "src/app/(dashboard)/dashboard/settings/components";
const appearanceTabSrc = readSrc(`${settingsDir}/AppearanceTab.tsx`);
const accountEmailVisibilitySrc = readSrc(`${settingsDir}/AccountEmailVisibilitySetting.tsx`);

// ── Global consolidation (#3822) ──────────────────────────────────────────────

test("email-privacy control is consolidated into Settings → Appearance (#3822)", () => {
  assert.ok(
    appearanceTabSrc.includes("AccountEmailVisibilitySetting"),
    "Expected AppearanceTab to render the global AccountEmailVisibilitySetting"
  );
  assert.ok(
    accountEmailVisibilitySrc.includes("setEmailsVisible") &&
      accountEmailVisibilitySrc.includes("useEmailPrivacyStore"),
    "Expected the global setting to drive emailsVisible via the store"
  );
});

// ── maskEmailLikeValue helper behaviour (regression) ─────────────────────────

const { maskEmailLikeValue, pickDisplayValue } =
  await import("../../src/shared/utils/maskEmail.ts");

test("maskEmailLikeValue masks email-like values and leaves plain names", () => {
  assert.ok(maskEmailLikeValue("gael.martins@example.com").includes("***"), "email gets masked");
  assert.equal(maskEmailLikeValue("Work Account"), "Work Account", "plain name is unchanged");
  assert.equal(maskEmailLikeValue(null), "", "null returns empty string");
  assert.equal(maskEmailLikeValue(undefined), "", "undefined returns empty string");
});

test("pickDisplayValue respects emailsVisible toggle for quota labels", () => {
  const email = "gael.martins@example.com";
  assert.equal(
    pickDisplayValue([email], false, ""),
    maskEmailLikeValue(email),
    "when hidden: returns masked value"
  );
  assert.equal(pickDisplayValue([email], true, ""), email, "when visible: returns raw value");
});
