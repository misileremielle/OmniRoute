// @vitest-environment jsdom
/**
 * The API Manager clear action for keys still bound to the removed quota pools.
 * next-intl comes from the shared vitest setup (real ICU formatting over en.json).
 */
import React, { act, useState } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import enMessages from "@/i18n/messages/en.json";
import PoolBindingBanner from "@/app/(dashboard)/dashboard/api-manager/[id]/access/PoolBindingBanner";
import type { ApiKeyAccessData } from "@/app/(dashboard)/dashboard/api-manager/[id]/access/useApiKeyAccessForm";
import { useNotificationStore } from "@/store/notificationStore";

const text = (enMessages as { apiManager: Record<string, string> }).apiManager;

type Toast = { type: string; message: string };

describe("PoolBindingBanner", () => {
  let container: HTMLDivElement;
  let root: Root;
  let toasts: Toast[];
  let unsubscribe: () => void;
  let latestKey: ApiKeyAccessData | null;
  let lockCalls: boolean[];

  beforeEach(() => {
    (
      globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
    ).IS_REACT_ACT_ENVIRONMENT = true;
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    useNotificationStore.getState().clearAll();
    toasts = [];
    latestKey = null;
    lockCalls = [];
    unsubscribe = useNotificationStore.subscribe((state, previous) => {
      for (const entry of state.notifications) {
        if (!previous.notifications.includes(entry)) {
          toasts.push({ type: entry.type, message: entry.message });
        }
      }
    });
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    unsubscribe();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function Harness({ initial, formBusy }: { initial: ApiKeyAccessData; formBusy: boolean }) {
    const [apiKey, setApiKey] = useState(initial);
    return (
      <PoolBindingBanner
        apiKey={apiKey}
        setApiKey={(next) => {
          latestKey = next;
          setApiKey(next);
        }}
        formBusy={formBusy}
        setFormLocked={(locked) => lockCalls.push(locked)}
      />
    );
  }

  async function render(initial: ApiKeyAccessData, formBusy = false) {
    await act(async () => {
      root.render(<Harness initial={initial} formBusy={formBusy} />);
    });
  }

  function clearButton() {
    return Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent?.includes(text.poolBindingClear)
    );
  }

  const bound: ApiKeyAccessData = { id: "key-1", name: "Bound", allowedQuotas: ["old-pool"] };

  it("renders nothing for a key without a pool binding", async () => {
    await render({ id: "key-2", name: "Plain", allowedQuotas: [] });
    expect(container.textContent).toBe("");
  });

  it("clears the binding with PATCH allowedQuotas: [] and hides itself", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "PATCH") return new Response(JSON.stringify({ ok: true }));
      return new Response(JSON.stringify({ ...bound, allowedQuotas: [] }));
    });
    vi.stubGlobal("fetch", fetchMock);
    await render(bound);
    expect(container.textContent).toContain(text.poolBindingBlocked);

    await act(async () => {
      clearButton()?.click();
    });

    const patch = fetchMock.mock.calls.find(([, init]) => init?.method === "PATCH");
    expect(patch?.[0]).toBe("/api/keys/key-1");
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ allowedQuotas: [] });
    expect(latestKey?.allowedQuotas).toEqual([]);
    expect(container.textContent).toBe("");
    expect(toasts).toEqual([{ type: "success", message: text.poolBindingCleared }]);
    expect(lockCalls).toEqual([true, false]);
  });

  it("a failed refresh after a successful clear still reads as success", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === "PATCH") return new Response(JSON.stringify({ ok: true }));
        throw new Error("network down");
      })
    );
    vi.spyOn(console, "warn").mockImplementation(() => {});
    await render(bound);
    await act(async () => {
      clearButton()?.click();
    });

    expect(latestKey?.allowedQuotas).toEqual([]);
    expect(container.textContent).toBe("");
    expect(toasts).toEqual([{ type: "success", message: text.poolBindingCleared }]);
  });

  it("a rejected PATCH reports the failure and keeps the banner", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "nope" }), { status: 400 }))
    );
    await render(bound);
    await act(async () => {
      clearButton()?.click();
    });

    expect(latestKey).toBeNull();
    expect(container.textContent).toContain(text.poolBindingBlocked);
    expect(toasts.map((toast) => toast.type)).toEqual(["error"]);
  });

  it("is disabled while the form has unsaved edits", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await render(bound, true);
    const button = clearButton();
    expect(button?.disabled).toBe(true);
    expect(container.textContent).toContain(text.poolBindingClearSaveFirst);
    await act(async () => {
      button?.click();
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
