/**
 * Response cache for `GET /v1/models`, extracted from catalog.ts.
 *
 * #6408 — concurrent catalog requests used to serialize (~1.2 s each × N). The
 * builder walks 8 registries and hits SQLite for connections, combos, custom
 * models and aliases; under Next.js's single-threaded App Router request
 * handling, N concurrent calls execute back-to-back and the Nth completes at
 * N × single-request latency. So identical concurrent requests are coalesced
 * onto one in-flight promise and the serialized body is memoized for a short
 * window.
 *
 * Auth rejection is NOT handled here and must stay in the caller: it depends on
 * live per-request state (dashboard cookie, API key) and must never be cached.
 */
import { createHmac } from "node:crypto";

import { after } from "next/server";
import { getCopilotRejectionCatalogVersion } from "@omniroute/open-sse/services/copilotModelRejections.ts";

import { getModelCatalogCacheVersion as getDatabaseCatalogVersion } from "@/lib/db/readCache";
import { buildErrorBody } from "@omniroute/open-sse/utils/error";
import { opaqueTokenFingerprint } from "@omniroute/open-sse/utils/opaqueTokenFingerprint.ts";

import { catalogPageCacheKey, catalogStringResponse, parseCatalogPage } from "./catalogPagination";
import { extractCatalogApiKey, isCodexModelCatalogClient } from "./catalogRequest";

/** Fingerprint an API key for the catalog memo Map. Never store the raw secret. */
export function fingerprintCatalogAuthKey(apiKey: string): string {
  if (!apiKey) return "";
  // Digest of the key's stored fingerprint (`opaqueTokenFingerprint`, what api_keys.key_hash
  // holds).
  return fingerprintCatalogCredential(opaqueTokenFingerprint(apiKey));
}

/** The catalog memo-map digest of a credential's stored fingerprint. */
function fingerprintCatalogCredential(credentialFingerprint: string): string {
  // Memo-map cache key fingerprint, not a password/credential hash: keyed with a fixed
  // context label so it reads as a domain-separated digest rather than a bare password hash.
  return createHmac("sha256", "omniroute-catalog-cache-fingerprint-v1")
    .update(credentialFingerprint)
    .digest("hex")
    .slice(0, 16);
}

export type CachedCatalog = {
  body: string;
  headers: Record<string, string>;
  status: number;
  expiresAt: number;
  /** Catalog generation (`db:copilot`) the entry was built at; absent on test-seeded entries. */
  generation?: string;
};

/** Payload shape returned by the builder the caller injects. */
export type CatalogPayload = {
  body: string;
  headers: Record<string, string>;
  status: number;
  cacheTTL: number;
  /**
   * Set by a build whose own write (the OpenRouter capability upsert) moved the catalog
   * generation from `from` to `to`, and which then rebuilt on the new state. See
   * `registerCatalogSelfWrite()`; `storePayload()` adopts the body under `to`.
   */
  adopt?: { from: string; to: string };
};

/** Handed to every builder run: the generation it launched at, and its identity. */
export type CatalogBuildContext = { launchGeneration: string; buildId: number };

/**
 * A client with a short discovery timeout (Claude Code allows 3 s) must never
 * wait on a full rebuild. Once a cached 200 expires it is still served
 * immediately for up to this long while a background refresh repopulates it.
 * Bounded so a refresh that keeps failing cannot pin an old catalog forever —
 * past this window callers fall back to waiting, same as a cold cache.
 *
 * 24 h (was 30 s): every write that feeds the catalog already drops it through the
 * catalog generation, so an expired entry differs from a fresh build only by what no
 * write reports (another process, the 30-day synced-list freshness, the OpenRouter file).
 */
export const CATALOG_STALE_WHILE_REVALIDATE_MS = 24 * 60 * 60 * 1000;

/** A non-200 build result is cached at most this long, and never replaces a kept 200. */
export const CATALOG_ERROR_TTL_MS = 60_000;

/** After a failed background refresh, no new one starts for the same key for this long. */
export const CATALOG_REFRESH_FAILURE_BACKOFF_MS = 60_000;

/**
 * Schedules the stale-while-revalidate rebuild. Injected so the App Router route can
 * hand over Next's `after()` and a test can hand over a deterministic hook.
 *
 * The task returns a promise, so a scheduler that awaits it (as `after()` does) keeps
 * the runtime alive until the rebuild finishes.
 */
