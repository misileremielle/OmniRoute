"use client";

import Button from "@/shared/components/Button";
import Icon from "@/shared/components/Icon";
import Input from "@/shared/components/Input";
import Select from "@/shared/components/Select";
import Toggle from "@/shared/components/Toggle";
import { KeyTemplateTokenLimitTiming } from "./KeyTemplatePolicyDetails";
import { UsageLimitSettings } from "./UsageLimitSettings";
import {
  type KeyTemplateResetInterval,
  type KeyTemplateTokenLimit,
} from "../keyTemplatePolicyUtils";

import type { PolicyEditorFormState } from "../keyTemplatePolicyUtils";
import { useKeyPolicyEditor } from "./KeyPolicyEditorContext";

export default function KeyPolicyLimitsTab() {
  return (
    <div className="flex flex-col gap-4">
      <SessionAndRequestLimits />

      {/* Custom Rate Limits */}
      <RateLimitWindows />

      {/* Access Schedule */}
      <AccessSchedule />

      {/* Key USD Usage Limits */}
      <UsageBudgets />

      {/* Related: TPM / RPM / Monthly Quota Limits */}
      <QuotaLimits />

      {/* Related: Scoped Token Limits */}
      <TokenLimits />

      {/* Binding to the removed quota pools (blocks until removed) */}
      <RemovedQuotaPoolBinding />
    </div>
  );
}

function QuotaLimits() {
  const { t, formState, updateState } = useKeyPolicyEditor();
  return (
    <div className="flex flex-col gap-3 p-3.5 rounded-lg border border-border bg-surface/40">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium text-text-main">{t("templateQuotaLimitsTitle")}</p>
          <p className="text-xs text-text-muted">{t("templateQuotaLimitsDesc")}</p>
        </div>
        <Toggle
          size="sm"
          checked={formState.quotaLimitsEnabled}
          onChange={() =>
            updateState((p) => ({
              ...p,
              quotaLimitsEnabled: !p.quotaLimitsEnabled,
            }))
          }
          ariaLabel={t("templateQuotaLimitsTitle")}
        />
      </div>
      {formState.quotaLimitsEnabled && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border/50">
          <Input
            label="TPM Limit"
            type="number"
            min={0}
            step="any"
            value={formState.quotaTpmLimit}
            onChange={(e) => updateState((p) => ({ ...p, quotaTpmLimit: e.target.value }))}
          />
          <Input
            label="RPM Limit"
            type="number"
            min={0}
            step="any"
            value={formState.quotaRpmLimit}
            onChange={(e) => updateState((p) => ({ ...p, quotaRpmLimit: e.target.value }))}
          />
          <Input
            label="Monthly Cap (USD)"
            type="number"
            min={0}
            step="0.01"
            value={formState.quotaMonthlyUsd}
            onChange={(e) => updateState((p) => ({ ...p, quotaMonthlyUsd: e.target.value }))}
          />
        </div>
      )}
    </div>
  );
}

function SessionAndRequestLimits() {
  const { t, formState, updateState } = useKeyPolicyEditor();
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg border border-border bg-surface/40">
      <Input
        label={t("maxActiveSessions")}
        hint={t("maxActiveSessionsDescription")}
        type="number"
        min={0}
        value={String(formState.maxSessions)}
        onChange={(e) =>
          updateState((p) => ({
            ...p,
            maxSessions: Math.max(0, parseInt(e.target.value) || 0),
          }))
        }
      />
      <Input
        label={t("throttleDelay")}
        hint={t("throttleDelayDescription")}
        type="number"
        min={0}
        max={300000}
        value={String(formState.throttleDelayMs)}
        onChange={(e) =>
          updateState((p) => ({
            ...p,
            throttleDelayMs: Math.max(0, parseInt(e.target.value) || 0),
          }))
        }
      />
      <Input
        label={t("templateMaxRequestsPerMinute")}
        type="number"
        min={0}
        placeholder={t("never")}
        value={formState.maxRequestsPerMinute}
        onChange={(e) => updateState((p) => ({ ...p, maxRequestsPerMinute: e.target.value }))}
      />
      <Input
        label={t("templateMaxRequestsPerDay")}
        type="number"
        min={0}
        placeholder={t("never")}
        value={formState.maxRequestsPerDay}
        onChange={(e) => updateState((p) => ({ ...p, maxRequestsPerDay: e.target.value }))}
      />
    </div>
  );
}

