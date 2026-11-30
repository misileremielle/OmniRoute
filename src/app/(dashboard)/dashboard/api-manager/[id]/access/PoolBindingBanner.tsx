"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import Button from "@/shared/components/Button";
import Icon from "@/shared/components/Icon";
import { useNotificationStore } from "@/store/notificationStore";
import { extractApiErrorMessage } from "@/shared/http/apiErrorMessage";
import { hasRemovedQuotaPoolBinding } from "@/shared/utils/apiKeyPoolBinding";
import type { ApiKeyAccessData } from "./useApiKeyAccessForm";

/**
 * Quota share was removed. A key still bound to its pools is refused on every
 * request until the binding is cleared; this banner is the clear action.
 *
 * Clearing replaces the loaded key, which resets the form draft, so it is only
 * offered while the form has no unsaved edits and no save is running, and the
 * form stays locked (the same lock a save uses) until the clear has finished.
 */
export default function PoolBindingBanner({
  apiKey,
  setApiKey,
  formBusy,
  setFormLocked,
}: {
  apiKey: ApiKeyAccessData;
  setApiKey: (next: ApiKeyAccessData) => void;
  /** Unsaved edits or a save in flight. */
  formBusy: boolean;
  /** Locks the editor fieldset and save bar while the clear runs. */
  setFormLocked: (locked: boolean) => void;
}) {
  const t = useTranslations("apiManager");
  const { success: successToast, error: errorToast } = useNotificationStore();
  const [clearing, setClearing] = useState(false);

  if (!hasRemovedQuotaPoolBinding(apiKey)) return null;

  const keyUrl = `/api/keys/${encodeURIComponent(apiKey.id)}`;
  // After a successful clear, a failed refresh must not read as a failed clear:
  // fall back to the loaded key with the binding removed.
  const refreshAfterClear = async (): Promise<ApiKeyAccessData> => {
    try {
      const res = await fetch(keyUrl);
      if (res.ok) return (await res.json()) as ApiKeyAccessData;
    } catch (err) {
      console.warn("Could not refresh the API key after clearing its pool binding:", err);
    }
    return { ...apiKey, allowedQuotas: [] };
  };

  const clearBinding = async () => {
    if (formBusy) return;
    setClearing(true);
    setFormLocked(true);
    try {
      let cleared = false;
      try {
        const res = await fetch(keyUrl, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ allowedQuotas: [] }),
        });
        if (res.ok) {
          cleared = true;
        } else {
          const body = await res.json().catch(() => null);
          errorToast(extractApiErrorMessage(body, t("poolBindingClearFailed")));
        }
      } catch (err) {
        console.error("Could not clear the quota-pool binding:", err);
        errorToast(t("poolBindingClearFailed"));
      }
      if (!cleared) return;
      setApiKey(await refreshAfterClear());
      successToast(t("poolBindingCleared"));
    } finally {
      setClearing(false);
      setFormLocked(false);
    }
  };

  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-error/30 bg-error/10 p-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="flex items-start gap-2 text-sm text-text-main">
        <Icon name="block" size={18} className="mt-0.5 shrink-0 text-error" />
        <div className="flex flex-col gap-1">
          <span className="font-medium">{t("poolBindingBlocked")}</span>
          <span className="text-text-muted">{t("poolBindingBannerDesc")}</span>
          {formBusy && !clearing && (
            <span id="pool-binding-save-first" className="text-xs text-text-muted">
              {t("poolBindingClearSaveFirst")}
            </span>
          )}
        </div>
      </div>
      <Button
        type="button"
        variant="outline"
        onClick={clearBinding}
        loading={clearing}
        disabled={clearing || formBusy}
        aria-describedby={formBusy && !clearing ? "pool-binding-save-first" : undefined}
      >
        {t("poolBindingClear")}
      </Button>
    </div>
  );
}