export type BackgroundRefreshScheduler = (task: () => Promise<unknown>) => void;

/**
 * Default scheduler: Next's `after()`, which runs the task once the response has been
 * flushed to the client.
 *
 * That flush guarantee is the whole point of #8728. The builder is overwhelmingly
 * synchronous under the single-threaded App Router, so a rebuild that starts before the
 * flush pins the event loop and the "served immediately" stale body only reaches the
 * client once the rebuild has finished — the stale path stops being cheap, which is what
 * it exists for. `setTimeout(…, 0)` defers by a macrotask but does not wait for the
 * flush, so it never delivered that guarantee.
 *
 * `after()` throws outside a Next request scope — the CLI/Electron server, unit tests —
 * so fall back to the macrotask there. Those callers have no response being flushed, so
 * the deferral is all they ever needed.
 */
export function defaultBackgroundRefreshScheduler(task: () => Promise<unknown>): void {
  try {
    after(task);
  } catch {
    setTimeout(() => {
      void task();
    }, 0);
  }
}

/**
 * Per-call knobs for `resolveCachedCatalogResponse`. The first two are cache-key
 * dimensions; the last two are injection points with production defaults.
 */
export type CatalogCacheOptions = {
  hideAutoCombos?: boolean;
  hideNoThinkVariants?: boolean;
  /** Public listing advertises only combos (`settings.exposeCombosOnly`). */
  exposeCombosOnly?: boolean;
  /** Lean catalog (`settings.leanCatalog`): auto/no-think/effort ids and dual prefixes dropped. */
  leanCatalog?: boolean;
  /** Management-only build that keeps operator-hidden models (`/api/models/catalog`). */
  revealHidden?: boolean;
  /**
   * Overrides `CATALOG_STALE_WHILE_REVALIDATE_MS` for this call only.
   *
   * Deliberately NOT the module-level policy accessor #9199 removed: there is no
   * setter, no module state, and no production caller passes it, so the bound stays
   * fixed at `CATALOG_STALE_WHILE_REVALIDATE_MS` for every real request and a failing
   * refresh still cannot pin an old catalog forever. It exists so a test can hold an entry in the stale branch while it
   * measures when the rebuild starts, instead of racing the real window.
   */
  getStaleWhileRevalidateMs?: () => number;
  /** Overrides `defaultBackgroundRefreshScheduler` for this call. */
  scheduleBackgroundRefresh?: BackgroundRefreshScheduler;
};

/**
 * Background refresh interval; overridden by `settings.cache.modelCatalogCacheTtlMs`.
 * After it, a cached 200 is still served at once while a background refresh runs (see
 * `CATALOG_STALE_WHILE_REVALIDATE_MS`).
 *
 * This does NOT govern post-write freshness — `invalidateDbCache()` bumps
 * `modelCatalogCacheVersion` on every settings/connections/combos/pricing write and
 * `dropCatalogCacheIfStateChanged()` drops the whole cache the moment it moves, so a
 * write is reflected on the very next read regardless of this value. What it governs is
 * the "nothing was written" case, where replaying a body built seconds ago is precisely
 * the point of the cache.
 *
 * It was 1500 ms, which was shorter than a single build: measured 2026-07-28 on the
 * production VPS, the builder takes ~49 s for a 1.3 MB / 2645-model catalog. Any two
 * requests more than 1.5 s apart therefore both missed the fresh window, and the second
 * fell into stale-while-revalidate — which rebuilds via `setTimeout(…, 0)` and, because
 * the builder is overwhelmingly synchronous under the single-threaded App Router, pins
 * the event loop so even the "served immediately" stale body only reaches the client
 * once the rebuild finishes. Net effect: ~50 s on essentially every call.
 *
 * 24 h (was 60 s): writes drop the catalog at once, so the interval only bounds how late
 * an unreported change shows. The settings schema allows up to 7 days
 * (`settingsSchemas.ts`), so the default stays within what an operator may configure.
 */
export const CATALOG_CACHE_TTL_MS_DEFAULT = 24 * 60 * 60 * 1000;

/** Cold-path wait bound for a coalesced catalog rebuild (#12627). Override with CATALOG_BUILD_TIMEOUT_MS. */
export const CATALOG_BUILD_TIMEOUT_MS_DEFAULT = 8_000;