function RateLimitRow({
  rl,
  idx,
}: {
  rl: PolicyEditorFormState["rateLimits"][number];
  idx: number;
}) {
  const { t, updateState } = useKeyPolicyEditor();
  return (
    <div key={idx} className="flex items-center gap-2">
      <Input
        type="number"
        min={1}
        value={String(rl.limit)}
        onChange={(e) => {
          const val = parseInt(e.target.value) || 0;
          updateState((p) => {
            const next = [...p.rateLimits];
            next[idx] = { ...next[idx], limit: val };
            return { ...p, rateLimits: next };
          });
        }}
        aria-label={t("apiManagerRateLimitRequestsPlaceholder")}
      />
      <span className="text-xs text-text-muted">{t("apiManagerRateLimitReqPer")}</span>
      <Input
        type="number"
        min={1}
        value={String(rl.window)}
        onChange={(e) => {
          const val = parseInt(e.target.value) || 0;
          updateState((p) => {
            const next = [...p.rateLimits];
            next[idx] = { ...next[idx], window: val };
            return { ...p, rateLimits: next };
          });
        }}
        aria-label={t("apiManagerRateLimitSecondsPlaceholder")}
      />
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        onClick={() =>
          updateState((p) => ({
            ...p,
            rateLimits: p.rateLimits.filter((_, i) => i !== idx),
          }))
        }
        aria-label={t("apiManagerRemoveLimitTitle")}
      >
        <Icon name="delete" size={16} className="text-error" />
      </Button>
    </div>
  );
}

function AccessSchedule() {
  const { t, formState, updateState } = useKeyPolicyEditor();
  return (
    <div className="flex flex-col gap-3 p-3.5 rounded-lg border border-border bg-surface/40">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium text-text-main">{t("accessSchedule")}</p>
          <p className="text-xs text-text-muted">{t("accessScheduleDesc")}</p>
        </div>
        <Toggle
          size="sm"
          checked={formState.scheduleEnabled}
          onChange={() => updateState((p) => ({ ...p, scheduleEnabled: !p.scheduleEnabled }))}
          ariaLabel={t("accessSchedule")}
        />
      </div>
      {formState.scheduleEnabled && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-border/50">
          <Input
            label={t("scheduleFrom")}
            type="time"
            value={formState.scheduleFrom}
            onChange={(e) => updateState((p) => ({ ...p, scheduleFrom: e.target.value }))}
          />
          <Input
            label={t("scheduleUntil")}
            type="time"
            value={formState.scheduleUntil}
            onChange={(e) => updateState((p) => ({ ...p, scheduleUntil: e.target.value }))}
          />
          <Input
            label={t("scheduleTimezone")}
            type="text"
            value={formState.scheduleTz}
            onChange={(e) => updateState((p) => ({ ...p, scheduleTz: e.target.value }))}
          />
        </div>
      )}
    </div>
  );
}

function TokenLimitHeading() {
  const { t, updateState } = useKeyPolicyEditor();
  return (
    <div className="flex items-center justify-between gap-2">
      <div>
        <p className="text-sm font-medium text-text-main">{t("templateTokenLimitsTitle")}</p>
        <p className="text-xs text-text-muted">{t("templateTokenLimitsDesc")}</p>
      </div>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        icon="add"
        onClick={() =>
          updateState((p) => ({
            ...p,
            tokenLimits: [
              ...p.tokenLimits,
              {
                scopeType: "global",
                scopeValue: "",
                tokenLimit: 1000000,
                resetInterval: "monthly",
                resetTime: "00:00",
                enabled: true,
              },
            ],
          }))
        }
      >
        {t("templateAddTokenLimit")}
      </Button>
    </div>
  );
}

function RateLimitWindows() {
  const { t, formState, updateState } = useKeyPolicyEditor();
  return (
    <div className="flex flex-col gap-2 p-3.5 rounded-lg border border-border bg-surface/40">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-text-main">{t("apiManagerCustomRateLimits")}</p>
          <p className="text-xs text-text-muted">{t("apiManagerCustomRateLimitsDesc")}</p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="secondary"
          icon="add"
          onClick={() =>
            updateState((p) => ({
              ...p,
              rateLimits: [...p.rateLimits, { limit: 100, window: 60 }],
            }))
          }
        >
          {t("templateAddRateLimit")}
        </Button>
      </div>
      {formState.rateLimits.map((rl, idx) => (
        <RateLimitRow key={idx} rl={rl} idx={idx} />
      ))}
    </div>
  );
}

/**
 * Quota share was removed. A policy that still lists pool ids would create a key
 * that is refused on every request, so it blocks saving until the ids are removed.
 */
function RemovedQuotaPoolBinding() {
  const { t, formState, updateState } = useKeyPolicyEditor();
  if (formState.allowedQuotas.length === 0) return null;
  return (
    <div className="flex flex-col gap-2 p-3.5 rounded-lg border border-error/30 bg-error/10">
      <p className="flex items-center gap-1.5 text-sm font-medium text-text-main">
        <Icon name="block" size={16} className="text-error" />
        {t("poolBindingBlocked")}
      </p>
      <p className="text-xs text-text-muted">{t("templatePoolBindingDesc")}</p>
      <div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => updateState((p) => ({ ...p, allowedQuotas: [] }))}
        >
          {t("poolBindingClear")}
        </Button>
      </div>
    </div>
  );
}

