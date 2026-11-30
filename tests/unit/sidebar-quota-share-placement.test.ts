/**
 * tests/unit/sidebar-quota-share-placement.test.ts
 *
 * Quota share was removed from the fork. The sidebar must not link to its deleted page,
 * and the Provider Quota entry (`quota`, /dashboard/quota) stays.
 *
 * Source location: the nav-item definitions live in
 * `src/shared/constants/sidebarVisibility/sections.ts`.
 */

import test from "node:test";
import assert from "node:assert/strict";

const { SIDEBAR_SECTIONS } = await import("../../src/shared/constants/sidebarVisibility.ts");
const { HIDEABLE_SIDEBAR_ITEM_IDS } =
  await import("../../src/shared/constants/sidebarVisibility/types.ts");

type NavItem = { id: string; href: string };
type NavChild = NavItem | { type: "group"; items: readonly NavItem[] };

// Sections hold `children`; a child is an item or a group whose entries are in `items`.
function allItems(): NavItem[] {
  return (SIDEBAR_SECTIONS as ReadonlyArray<{ children: readonly NavChild[] }>).flatMap((section) =>
    section.children.flatMap((child) =>
      "type" in child && child.type === "group" ? [...child.items] : [child as NavItem]
    )
  );
}

test("sidebar: no item links to the removed Quota share page", () => {
  const items = allItems();
  // Guard against a vacuous pass: the walk must actually see the sidebar's items.
  assert.ok(items.length > 20, `expected the full sidebar, saw ${items.length} items`);
  assert.equal(
    items.find((item) => item.id === "costs-quota-share"),
    undefined
  );
  assert.equal(
    items.find((item) => item.href?.startsWith("/dashboard/costs/quota-share")),
    undefined
  );
  assert.equal(
    (HIDEABLE_SIDEBAR_ITEM_IDS as readonly string[]).includes("costs-quota-share"),
    false
  );
});

test("sidebar: Provider Quota entry is kept", () => {
  const quota = allItems().find((item) => item.id === "quota");
  assert.ok(quota, "Provider Quota item must remain");
  assert.equal(quota.href, "/dashboard/quota");
});
