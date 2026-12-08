import createNextIntlPlugin from "next-intl/plugin";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { betterSqlite3AliasFor } from "./scripts/build/better-sqlite3-stub-flag.mjs";
import { normalizeBasePath } from "./scripts/build/normalizeBasePath.mjs";
import { macosDevExperimentalOverrides } from "./scripts/build/macosDevWorkaround.mjs";
import { shouldBuildStandalone } from "./scripts/build/backendOnlyPages.mjs";
import {
  filterKnownInfrastructureWarnings,
  isNextIntlExtractorDynamicImportWarning,
} from "./scripts/build/knownBuildWarnings.mjs";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");
const LOCALE_MESSAGES_JSON = /[\\/]src[\\/]i18n[\\/]messages[\\/][^\\/]+\.json$/;
const distDir = process.env.NEXT_DIST_DIR || ".build/next";
const projectRoot = dirname(fileURLToPath(import.meta.url));
const scriptSrc =
  process.env.NODE_ENV === "development"
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob: https://static.cloudflareinsights.com"
    : "script-src 'self' 'unsafe-inline' blob: https://static.cloudflareinsights.com";
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  scriptSrc,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com data:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob:",
  // `ws:` is permitted scheme-wide (mirroring the bare `wss:` already allowed) so the
  // dashboard can open `ws://<lan-or-tailscale-host>:*` to its own Live WS server when
  // OmniRoute is reached from a non-loopback host. Same-origin HTTP fetches stay covered
  // by `'self'`; the loopback origins remain listed explicitly for clarity. (#5083)
  "connect-src 'self' http://localhost:* http://127.0.0.1:* ws://localhost:* ws://127.0.0.1:* https: ws: wss:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
].join("; ");
const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy,
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
];

// OMNIROUTE_BUILD_PROFILE=minimal physically removes three optional privileged
// modules (Zed keychain import, Cloud Sync, 9router installer) from the built
// bundle by aliasing them to feature-disabled stubs.
// The resulting artifact is intended to be published as `omniroute-secure`
// for security-sensitive environments. See docs/security/SOCKET_DEV_FINDINGS.md.
const isMinimalBuild = process.env.OMNIROUTE_BUILD_PROFILE === "minimal";

const minimalBuildAliases = isMinimalBuild
  ? {
      "@/lib/zed-oauth/keychain-reader": "./src/lib/zed-oauth/keychain-reader.stub.ts",
      "@/lib/cloudSync": "./src/lib/cloudSync.stub.ts",
      "@/lib/services/installers/ninerouter": "./src/lib/services/installers/ninerouter.stub.ts",
    }
  : {};

