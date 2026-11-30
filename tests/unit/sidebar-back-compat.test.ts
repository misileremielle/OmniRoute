import test from "node:test";
import assert from "node:assert/strict";

const sidebarVisibility = await import("../../src/shared/constants/sidebarVisibility.ts");

// Pages the fork removed: their sidebar ids must be gone everywhere.
const REMOVED_IDS = [
  "activity",
  "logs-activity",
  "conversations",
  "discovery",
  "costs-budget",
  "costs-quota-share",
];

test("removed pages are not hideable sidebar items any more", () => {
  for (const id of REMOVED_IDS) {
    assert.equal(
      (sidebarVisibility.HIDEABLE_SIDEBAR_ITEM_IDS as readonly string[]).includes(id),
      false,
      `${id} has no page, so it must not be a hideable sidebar item`
    );
  }
});

test("a stored preset naming a removed item still normalizes", () => {
  assert.deepEqual(
    sidebarVisibility.normalizeHiddenSidebarItems([
      "activity",
      "logs-activity",
      "costs-quota-share",
      "logs",
    ]),
    ["logs"]
  );
});

test("admin preset shows costs and costs-pricing", () => {
  const adminPreset = sidebarVisibility.SIDEBAR_PRESETS.find((p) => p.id === "admin");
  assert.ok(adminPreset, "admin preset must exist");

  for (const id of ["costs", "costs-pricing"]) {
    assert.equal(
      (adminPreset.hiddenItems as string[]).includes(id),
      false,
      `${id} must be visible (not hidden) in admin preset`
    );
  }
});

test("all preset has no hidden items", () => {
  const allPreset = sidebarVisibility.SIDEBAR_PRESETS.find((p) => p.id === "all");
  assert.ok(allPreset, "all preset must exist");
  assert.deepEqual(allPreset.hiddenItems, []);
});

test("removed pages are absent from SIDEBAR_SECTIONS item definitions", () => {
  const allSectionItemIds = sidebarVisibility.SIDEBAR_SECTIONS.flatMap((section) =>
    sidebarVisibility.getSectionItems(section).map((item) => item.id)
  ) as string[];

  assert.ok(allSectionItemIds.includes("costs-pricing"), "the walk must see real items");
  for (const id of REMOVED_IDS) {
    assert.equal(allSectionItemIds.includes(id), false, `${id} must not appear in navigation`);
  }
});