function catalogBuildTimeoutMs(): number {
  const raw = process.env.CATALOG_BUILD_TIMEOUT_MS;
  if (!raw) return CATALOG_BUILD_TIMEOUT_MS_DEFAULT;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : CATALOG_BUILD_TIMEOUT_MS_DEFAULT;
}

// Bound both maps independently: cursor/auth/filter combinations can create many keys.
// Oversized responses still reach the caller without being retained.
const CATALOG_CACHE_MAX_ENTRIES = 64;
const CATALOG_CACHE_MAX_BYTES = 16 * 1024 * 1024;

class BoundedCatalogCache {
  private items = new Map<string, { entry: CachedCatalog; bytes: number }>();
  private bytes = 0;

  get(key: string): CachedCatalog | undefined {
    const value = this.items.get(key);
    if (!value) return undefined;
    this.items.delete(key);
    this.items.set(key, value);
    return value.entry;
  }

  /** Reads without touching the LRU order. */
  peek(key: string): CachedCatalog | undefined {
    return this.items.get(key)?.entry;
  }

  set(key: string, entry: CachedCatalog): void {
    // Two bytes per UTF-16 code unit bounds V8's one-/two-byte string storage.
    // Entry-count limits bound object/Map overhead independently of string size.
    const bytes =
      2 *
      (key.length +
        entry.body.length +
        Object.entries(entry.headers).reduce(
          (total, [name, value]) => total + name.length + value.length,
          0
        ));
    if (bytes > CATALOG_CACHE_MAX_BYTES) return;
    // An oversized refresh must preserve an existing bounded last-good entry.
    this.delete(key);
    while (
      this.items.size >= CATALOG_CACHE_MAX_ENTRIES ||
      this.bytes + bytes > CATALOG_CACHE_MAX_BYTES
    ) {
      this.delete(this.items.keys().next().value!);
    }
    this.items.set(key, { entry, bytes });
    this.bytes += bytes;
  }

  private delete(key: string): void {
    const value = this.items.get(key);
    if (!value) return;
    this.bytes -= value.bytes;
    this.items.delete(key);
  }

  clear(): void {
    this.items.clear();
    this.bytes = 0;
  }

  pruneExpired(now: number, staleWindowMs: number): void {
    for (const [key, { entry }] of this.items) {
      const retention = entry.status === 200 ? Math.max(0, staleWindowMs) : 0;
      if (entry.expiresAt <= now && (entry.status !== 200 || now - entry.expiresAt > retention)) {
        this.delete(key);
      }
    }
  }

  *entries(): IterableIterator<[string, CachedCatalog]> {
    for (const [key, { entry }] of this.items) yield [key, entry];
  }

  stats(): { entries: number; bytes: number } {
    return { entries: this.items.size, bytes: this.bytes };
  }
}

// Last-good has no TTL: timeout fallback deliberately survives the fresh/SWR
// windows, until LRU pressure or a catalog generation change removes the entry.
const catalogLastGood = new BoundedCatalogCache();