function TokenScopeSelect({
  tl,
  idx,
}: {
  tl: PolicyEditorFormState["tokenLimits"][number];
  idx: number;
}) {
  const { t, updateState } = useKeyPolicyEditor();
  return (
    <Select
      label={t("templateTokenScopeType")}
      value={tl.scopeType}
      onChange={(e) => {
        const nextScope = e.target.value as KeyTemplateTokenLimit["scopeType"];
        updateState((p) => {
          const next = [...p.tokenLimits];
          next[idx] = {
            ...next[idx],
            scopeType: nextScope,
            scopeValue: nextScope === "global" ? "" : next[idx].scopeValue,
          };
          return { ...p, tokenLimits: next };
        });
      }}
    >
      <option value="global">Global</option>
      <option value="provider">Provider</option>
      <option value="model">Model</option>
    </Select>
  );
}

function UsageBudgets() {
  const { formState, updateState } = useKeyPolicyEditor();
  return (
    <div className="p-3.5 rounded-lg border border-border bg-surface/40">
      <UsageLimitSettings
        enabled={formState.usageLimitEnabled}
        dailyLimitUsd={formState.dailyUsageLimitUsd}
        weeklyLimitUsd={formState.weeklyUsageLimitUsd}
        fiveHourLimitUsd={formState.fiveHourUsageLimitUsd}
        onEnabledChange={(enabled) => updateState((p) => ({ ...p, usageLimitEnabled: enabled }))}
        onDailyLimitUsdChange={(val) => updateState((p) => ({ ...p, dailyUsageLimitUsd: val }))}
        onWeeklyLimitUsdChange={(val) => updateState((p) => ({ ...p, weeklyUsageLimitUsd: val }))}
        onFiveHourLimitUsdChange={(val) =>
          updateState((p) => ({ ...p, fiveHourUsageLimitUsd: val }))
        }
      />
    </div>
  );
}

function TokenResetInterval({
  tl,
  idx,
}: {
  tl: PolicyEditorFormState["tokenLimits"][number];
  idx: number;
}) {
  const { t, updateState } = useKeyPolicyEditor();
  return (
    <Select
      label={t("templateResetInterval")}
      value={tl.resetInterval}
      onChange={(e) =>
        updateState((p) => {
          const next = [...p.tokenLimits];
          next[idx] = {
            ...next[idx],
            resetInterval: e.target.value as KeyTemplateResetInterval,
          };
          return { ...p, tokenLimits: next };
        })
      }
    >
      <option value="daily">Daily</option>
      <option value="weekly">Weekly</option>
      <option value="monthly">Monthly</option>
    </Select>
  );
}

function TokenLimitAmount({
  tl,
  idx,
}: {
  tl: PolicyEditorFormState["tokenLimits"][number];
  idx: number;
}) {
  const { t, updateState } = useKeyPolicyEditor();
  return (
    <Input
      label={t("templateTokenMaxTokens")}
      type="number"
      min={1}
      value={String(tl.tokenLimit)}
      onChange={(e) =>
        updateState((p) => {
          const next = [...p.tokenLimits];
          next[idx] = {
            ...next[idx],
            tokenLimit: parseInt(e.target.value) || 0,
          };
          return { ...p, tokenLimits: next };
        })
      }
    />
  );
}

function TokenLimits() {
  const { t, tc, formState, updateState } = useKeyPolicyEditor();
  return (
    <div className="flex flex-col gap-2 p-3.5 rounded-lg border border-border bg-surface/40">
      <TokenLimitHeading />
      {formState.tokenLimits.map((tl, idx) => (
        <div
          key={idx}
          className="grid grid-cols-1 sm:grid-cols-5 gap-2 items-end pt-2 border-t border-border/40"
        >
          <TokenScopeSelect tl={tl} idx={idx} />
          <Input
            label={t("templateTokenScopeValue")}
            disabled={tl.scopeType === "global"}
            value={tl.scopeValue}
            onChange={(e) =>
              updateState((p) => {
                const next = [...p.tokenLimits];
                next[idx] = { ...next[idx], scopeValue: e.target.value };
                return { ...p, tokenLimits: next };
              })
            }
            placeholder={tl.scopeType === "global" ? "All" : "openai"}
          />
          <TokenLimitAmount tl={tl} idx={idx} />
          <TokenResetInterval tl={tl} idx={idx} />
          <KeyTemplateTokenLimitTiming
            limit={tl}
            onChange={(patch) =>
              updateState((p) => ({
                ...p,
                tokenLimits: p.tokenLimits.map((value, i) =>
                  i === idx ? { ...value, ...patch } : value
                ),
              }))
            }
          />
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            onClick={() =>
              updateState((p) => ({
                ...p,
                tokenLimits: p.tokenLimits.filter((_, i) => i !== idx),
              }))
            }
            aria-label={tc("delete")}
          >
            <Icon name="delete" size={16} className="text-error" />
          </Button>
        </div>
      ))}
    </div>
  );
}
