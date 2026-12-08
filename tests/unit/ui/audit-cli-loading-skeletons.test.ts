import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { NextIntlClientProvider } from "next-intl";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import AuditTableSkeletonRows from "../../../src/app/(dashboard)/dashboard/audit/AuditTableSkeletonRows.tsx";
import ComplianceTab from "../../../src/app/(dashboard)/dashboard/audit/ComplianceTab.tsx";
import enMessages from "../../../src/i18n/messages/en.json" with { type: "json" };

const skeletonSelector = '[data-slot="skeleton"]';

function withEnglishMessages(element: React.ReactElement): React.ReactElement {
  return React.createElement(
    NextIntlClientProvider,
    { locale: "en", timeZone: "UTC", messages: enMessages },
    element
  );
}

function renderLoadingMarkup(element: React.ReactElement): DocumentFragment {
  const html = renderToStaticMarkup(withEnglishMessages(element));
  assert.equal(html.match(/Loading audit events|Loading A2A tasks|Loading\.\.\./)?.[0], undefined);
  const markup = JSDOM.fragment(html);
  assert.equal(markup.querySelector('[data-slot="brand-loader"]'), null);
  return markup;
}

function assertSkeletonRows(markup: ParentNode, columns: number): void {
  const rows = markup.querySelectorAll<HTMLTableRowElement>("tbody tr");
  assert.equal(rows.length, 6);
  for (const row of rows) {
    assert.equal(row.cells.length, columns);
    for (const cell of row.cells) {
      assert.equal(cell.querySelectorAll(skeletonSelector).length, 1);
    }
  }
}

for (const [name, Tab, columns] of [["compliance audit", ComplianceTab, 8]] as const) {
  test(`${name} renders six rows of ${columns} skeleton cells while loading`, () => {
    assertSkeletonRows(renderLoadingMarkup(React.createElement(Tab)), columns);
  });
}

test("audit skeleton rows render six rows with the requested column count", () => {
  const columns = 4;
  const table = React.createElement(
    "table",
    null,
    React.createElement("tbody", null, React.createElement(AuditTableSkeletonRows, { columns }))
  );
  assertSkeletonRows(renderLoadingMarkup(table), columns);
});