export class CatalogBuildTimeoutError extends Error {
  constructor() {
    super("catalog_build_timeout");
    this.name = "CatalogBuildTimeoutError";
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (label === "catalog_build_timeout") {
        reject(new CatalogBuildTimeoutError());
      } else {
        reject(new Error(label));
      }
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

const catalogCache = new BoundedCatalogCache();

/**
 * An in-flight build is bound to the catalog-state generation it started from
 * (`getModelCatalogCacheVersion()` at launch). After a write invalidates the
 * catalog, the generation moves on: a stale in-flight build must neither be
 * joined by new requests nor repopulate the now-current cache when it finishes.
 * It still resolves to its own original caller (that request legitimately waits
 * on it), just without being persisted.
 */
type InFlightBuild = {
  generation: string;
  buildId: number;
  promise: Promise<CachedCatalog>;
  lastKeptAt?: number;
  timeoutCount?: number;
  lastTimeoutCountedAt?: number;
};
const catalogInFlight = new Map<string, InFlightBuild>();

let _catalogBuilderRuns = 0;

function buildCatalogCacheKey(request: Request, catalogSettings?: CatalogCacheOptions): string {
  const url = new URL(request.url);
  const prefix = url.searchParams.get("prefix") || "";
  const apiKey = extractCatalogApiKey(request) || "";
  const isCodex = isCodexModelCatalogClient(request) ? "1" : "0";
  const configuredOnly = url.searchParams.get("configuredOnly") === "true" ? "1" : "0";
  const hideAuto = catalogSettings?.hideAutoCombos ? "1" : "0";
  const hideNoThink = catalogSettings?.hideNoThinkVariants ? "1" : "0";
  const page = catalogPageCacheKey(parseCatalogPage(request));
  const options = catalogOptionSuffix(catalogSettings);
  const auth = apiKey ? fingerprintCatalogAuthKey(apiKey) : "";
  return `${prefix}|${isCodex}|${auth}|${configuredOnly}|${hideAuto}|${hideNoThink}|${page}${options}`;
}

/** Append a suffix only for an enabled catalog option. */
function catalogOptionSuffix(catalogSettings?: CatalogCacheOptions): string {
  const reveal = catalogSettings?.revealHidden ? "|reveal" : "";
  const combosOnly = catalogSettings?.exposeCombosOnly ? "|combosOnly" : "";
  const lean = catalogSettings?.leanCatalog ? "|lean" : "";
  return `${reveal}${combosOnly}${lean}`;
}

// Tracks the model-catalog cache version (src/lib/db/readCache.ts) as of the last
// cache access. invalidateDbCache() bumps that version on every settings/connections/
// combos/pricing write; when it moves on, every memoized entry here was built from
// state that no longer holds, so drop them all rather than keying by version (which
// would leak one Map entry per version forever instead of ever pruning old ones).
export function getModelCatalogCacheVersion(): string {
  return `${getDatabaseCatalogVersion()}:${getCopilotRejectionCatalogVersion()}`;
}

/** The combined catalog generation (`db:copilot`) the cache keys its state on. */
export function getCatalogCacheGeneration(): string {
  return getModelCatalogCacheVersion();
}

let lastSeenCatalogCacheVersion = getModelCatalogCacheVersion();

let _nextBuildId = 0;

/**
 * Generation moves a build caused itself (the OpenRouter capability upsert inside the
 * builder), keyed by build identity: several builds for different keys can run at once.
 * While one is pending, the move from `from` to `to` is not treated as a write, so the
 * kept catalogs stay served instead of every caller starting a cold build.
 */
const pendingSelfWrites = new Map<number, { from: string; to: string }>();

/** Per cache key: when its last background refresh failed (backoff, see storePayload). */
const refreshFailedAt = new Map<string, number>();

/**
 * Called by the builder right after its own write, synchronously, with the generation
 * read just before (`before`) and just after (`after`) it. Registers the move only when the
 * build launched at `before` (no other write happened first) and has not registered one
 * yet. Returns true when registered; the builder must then rebuild and return `adopt`.
 */
export function registerCatalogSelfWrite(
  ctx: CatalogBuildContext | undefined,
  before: string,
  after: string
): boolean {
  if (!ctx || before === after || ctx.launchGeneration !== before) return false;
  if (pendingSelfWrites.has(ctx.buildId)) return false;
  pendingSelfWrites.set(ctx.buildId, { from: before, to: after });
  return true;
}

function isPendingSelfWriteMove(from: string, to: string): boolean {
  for (const pending of pendingSelfWrites.values()) {
    if (pending.from === from && pending.to === to) return true;
  }
  return false;
}

/**
 * Marks every entry not built at `generation` expired now, so its next call is served the
 * kept body at once with a background refresh (the stale path) instead of a cold build.
 * Entries already expired keep their own time. Copies, since entries are shared with
 * catalogLastGood.
 */
function markEntriesExpiredExcept(generation: string): void {
  const now = Date.now();
  for (const [key, entry] of [...catalogCache.entries()]) {
    if (entry.generation === generation || entry.expiresAt <= now) continue;
    catalogCache.set(key, { ...entry, expiresAt: now });
  }
}

/**
 * A build that moved the generation itself ended without adopting (non-200, rejected, or
 * no rebuild): accept its write as the new generation and keep the kept catalogs served
 * through the stale path. Does nothing if another write moved the generation meanwhile.
 */
function settleOwnSelfWrite(pending: { from: string; to: string }): void {
  if (
    lastSeenCatalogCacheVersion === pending.from &&
    getModelCatalogCacheVersion() === pending.to
  ) {
    lastSeenCatalogCacheVersion = pending.to;
    markEntriesExpiredExcept(pending.to);
  }
}

function onBuildRejected(buildId: number): void {
  const pending = pendingSelfWrites.get(buildId);
  pendingSelfWrites.delete(buildId);
  if (pending) settleOwnSelfWrite(pending);
}

function dropCatalogCacheIfStateChanged(): void {
  const currentVersion = getModelCatalogCacheVersion();
  if (currentVersion === lastSeenCatalogCacheVersion) return;
  // A build's own pending write is not a change to drop for: it settles in storePayload
  // or onBuildRejected.
  if (isPendingSelfWriteMove(lastSeenCatalogCacheVersion, currentVersion)) return;
  lastSeenCatalogCacheVersion = currentVersion;
  catalogCache.clear();
  catalogLastGood.clear();
  // Pending moves from older generations can no longer be adopted.
  pendingSelfWrites.clear();
  refreshFailedAt.clear();
  // Deliberately NOT clearing catalogInFlight: an in-flight build bound to the
  // previous generation is left to finish for its original caller, but the
  // generation check in the join path (below) keeps new requests from joining
  // it, and the generation check in storePayload keeps it from repopulating
  // the now-current cache. Clearing it here would just detach the entry while
  // the build still ran — wasted work with no correctness gain.
}

// Header sources mix Title-Case keys (diagnostic/cors headers built by app code) with
// lower-case ones (payload headers captured via the Fetch `Headers` iterator). A plain
// object spread keeps both casings as distinct keys, and the `Response` constructor
// then *appends* rather than overwrites them, producing comma-joined duplicates (e.g.
// request-id echoing "foo, foo"). Merge through a real `Headers` so `.set()` overwrites
// case-insensitively. Earlier sources are the base; the caller passes diagnostics last
// so per-request fields reflect the current request, not whichever one filled the cache.
export function mergeCatalogHeaders(
  ...sources: Array<Record<string, string> | undefined>
): Headers {
  const merged = new Headers();
  for (const source of sources) {
    if (!source) continue;
    for (const [key, value] of Object.entries(source)) {
      merged.set(key, value);
    }
  }
  return merged;
}

/**
 * Persist a freshly built payload — but only when the build still belongs to the
 * current catalog-state generation. A build that started before a write
 * invalidation (its `buildGeneration` is older than `getModelCatalogCacheVersion()`)
 * returns its entry to its original caller but must NOT repopulate the cache: the
 * payload reflects pre-write state and caching it would serve stale data.
 */
function storePayload(
  cacheKey: string,
  payload: CatalogPayload,
  buildGeneration: string,
  buildId: number
): CachedCatalog {
  const ok = payload.status === 200;
  const current = getModelCatalogCacheVersion();
  const pending = pendingSelfWrites.get(buildId);
  pendingSelfWrites.delete(buildId);
  let generation = buildGeneration;
  let adopted = false;
  if (pending) {
    const adopt = payload.adopt;
    if (
      ok &&
      adopt?.from === pending.from &&
      adopt.to === pending.to &&
      buildGeneration === pending.from &&
      current === pending.to
    ) {
      generation = pending.to;
      adopted = true;
    } else {
      settleOwnSelfWrite(pending);
    }
  }
  const entry: CachedCatalog = {
    body: payload.body,
    headers: payload.headers,
    status: payload.status,
    // An error is never kept for the full refresh interval.
    expiresAt:
      Date.now() + (ok ? payload.cacheTTL : Math.min(payload.cacheTTL, CATALOG_ERROR_TTL_MS)),
    generation,
  };
  // A failed result while a 200 is kept: the kept catalog stays served (stale path), and no
  // new refresh for this key starts before the backoff. Recorded before the orphan check, so
  // a failure that also settled its own self-write (generation left at `from`) still backs off.
  const kept = ok ? undefined : catalogCache.peek(cacheKey);
  const keptOk = kept?.status === 200;
  if (!ok && keptOk) {
    refreshFailedAt.set(cacheKey, Date.now());
    console.warn(
      `[catalog] Refresh for key "${cacheKey}" returned status ${payload.status}; keeping the previous catalog`
    );
  }
  // Cross-generation orphan: return entry to its original caller unchanged,
  // persist neither cache nor lastGood.
  if (generation !== current) return entry;
  if (adopted) {
    lastSeenCatalogCacheVersion = current;
    markEntriesExpiredExcept(current);
  }
  if (!ok) {
    if (!keptOk) catalogCache.set(cacheKey, entry);
    return entry;
  }
  refreshFailedAt.delete(cacheKey);
  catalogCache.set(cacheKey, entry);
  catalogLastGood.set(cacheKey, entry);
  return entry;
}

/**
 * Kick off a background rebuild so an expired-but-stale-eligible entry can be
 * refreshed without the current request waiting on it. Reuses catalogInFlight —
 * no second coalescing mechanism — so a concurrent cold/stale request for the
 * same key joins this refresh instead of starting another.
 *
 * The builder runs through `schedule` so the stale response that triggered this call
 * is handed back — flushed to the client, under the production scheduler — before the
 * builder's synchronous prologue runs; the whole point of this path is that the caller
 * does not pay for the rebuild.
 *
 * The tracked promise **rejects** on failure. catalogInFlight is shared with the
 * cold path: a caller whose entry aged past the stale window skips the stale
 * branch and awaits whatever promise it finds here, and resolving with the stale
 * entry would hand it a body it was no longer entitled to while disguising a
 * build failure as a 200. The rejection is pre-handled so this path can never
 * raise an unhandledRejection; a failed refresh simply never overwrites the entry.
 */
function startBackgroundRefresh(
  cacheKey: string,
  request: Request,
  buildPayload: CatalogBuilder,
  schedule: BackgroundRefreshScheduler
): void {
  if (catalogInFlight.has(cacheKey)) return; // a refresh for this key is already running
  const failedAt = refreshFailedAt.get(cacheKey);
  if (failedAt !== undefined && Date.now() - failedAt < CATALOG_REFRESH_FAILURE_BACKOFF_MS) return;

  const generation = getModelCatalogCacheVersion();
  const buildId = ++_nextBuildId;
  const refreshPromise: Promise<CachedCatalog> = new Promise((resolve, reject) => {
    schedule(() =>
      runBuilder(buildPayload, request, { launchGeneration: generation, buildId })
        .then(
          (payload) => {
            resolve(storePayload(cacheKey, payload, generation, buildId));
          },
          (err) => {
            refreshFailedAt.set(cacheKey, Date.now());
            onBuildRejected(buildId);
            throw err;
          }
        )
        .catch((err) => {
          console.error(
            `[catalog] Background stale-while-revalidate refresh failed for key "${cacheKey}":`,
            err
          );
          reject(err);
        })
    );
  });
  // Nobody on the stale path awaits this, so pre-handle the rejection; a cold-path
  // caller that joins it via catalogInFlight attaches its own handler and still
  // observes the failure.
  refreshPromise.catch(() => {});

  catalogInFlight.set(cacheKey, {
    generation,
    buildId,
    promise: refreshPromise,
    lastKeptAt: Date.now(),
    timeoutCount: 0,
  });
  refreshPromise
    .catch(() => {})
    .finally(() => {
      if (catalogInFlight.get(cacheKey)?.promise === refreshPromise)
        catalogInFlight.delete(cacheKey);
    });
}

/** The injected builder: gets the request and its build context. */
export type CatalogBuilder = (
  request: Request,
  ctx: CatalogBuildContext
) => Promise<CatalogPayload>;

function runBuilder(
  buildPayload: CatalogBuilder,
  request: Request,
  ctx: CatalogBuildContext
): Promise<CatalogPayload> {
  _catalogBuilderRuns++;
  return buildPayload(request, ctx);
}

async function awaitCatalogInFlight(
  cacheKey: string,
  inflight: InFlightBuild,
  corsHeaders: Record<string, string>,
  diagnosticHeaders: Record<string, string>
): Promise<Response> {
  let payload: CachedCatalog;
  try {
    payload = await withTimeout(inflight.promise, catalogBuildTimeoutMs(), "catalog_build_timeout");
  } catch (err) {
    if (!(err instanceof CatalogBuildTimeoutError)) {
      if (catalogInFlight.get(cacheKey)?.promise === inflight.promise) {
        catalogInFlight.delete(cacheKey);
      }
      throw err;
    }
    const lastGood = catalogLastGood.get(cacheKey);
    if (lastGood) {
      return catalogStringResponse(
        lastGood.body,
        mergeCatalogHeaders(corsHeaders, lastGood.headers, diagnosticHeaders, {
          "x-omniroute-catalog": "last-good",
        }),
        lastGood.status
      );
    }
    const boundMs = catalogBuildTimeoutMs();
    const shared = catalogInFlight.get(cacheKey);
    if (shared && shared.promise === inflight.promise) {
      const now = Date.now();
      // Concurrent waiters observe one expired build window. Counting each
      // waiter would replace a live build after just one busy timeout wave.
      if (
        shared.lastTimeoutCountedAt === undefined ||
        now - shared.lastTimeoutCountedAt >= boundMs
      ) {
        shared.timeoutCount = (shared.timeoutCount ?? 0) + 1;
        shared.lastTimeoutCountedAt = now;
      }
      shared.lastKeptAt = now;
    }
    const retryAfterSec = Math.max(1, Math.ceil((2 * boundMs) / 1000));
    const body = JSON.stringify(
      buildErrorBody(503, "catalog_build_timeout", undefined, {
        type: "service_unavailable",
      })
    );
    return catalogStringResponse(
      body,
      mergeCatalogHeaders(corsHeaders, diagnosticHeaders, {
        "x-omniroute-catalog": "build-timeout",
        "Retry-After": String(retryAfterSec),
      }),
      503
    );
  }
  return catalogStringResponse(
    payload.body,
    mergeCatalogHeaders(corsHeaders, payload.headers, diagnosticHeaders),
    payload.status
  );
}

/**
 * Resolve the cached catalog response for `request`, building it through
 * `buildPayload` when there is nothing fresh to serve.
 *
 * Returns `null` when the caller must build and handle errors itself — i.e. the
 * in-flight build rejected — so the error-response shape stays in the caller.
 */
export async function resolveCachedCatalogResponse(
  request: Request,
  headerSources: { corsHeaders: Record<string, string>; diagnosticHeaders: Record<string, string> },
  buildPayload: CatalogBuilder,
  catalogSettings?: CatalogCacheOptions
): Promise<Response> {
  const { corsHeaders, diagnosticHeaders } = headerSources;
  dropCatalogCacheIfStateChanged();

  const cacheKey = buildCatalogCacheKey(request, catalogSettings);
  const now = Date.now();
  const staleWindowMs =
    catalogSettings?.getStaleWhileRevalidateMs?.() ?? CATALOG_STALE_WHILE_REVALIDATE_MS;
  catalogCache.pruneExpired(now, staleWindowMs);
  const cached = catalogCache.get(cacheKey);

  if (cached && cached.expiresAt > now) {
    if (cached.status === 200) catalogLastGood.get(cacheKey);
    return catalogStringResponse(
      cached.body,
      mergeCatalogHeaders(corsHeaders, cached.headers, diagnosticHeaders),
      cached.status
    );
  }

  // Stale-while-revalidate: an expired entry is still served immediately as long as
  // (a) it was a successful build — a cached error replayed as "stale" would mask an
  // intermittent failure behind a fake success forever — and (b) it is within the
  // staleness window, so a refresh that keeps failing eventually falls through to the
  // cold-path wait instead of pinning ancient data.
  if (cached && cached.status === 200 && now - cached.expiresAt <= staleWindowMs) {
    catalogLastGood.get(cacheKey);
    startBackgroundRefresh(
      cacheKey,
      request,
      buildPayload,
      catalogSettings?.scheduleBackgroundRefresh ?? defaultBackgroundRefreshScheduler
    );
    return catalogStringResponse(
      cached.body,
      mergeCatalogHeaders(corsHeaders, cached.headers, diagnosticHeaders),
      cached.status
    );
  }

  const currentGeneration = getModelCatalogCacheVersion();
  let inflight = catalogInFlight.get(cacheKey);
  // Only join an in-flight build from the CURRENT generation. A build bound to an
  // older (pre-write) generation reflects stale state, so a new request starts a
  // fresh build instead of joining it.
  const boundMs = catalogBuildTimeoutMs();
  const existing = inflight;
  const joinable =
    !!existing &&
    // A build whose own pending write moved the generation is current in all but name.
    (existing.generation === currentGeneration ||
      pendingSelfWrites.get(existing.buildId)?.to === currentGeneration) &&
    Date.now() - (existing.lastKeptAt ?? 0) <= 3 * boundMs &&
    (existing.timeoutCount ?? 0) < 3;
  if (!joinable) {
    const generation = currentGeneration;
    const buildId = ++_nextBuildId;
    const promise = runBuilder(buildPayload, request, {
      launchGeneration: generation,
      buildId,
    }).then(
      (payload) => storePayload(cacheKey, payload, generation, buildId),
      (err) => {
        onBuildRejected(buildId);
        throw err;
      }
    );
    inflight = { generation, buildId, promise, lastKeptAt: Date.now(), timeoutCount: 0 };
    catalogInFlight.set(cacheKey, inflight);
    // `finally` returns a new promise that rejects with the build; handle it too, or a
    // rejected cold build raises an unhandledRejection.
    promise
      .finally(() => {
        if (catalogInFlight.get(cacheKey)?.promise === promise) catalogInFlight.delete(cacheKey);
      })
      .catch(() => {});
  }

  return awaitCatalogInFlight(cacheKey, inflight, corsHeaders, diagnosticHeaders);
}

// ── Test hooks ───────────────────────────────────────────────────────────────
// Not part of the public API; do not read from app code.

/** Resets the builder counter and every cached/in-flight entry. */
export function __resetCatalogBuilderRunsForTest(): void {
  _catalogBuilderRuns = 0;
  catalogCache.clear();
  catalogInFlight.clear();
  catalogLastGood.clear();
  pendingSelfWrites.clear();
  refreshFailedAt.clear();
  lastSeenCatalogCacheVersion = getModelCatalogCacheVersion();
}

/** How many builds have a self-write pending (see `registerCatalogSelfWrite`). */
export function __getPendingSelfWriteCountForTest(): number {
  return pendingSelfWrites.size;
}

/** Reads the entry a request would use, without touching the LRU order. */
export function __peekCatalogCacheEntryForTest(request: Request): CachedCatalog | undefined {
  return catalogCache.peek(buildCatalogCacheKey(request));
}

/** Retained-string accounting only; successful bodies may be shared across maps. */
export function __getCatalogCacheStatsForTest() {
  return { cache: catalogCache.stats(), lastGood: catalogLastGood.stats() };
}

/** Counts full builder executions — proves concurrent requests share one run (#6408). */
export function __getCatalogBuilderRunsForTest(): number {
  return _catalogBuilderRuns;
}

/**
 * Marks every cached entry as expired `msAgo` milliseconds ago instead of sleeping
 * out the real TTL. Pass more than CATALOG_STALE_WHILE_REVALIDATE_MS to simulate an
 * entry that has aged past the stale-serving window.
 */
export function __expireCatalogCacheForTest(msAgo = 1): void {
  const expiresAt = Date.now() - msAgo;
  for (const [key, entry] of [...catalogCache.entries()]) {
    catalogCache.set(key, { ...entry, expiresAt });
  }
}

/**
 * Seeds the entry a given request would read, for status/staleness combinations the
 * intentionally exception-resistant builder cannot be made to produce (e.g. a cached
 * non-200). Takes the Request so the cache-key format stays private to this module.
 */
export function __setCatalogCacheEntryForTest(request: Request, entry: CachedCatalog): void {
  catalogCache.set(buildCatalogCacheKey(request), entry);
}

/** Awaits any background refresh in flight, instead of guessing at a real-time sleep. */
export async function __flushCatalogBackgroundRefreshForTest(): Promise<void> {
  await Promise.all([...catalogInFlight.values()].map((entry) => entry.promise.catch(() => {})));
}

/**
 * Injects a synthetic in-flight rejection so the caller's catch branch (sanitized
 * error body) can be exercised deterministically — the builder core try/catches every
 * registry and DB read individually, so it is not a practical error-injection point.
 *
 * Deliberately does not self-clean the way production entries do: this promise is
 * already rejected at creation, so a cleanup callback would delete the map entry
 * within a microtask or two — before the caller's several-await auth check finishes —
 * silently swapping in a fresh cold build instead of the intended failure. The next
 * __resetCatalogBuilderRunsForTest() clears it.
 */
export function __forceCatalogInFlightRejectionForTest(request: Request, error: unknown): void {
  const rejected: Promise<CachedCatalog> = Promise.reject(error);
  rejected.catch(() => {}); // mark as handled — avoids an unhandledRejection warning
  // Bind to the current generation so the cold path still joins it (a stale
  // generation would be skipped as pre-write state and never awaited).
  catalogInFlight.set(buildCatalogCacheKey(request), {
    generation: getModelCatalogCacheVersion(),
    buildId: ++_nextBuildId,
    promise: rejected,
    lastKeptAt: Date.now(),
    timeoutCount: 0,
  });
}
