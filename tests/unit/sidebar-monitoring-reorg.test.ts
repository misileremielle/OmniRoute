import test from "node:test";
import assert from "node:assert/strict";

const sidebarVisibility = await import("../../src/shared/constants/sidebarVisibility.ts");

function findSection(id: string) {
  return sidebarVisibility.SIDEBAR_SECTIONS.find((s) => s.id === id);
}

test("monitoring section exists", () => {
  const section = findSection("monitoring");
  assert.ok(section, "monitoring section must exist");
});

test("monitoring section has exactly 3 groups (logs, audit, system)", () => {
  const section = findSection("monitoring");
  assert.ok(section, "monitoring section must exist");

  const groups = section.children;
  assert.equal(groups.length, 3, "monitoring must have 3 children");
  for (const g of groups) {
    assert.ok("type" in g && g.type === "group", "every monitoring child must be a group");
  }

  const groupIds = groups.map((g) => (g as sidebarVisibility.SidebarItemGroup).id);
  assert.deepEqual(
    groupIds,
    ["logs", "audit", "system"],
    "group ids must be logs, audit, system in order"
  );
});

test("getSectionItems of monitoring does NOT contain logs-activity", () => {
  const section = findSection("monitoring");
  assert.ok(section, "monitoring section must exist");

  const items = sidebarVisibility.getSectionItems(section);
  const itemIds = items.map((i) => i.id as string);

  assert.equal(
    itemIds.includes("logs-activity"),
    false,
    "logs-activity must not be in monitoring section items"
  );
});

test("monitoring section does NOT have a group with id costs-parameters", () => {
  const section = findSection("monitoring");
  assert.ok(section, "monitoring section must exist");

  const groupIds = section.children
    .filter((c): c is sidebarVisibility.SidebarItemGroup => "type" in c && c.type === "group")
    .map((g) => g.id);

  assert.equal(
    groupIds.includes("costs-parameters"),
    false,
    "costs-parameters group must not exist in monitoring"
  );
});

test("monitoring section has no activity item", () => {
  const section = findSection("monitoring");
  assert.ok(section, "monitoring section must exist");

  const itemIds = sidebarVisibility.getSectionItems(section).map((i) => i.id as string);
  assert.equal(itemIds.includes("activity"), false);
});

test("monitoring logs group contains logs, logs-proxy, logs-console, logs-timeline", () => {
  const section = findSection("monitoring");
  assert.ok(section, "monitoring section must exist");

  const logsGroup = section.children.find(
    (c): c is sidebarVisibility.SidebarItemGroup =>
      "type" in c && c.type === "group" && c.id === "logs"
  );
  assert.ok(logsGroup, "logs group must exist in monitoring");

  const itemIds = logsGroup.items.map((i) => i.id);
  assert.deepEqual(itemIds, ["logs", "logs-proxy", "logs-console", "logs-timeline"]);
});

test("monitoring system group contains health, runtime, connection resilience and cooldowns", () => {
  const section = findSection("monitoring");
  assert.ok(section, "monitoring section must exist");

  const systemGroup = section.children.find(
    (c): c is sidebarVisibility.SidebarItemGroup =>
      "type" in c && c.type === "group" && c.id === "system"
  );
  assert.ok(systemGroup, "system group must exist in monitoring");

  const itemIds = systemGroup.items.map((i) => i.id);
  assert.deepEqual(itemIds, [
    "health",
    "runtime",
    "resilience-connections",
    "resilience-cooldowns",
  ]);
});