function readTimeoutMs(...values) {
  for (const value of values) {
    const normalized = typeof value === "string" ? value.trim() : value;
    if (normalized == null || normalized === "") continue;
    const parsed = Number(normalized);
    if (Number.isFinite(parsed) && parsed >= 0) return Math.floor(parsed);
  }
  return 600_000;
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Opt-in subpath deployment behind a reverse proxy (e.g. nginx/Caddy serving
  // OmniRoute under https://host/omniroute/). Empty by default so root-path
  // deployments are unaffected. Next.js strips this prefix from `pathname`
  // before route matching, so authz classification (classifyRoute/isLocalOnlyPath)
  // keeps operating on un-prefixed paths — see src/server/authz/pipeline.ts for
  // the two redirect call sites that re-add it via `request.nextUrl.basePath`.
  basePath: normalizeBasePath(process.env.OMNIROUTE_BASE_PATH),
  // Next 16 (both webpack and Turbopack) app-router renders SSR asset URLs from
  // `assetPrefix` ALONE — basePath only affects routing/links. Without mirroring
  // it here, a subpath build emits /_next/static shell references that 404
  // behind a reverse proxy. The Docker runtime patcher (ensure-docker-base-path)
  // rewrites the same knob for prebuilt root-path images.
  assetPrefix: normalizeBasePath(process.env.OMNIROUTE_BASE_PATH) || undefined,
  // Client-visible mirror of basePath for fetch/EventSource rewriting under reverse
  // proxies (installBasePathFetch), and for client display helpers (useDisplayBaseUrl)
  // that append the subpath to window.location.origin when building curl/endpoint
  // examples. Empty by default (root deploys unchanged).
  env: {
    NEXT_PUBLIC_OMNIROUTE_BASE_PATH: normalizeBasePath(process.env.OMNIROUTE_BASE_PATH),
    // Deployment identity for the PWA service worker URL (PwaRegister):
    // a browser holding a worker from an older deployment must see a
    // different /sw.js?v=<id> URL so the browser treats it as an update
    // instead of keeping the old generation in control. Falls back to a
    // value that is unique per build run when git is absent (CI tarball).
    NEXT_PUBLIC_SW_BUILD_ID:
      process.env.OMNIROUTE_SW_BUILD_ID || process.env.SOURCE_VERSION || `${Date.now()}`,
  },
  distDir,
  // Turbopack config: redirect native modules to stubs at build time
  turbopack: {
    root: projectRoot,
    resolveAlias: {
      // better-sqlite3 → build-time stub ONLY where the build worker actually
      // aborts while tracing the native addon (SIGABRT at worker teardown,
      // #10060); opt in with OMNIROUTE_BETTER_SQLITE3_STUB=1. The alias used to
      // be unconditional on the premise that serverExternalPackages still won
      // at runtime — it does not: resolveAlias rewrites the request before the
      // externals check, so the stub was bundled and EVERY route answered 500
      // (#11343). See scripts/build/better-sqlite3-stub-flag.mjs.
      ...betterSqlite3AliasFor(process.env),
      ...minimalBuildAliases,
    },
    // src/lib/agentSkills/generator.ts builds its fs base path from a runtime
    // `outputDir` parameter (`path.join(process.cwd(), outputDir)`), which is
    // NOT a compile-time literal, so Turbopack's build-time file-tracing
    // analyzer can't statically narrow the several dynamic readdirSync/rmSync/
    // readFileSync/writeFileSync call sites a few lines below and falls back
    // to an "Overly broad patterns... matches N files" warning — once per
    // Next.js entry point that imports the module (/api/agent-skills/generate,
    // /api/cli-tools/pi-settings). The fs access is legitimate and bounded
    // (skills/<id>/SKILL.md, ~48 known IDs), so this is a known-benign,
    // expected diagnostic — suppress it here rather than fight the analyzer,
    // mirroring the isNextIntlExtractorDynamicImportWarning precedent below
    // for the webpack path. (#6582)
    // open-sse/services/compression/ruleLoader.ts and
    // .../engines/rtk/filterLoader.ts both define an identical
    // getModuleDir() helper that walks up directories via
    // path.resolve(anchor) + fs.existsSync(...) in a loop with a
    // non-literal argument — the same dynamic-path fs access pattern as
    // the agentSkills case above, but not covered by that narrower
    // allowlist glob, so the "Overly broad patterns..." warning kept
    // firing (610 times, once per entry point transitively importing the
    // compression module). Same known-benign, bounded fs access;
    // suppressed here rather than fought. (#7051, follow-up to #6582)
    ignoreIssue: [
      {
        path: "**/src/lib/agentSkills/**",
        description: /Overly broad patterns can lead to build performance issues/,
      },
      {
        path: "**/open-sse/services/compression/**",
        description: /Overly broad patterns can lead to build performance issues/,
      },
    ],
  },
  ...(shouldBuildStandalone(process.env) ? { output: "standalone" } : {}),
  compress: true,
  productionBrowserSourceMaps: false,
  // Issue #67: enable React Compiler — automates memoization, removes manual useCallback/useMemo debt.
  // See: https://next.dev/blog/react-compiler
  reactCompiler: true,
  // OmniRoute is a proxy for AI APIs — request bodies routinely include
  // multi-MB payloads (vision models, image edits, base64-encoded files,
  // long chat histories with embedded images). Next.js's Server Action
  // handler intercepts POSTs with multipart/form-data or
  // x-www-form-urlencoded content-types and enforces a 1 MB cap that
  // surfaces as a 413 with a confusing "Server Actions" hint, even on
  // pure route handlers. 50 MB matches what most upstream LLM providers
  // accept for image-bearing requests; tune via env if a deployment needs
  // more.
  experimental: {
    // macOS development only: avoid the EBADF spawn failures of Next's TypeScript
    // CLI and static-path worker (see scripts/build/macosDevWorkaround.mjs).
    ...macosDevExperimentalOverrides(),
    serverActions: {
      bodySizeLimit: process.env.OMNIROUTE_SERVER_ACTIONS_BODY_LIMIT || "50mb",
    },
    // Next preloads every route module at startup by default. With ~1000 pages and API routes
    // that kept the event loop busy compiling modules for ~3s after boot (racing the first
    // requests and the health probe) and pinned all of them in memory. Routes now load on first
    // use; build with OMNIROUTE_PRELOAD_ENTRIES=1 to restore eager preloading.
    preloadEntriesOnStart: process.env.OMNIROUTE_PRELOAD_ENTRIES === "1",
    // Reduce peak heap during production builds (Next.js 15+).
    webpackMemoryOptimizations: true,
    // Run webpack in a separate Node worker, lowering main-process memory.
    webpackBuildWorker: true,
    // Next.js proxy (middleware) has a default 10MB body clone limit. File
    // uploads (OpenAI-compatible /v1/files) routinely exceed this. Match the
    // 512 MB server-side cap; tune via env if needed.
    proxyClientMaxBodySize: process.env.NEXT_PROXY_BODY_LIMIT || "512mb",
    // Next's internal router proxy defaults to 30s when this is unset. OmniRoute
    // can legitimately hold non-streaming chat requests open for minutes while an
    // upstream provider finishes, so reuse the existing request-timeout knobs.
    proxyTimeout: readTimeoutMs(process.env.REQUEST_TIMEOUT_MS, process.env.FETCH_TIMEOUT_MS),
    // PR-2 of diegosouzapw/OmniRoute#3932: tree-shake barrel re-exports so
    // route bundles don't pull in 14 locale files, every lucide-react icon,
    // or the full date-fns surface when only one helper is used.
    //
    // NOTE: this list must only contain EXTERNAL barrel libraries. Do NOT add
    // the internal `@omniroute/open-sse` workspace here: optimizePackageImports
    // makes Next.js resolve every export of the package's barrel at build time,
    // and open-sse's `index.ts` re-exports the entire streaming engine
    // (executors/translators/services/handlers/mcp-server — thousands of
    // modules). Combined with the #3501 god-file splits (which multiplied the
    // re-export edges), this drove the webpack production pass into a heap
    // runaway that OOM'd even at a 28 GB --max-old-space-size (RSS pinned at the
    // ceiling in a GC death-spiral). Removing it keeps the build's heap bounded.
    // optimizePackageImports is designed for external libs, not workspaces.
    // Exception: `@omniroute/ui-kit` (KEA-7886) — a flat barrel (62 exports over
    // 73 files, no deep re-export graph); the spike and Task 2 production builds
    // stayed at the base's 232 warnings with no heap growth. open-sse stays out.
    optimizePackageImports: [
      "lobehub/icons",
      "@lobehub/icons",
      "lucide-react",
      "@omniroute/ui-kit",
      "date-fns",
      "lodash",
      "lodash-es",
      "next-intl",
    ],
  },
  outputFileTracingRoot: projectRoot,
  outputFileTracingIncludes: {
    // Migration SQL and compression rule/filter JSON files are read via fs at
    // runtime and are NOT always auto-traced by webpack/turbopack.
    "/*": [
      "./src/lib/db/migrations/**/*",
      "./open-sse/services/compression/engines/rtk/filters/**/*.json",
      "./open-sse/services/compression/rules/**/*.json",
      // sql.js WASM is loaded at runtime by the sqljsAdapter fallback tier
      // (better-sqlite3 → node:sqlite → sql.js). Next traces sql-wasm.js but can
      // omit the runtime sql-wasm.wasm asset from the standalone bundle.
      "./node_modules/sql.js/dist/sql-wasm.wasm",
      // tiktoken is server-externalized below so Node selects its CommonJS entry.
      // That entry reads the tokenizer WASM beside itself at runtime.
      "./node_modules/tiktoken/tiktoken_bg.wasm",
    ],
  },
  outputFileTracingExcludes: {
    // Planning/task docs, tests, and non-production worktrees are not runtime assets
    // and break standalone copies when broad NFT tracing pulls the whole repository into memory.
    // Using "**/*" ensures the exclusion applies across all app and API routes, not just "/".
    "**/*": [
      // The env repair route bundles its helpers. npm packaging copies the template separately.
      "./.env.example",
      "./scripts/dev/sync-env.mjs",
      "**/.git/**",
      "**/.eslintcache",
      "**/_tasks/**",
      "**/_references/**",
      "**/_ideia/**",
      "**/_mono_repo/**",
      "**/coverage/**",
      "**/test-results/**",
      "**/playwright-report/**",
      "**/app.__qa_backup/**",
      "**/tests/**",
      "**/logs/**",
      "**/.claude/**",
      "**/.opencode/**",
      "**/.scratch/**",
      "**/.agents/**",
      "**/.slim/**",
      "**/packages/**",
      "**/.tmp/**",
      "**/docs/**",
    ],
  },
  serverExternalPackages: [
    "pino",
    "pino-pretty",
    "thread-stream",
    "pino-abstract-transport",
    "better-sqlite3",
    // sql.js WASM is resolved at runtime via createRequire(); Next's static
    // analysis can't follow _require.resolve("sql.js/package.json") and spams
    // build warnings.  Externalizing silences them without changing behaviour.
    "sql.js",
    // tiktoken's node build reads tiktoken_bg.wasm via __dirname-relative
    // fs.readFileSync at import time. When bundled (webpack or Turbopack), the
    // wasm asset is not traced into the server chunk / the ESM entry's module
    // graph omits the runtime asset, and page-data collection for any route
    // importing the vendored ChatGPT Web tokenizer (e.g. /api/providers) fails
    // with "Missing tiktoken_bg.wasm". Externalizing keeps Node's CommonJS
    // require at runtime, where node_modules/tiktoken/tiktoken_bg.wasm
    // resolves normally.
    "tiktoken",
    "node-machine-id",
    "keytar",
    "wreq-js",
    "zod",
    // jsdom relies on Node class relationships that Turbopack's server-chunk transform can break
    // (observed as "Class extends value undefined" during Vertex metadata sync). Keep the native
    // package boundary; standalone file tracing still copies the runtime dependency.
    "jsdom",
    "@huggingface/transformers",
    // copilot-m365-web.ts imports 'ws' as a client-side WebSocket. When bundled,
    // ws cannot resolve its 'bufferutil' native addon (frame masking) and throws
    // TypeError: b.mask is not a function on the first outgoing frame, causing
    // every chat request to time out at the stream-readiness watchdog. (#6062)
    "ws",
    "bufferutil",
    "utf-8-validate",
    // The SDK's client graph has a module-level `class extends Client` cycle
    // against the TLA Client module. Bundled into route chunks it throws
    // "Cannot access 'l' before initialization" during evaluation and every
    // /api/mcp/stream initialize answers HTTP 500. Node's native ESM loader
    // resolves the same circular graph via live bindings, so keep the SDK
    // out of the webpack server bundle.
    "@modelcontextprotocol/sdk",
    // @simplewebauthn/server reaches tsyringe through its nested @peculiar/x509 2.x,
    // which needs the reflect-metadata polyfill loaded first; the library's own
    // certificate helpers import it right before @peculiar/x509. Turbopack's
    // production scope hoisting merges tsyringe with @peculiar/asn1-schema into one
    // module group, so an earlier asn1 import evaluates tsyringe before that
    // polyfill import and page-data collection for /api/auth/passkey/* fails with
    // "tsyringe requires a reflect polyfill". Node's loader keeps the import order.
    "@simplewebauthn/server",
    "child_process",
    "fs",
    "path",
    "os",
    "crypto",
    "net",
    "tls",
    "http",
    "https",
    "stream",
    "buffer",
    "util",
    "process",
  ],
  transpilePackages: ["@omniroute/open-sse", "@lobehub/icons", "@omniroute/ui-kit"],
  allowedDevOrigins: ["localhost", "127.0.0.1", "192.168.0.250"],
  typescript: {
    // TODO: Re-enable after fixing all sub-component useTranslations scope issues
    ignoreBuildErrors: true,
  },
  webpack(config, { dev, webpack }) {
    // Production webpack builds skip the persistent filesystem cache unless
    // OMNIROUTE_WEBPACK_BUILD_CACHE=1. With the cache on, webpack keeps every
    // module's build and codegen result in memory and then serializes the whole
    // graph to .build/next/cache/webpack; measured on this repo that adds about
    // 2.5 GB to peak build RSS at a 6144 MB heap cap. A clean CI or Docker build
    // starts with an empty cache and never reads it back; only repeat builds on the
    // same tree or BuildKit host do.
    if (!dev && process.env.OMNIROUTE_WEBPACK_BUILD_CACHE !== "1") {
      config.cache = false;
    }
    config.ignoreWarnings = [
      ...(config.ignoreWarnings || []),
      isNextIntlExtractorDynamicImportWarning,
    ];
    // Locale catalogs (src/i18n/messages/*.json) are only ever read whole, through
    // the dynamic import in src/i18n/request.ts. As `json` modules webpack keeps
    // every catalog as an object tree, tracks an export for every nested key and
    // generates code from it, about 1 GB of server compile heap for 67 catalogs.
    // As `asset/source` each catalog stays a string (validated and minified by
    // the loader) and request.ts parses it on first use. Turbopack does not read
    // this hook and still imports the catalogs as JSON.
    config.module = config.module || {};
    config.module.rules = [
      ...(config.module.rules || []),
      {
        test: LOCALE_MESSAGES_JSON,
        type: "asset/source",
        use: [{ loader: join(projectRoot, "scripts/build/localeMessagesLoader.cjs") }],
      },
    ];
    const infrastructureLogging = config.infrastructureLogging || {};
    config.infrastructureLogging = {
      ...infrastructureLogging,
      console: filterKnownInfrastructureWarnings(infrastructureLogging.console || console),
    };
    const nextDefaultSplitChunks = config.optimization?.splitChunks;
    config.optimization = config.optimization || {};
    config.optimization.splitChunks = {
      ...config.optimization.splitChunks,
      cacheGroups: {
        ...(config.optimization.splitChunks?.cacheGroups || {}),
        recharts: {
          test: /[\\/]node_modules[\\/]recharts[\\/]/,
          name: "vendor-recharts",
          chunks: "all",
          priority: 20,
        },
        lobeIcons: {
          test: /[\\/]node_modules[\\/]@lobehub[\\/]icons[\\/]/,
          name: "vendor-lobe-icons",
          chunks: "all",
          priority: 20,
        },
        monaco: {
          test: /[\\/]node_modules[\\/]monaco-editor[\\/]/,
          name: "vendor-monaco",
          chunks: "all",
          priority: 20,
        },
        xyflow: {
          test: /[\\/]node_modules[\\/]@xyflow[\\/]/,
          name: "vendor-xyflow",
          chunks: "all",
          priority: 20,
        },
        // PR-2 of diegosouzapw/OmniRoute#3932: isolate the heavy long-tail
        // vendor chunks that only some routes actually need, so dashboard
        // pages don't pay for the docs bundle (or vice versa).
        nextIntl: {
          test: /[\\/]node_modules[\\/]next-intl[\\/]/,
          name: "vendor-next-intl",
          chunks: "all",
          priority: 25,
        },
        comboGraph: {
          test: /[\\/]node_modules[\\/]@?dagre[\\/]|[\\/]node_modules[\\/]@?elkjs[\\/]/,
          name: "vendor-combo-graph",
          chunks: "all",
          priority: 20,
        },
      },
    };
    // Next's development defaults are tuned for incremental route compilation.
    // Retain the custom vendor topology for production without imposing it on dev.
    if (dev) config.optimization.splitChunks = nextDefaultSplitChunks;

    if (isMinimalBuild) {
      // Mirror the turbopack.resolveAlias entries for webpack-built artifacts.
      // NormalModuleReplacementPlugin swaps the real module for a stub before
      // webpack resolves it, so the privileged source files are never compiled
      // into the standalone output.
      // BUGFIX (Chat 327, D-1): resource.request resolves relative to the
      // *importing file's* directory, not the project root -- a bare
      // "./src/..." string only worked for imports from projectRoot itself.
      // Use an absolute path (import.meta.url-derived projectRoot, already
      // defined above) so this resolves correctly regardless of which file
      // does the importing.
      const replacements = [
        [
          /^@\/lib\/zed-oauth\/keychain-reader$/,
          join(projectRoot, "src/lib/zed-oauth/keychain-reader.stub.ts"),
        ],
        [/^@\/lib\/cloudSync$/, join(projectRoot, "src/lib/cloudSync.stub.ts")],
        [
          /^@\/lib\/services\/installers\/ninerouter$/,
          join(projectRoot, "src/lib/services/installers/ninerouter.stub.ts"),
        ],
      ];
      for (const [pattern, stubPath] of replacements) {
        config.plugins.push(
          new webpack.NormalModuleReplacementPlugin(pattern, (resource) => {
            resource.request = stubPath;
          })
        );
      }
    }

    return config;
  },
  images: {
    unoptimized: true,
    // #20818: Next builds an ImageOptimizerCache for every /_next/image request, before it
    // checks `unoptimized`, and that constructor starts a disk LRU that mkdirs
    // <distDir>/cache/images. On a global npm install served by an account that cannot write
    // the install tree (systemd ProtectSystem=full), that mkdir fails inside the package. With
    // unoptimized images the disk cache is never read or written, so 0 turns it off.
    maximumDiskCacheSize: 0,
  },

  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // G-10: allow OmniRoute's own dashboard to embed the 9Router UI via our reverse proxy.
      // `frame-ancestors 'self'` overrides the global `frame-ancestors 'none'` only for this
      // path. The route is already LOCAL_ONLY (routeGuard.ts) so remote origins cannot reach it.
      {
        source: "/dashboard/providers/services/:name/embed/:path*",
        headers: [{ key: "Content-Security-Policy", value: "frame-ancestors 'self'" }],
      },
    ];
  },

  async redirects() {
    return [
      // Dashboard routes
      {
        source: "/dashboard/providers/freepik",
        destination: "/dashboard/providers/magnific",
        permanent: true,
      },
    ];
  },

  async rewrites() {
    return [
      {
        source: "/chat/completions",
        destination: "/api/v1/chat/completions",
      },
      {
        source: "/responses",
        destination: "/api/v1/responses",
      },
      {
        source: "/responses/:path*",
        destination: "/api/v1/responses/:path*",
      },
      {
        source: "/models",
        destination: "/api/v1/models",
      },
      {
        source: "/v1/v1/:path*",
        destination: "/api/v1/:path*",
      },
      {
        source: "/v1/v1",
        destination: "/api/v1",
      },
      {
        source: "/codex/:path*",
        destination: "/api/v1/responses",
      },
      {
        source: "/v1/:path*",
        destination: "/api/v1/:path*",
      },
      {
        source: "/v1",
        destination: "/api/v1",
      },
      // CLIProxyAPI management compatibility (T3 Code `cliproxy` usage source and other
      // CLIProxyAPI management clients). Authz: src/proxy.ts matcher + classify.ts alias.
      {
        source: "/v0/management/:path*",
        destination: "/api/v0/management/:path*",
      },
      {
        source: "/v1beta/:path*",
        destination: "/api/v1beta/:path*",
      },
      {
        source: "/v1beta",
        destination: "/api/v1beta",
      },
      // Issue #6405 follow-up: unknown root-level paths must return JSON 404,
      // not the dashboard HTML shell. Rewrite the missing prefixes under /api/*
      // so they hit the /api/[...omnirouteApiCatchAll] route (#6424) — which
      // returns application/json with error.type === "not_found". Real /api/*
      // routes take precedence over the catch-all, so any future
      // /api/anthropic/*, /api/openai/*, /api/metrics, /api/debug endpoints
      // still match first.
      {
        source: "/anthropic/:path*",
        destination: "/api/anthropic/:path*",
      },
      {
        source: "/openai/:path*",
        destination: "/api/openai/:path*",
      },
      {
        source: "/metrics",
        destination: "/api/metrics",
      },
      {
        source: "/debug",
        destination: "/api/debug",
      },
      {
        source: "/.env",
        destination: "/api/.env",
      },
    ];
  },
};

export default withNextIntl(nextConfig);
