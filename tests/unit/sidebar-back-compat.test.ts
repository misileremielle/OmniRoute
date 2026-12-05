import test from "node:test";
import assert from "node:assert/strict";

const sidebarVisibility = await import("../../src/shared/constants/sidebarVisibility.ts");

// Ids of pages that left the navigation. Saved hiddenSidebarItems settings can still name them
// and the settings schema validates against HIDEABLE_SIDEBAR_ITEM_IDS, so they must stay there.
const REMOVED_PAGE_IDS = [
  "logs-activity",
  "activity",
  "analytics-utilization",
  "conversations",
  "discovery",
];

test("HIDEABLE_SIDEBAR_ITEM_IDS keeps the ids of removed pages (saved-settings back-compat)", () => {
  for (const id of REMOVED_PAGE_IDS) {
    assert.ok(
      (sidebarVisibility.HIDEABLE_SIDEBAR_ITEM_IDS as readonly string[]).includes(id),
      `${id} must remain in HIDEABLE_SIDEBAR_ITEM_IDS for back-compat`
    );
  }
});

test("a saved settings payload hiding removed pages and the old Tools group still validates", async () => {
  const { updateSettingsSchema } = await import("../../src/shared/validation/settingsSchemas.ts");
  const parsed = updateSettingsSchema.safeParse({
    hiddenSidebarItems: REMOVED_PAGE_IDS,
    hiddenSidebarGroupLabels: ["tools"],
  });
  assert.equal(parsed.success, true, JSON.stringify(parsed.error?.issues));
});

test("admin preset hides the removed pages", () => {
  const adminPreset = sidebarVisibility.SIDEBAR_PRESETS.find((p) => p.id === "admin");
  assert.ok(adminPreset, "admin preset must exist");
  for (const id of REMOVED_PAGE_IDS) {
    assert.ok((adminPreset.hiddenItems as string[]).includes(id), `${id} must be hidden`);
  }
});

test("admin preset shows costs, costs-pricing, costs-budget, costs-quota-share", () => {
  const adminPreset = sidebarVisibility.SIDEBAR_PRESETS.find((p) => p.id === "admin");
  assert.ok(adminPreset, "admin preset must exist");

  for (const id of ["costs", "costs-pricing", "costs-budget", "costs-quota-share"]) {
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
  );

  for (const id of REMOVED_PAGE_IDS) {
    assert.equal(
      (allSectionItemIds as string[]).includes(id),
      false,
      `${id} must not appear in any section's item definitions`
    );
  }
});
