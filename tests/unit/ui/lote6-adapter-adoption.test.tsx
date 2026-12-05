// @vitest-environment jsdom
/**
 * KEA-7886 lote 6 (fix round 1): screens that re-implemented an adapter now use it.
 * - models SelectAllHeaderCell → Checkbox adapter, which forwards `indeterminate`.
 */
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { SelectAllHeaderCell } from "@/app/(dashboard)/dashboard/models/CatalogTableParts";

function renderCell(props: { checked: boolean; indeterminate: boolean }) {
  return render(
    <table>
      <thead>
        <tr>
          <SelectAllHeaderCell {...props} onToggle={() => {}} label="Select page" />
        </tr>
      </thead>
    </table>
  );
}

// Warm the kit render path once, outside the 5 s per-test budget (cold transform on a loaded
// runner). Assertions are unchanged.
beforeAll(() => {
  renderCell({ checked: false, indeterminate: false });
  cleanup();
}, 60_000);

afterEach(() => cleanup());

describe("SelectAllHeaderCell on the Checkbox adapter", () => {
  it("marks a partly selected page as indeterminate", () => {
    renderCell({ checked: false, indeterminate: true });
    const box = screen.getByRole("checkbox", { name: "Select page" }) as HTMLInputElement;
    expect(box.indeterminate).toBe(true);
  });

  it("clears the mixed state when the page is fully selected", () => {
    renderCell({ checked: true, indeterminate: false });
    const box = screen.getByRole("checkbox", { name: "Select page" }) as HTMLInputElement;
    expect(box.indeterminate).toBe(false);
    expect(box.checked).toBe(true);
  });
});
