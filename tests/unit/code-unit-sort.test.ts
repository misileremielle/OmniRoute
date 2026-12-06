import assert from "node:assert/strict";
import test from "node:test";

import { compareStringsByCodeUnit as compareScriptStrings } from "../../scripts/lib/compare-strings-by-code-unit.mjs";
import { compareStringsByCodeUnit as compareAppStrings } from "../../src/shared/utils/compareStringsByCodeUnit.ts";

const examples = ["a_", "A", "á", "10", "", "a-", "2", "😀", "a", "_", "-", "a", "\uE000", "Á"];

for (const [area, compare] of Object.entries({
  scripts: compareScriptStrings,
  app: compareAppStrings,
})) {
  test(`${area} comparator matches the default string sort`, () => {
    assert.deepEqual([...examples].sort(compare), [...examples].sort());
  });
}
