#!/usr/bin/env node
/**
 * Dashboard I/O probe: measures how much disk I/O and time each request of the API Manager
 * and Quota dashboard pages costs on a running OmniRoute container, and how large the
 * database is. Run it INSIDE the container (it reads /proc of the server process).
 *
 *   docker exec -i -e OMNI_PASSWORD='…' <container> node --input-type=module - < dashboard-io-probe.mjs
 *
 * Options (env):
 *   OMNI_PASSWORD   dashboard password; the probe logs in itself (never printed)
 *   OMNI_COOKIE     alternative: the `auth_token` cookie value, if login needs MFA
 *   PROBE_BASE      server URL (default http://127.0.0.1:$PORT, PORT read from the server)
 *   PROBE_DB        SQLite file (default $DATA_DIR/storage.sqlite of the server process)
 *   PROBE_LIVE_QUOTA=1  also call GET /api/usage/<connectionId> for every connection, as the
 *                   Quota page does. This contacts your providers' quota endpoints.
 *   PROBE_WATCH=<s> instead of probing, print container I/O every second for <s> seconds, so
 *                   you can open pages in the browser and watch what each one costs.
 *
 * Read-only: GET requests only, the database opened read-only. Output is plain text to paste.
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";

const SELF = process.pid;

/** Every process in the container except this probe, with its cmdline and /proc/<pid>/io. */
function processes() {
  const out = [];
  for (const entry of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(entry) || Number(entry) === SELF) continue;
    try {
      const cmd = fs.readFileSync(`/proc/${entry}/cmdline`, "utf8").split("\0").join(" ").trim();
      const io = Object.fromEntries(
        fs
          .readFileSync(`/proc/${entry}/io`, "utf8")
          .trim()
          .split("\n")
          .map((line) => line.split(":").map((part) => part.trim()))
          .map(([key, value]) => [key, Number(value)])
      );
      out.push({ pid: Number(entry), cmd, io });
    } catch {
      // Process gone, or not readable as this user: skip it.
    }
  }
  return out;
}

function ioTotals() {
  const total = { read_bytes: 0, write_bytes: 0, rchar: 0, wchar: 0, syscr: 0, syscw: 0 };
  for (const proc of processes())
    for (const key of Object.keys(total)) total[key] += proc.io[key] || 0;
  return total;
}

function diff(after, before) {
  return Object.fromEntries(Object.keys(after).map((key) => [key, after[key] - before[key]]));
}

function mb(bytes) {
  return (bytes / (1024 * 1024)).toFixed(2);
}

function serverProcess() {
  const procs = processes();
  return (
    procs.find((p) => /server-ws\.mjs|server\.js/.test(p.cmd)) ??
    procs.find((p) => /run-standalone/.test(p.cmd)) ??
    null
  );
}

function serverEnv(pid) {
  try {
    return Object.fromEntries(
      fs
        .readFileSync(`/proc/${pid}/environ`, "utf8")
        .split("\0")
        .filter(Boolean)
        .map((pair) => [pair.slice(0, pair.indexOf("=")), pair.slice(pair.indexOf("=") + 1)])
    );
  } catch {
    return {};
  }
}

const server = serverProcess();
const env = server ? serverEnv(server.pid) : {};
const base = process.env.PROBE_BASE || `http://127.0.0.1:${env.PORT || process.env.PORT || 20128}`;
const dataDir = env.DATA_DIR || process.env.DATA_DIR || "/app/data";
const dbPath = process.env.PROBE_DB || path.join(dataDir, "storage.sqlite");

console.log(`# OmniRoute dashboard I/O probe  ${new Date().toISOString()}`);
console.log(`server pid: ${server ? server.pid : "not found"}  base: ${base}`);
if (server) {
  try {
    const rss = fs.readFileSync(`/proc/${server.pid}/status`, "utf8").match(/VmRSS:\s+(\d+)/);
    if (rss) console.log(`server RSS: ${(Number(rss[1]) / 1024).toFixed(0)} MiB`);
  } catch {
    /* not readable */
  }
}

if (process.env.PROBE_WATCH) {
  const seconds = Number(process.env.PROBE_WATCH) || 60;
  console.log(
    `\nwatching ${seconds}s; per second: disk read MB, disk write MB, read() MB, write() MB`
  );
  let prev = ioTotals();
  for (let i = 1; i <= seconds; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const now = ioTotals();
    const d = diff(now, prev);
    prev = now;
    if (d.read_bytes || d.write_bytes || d.rchar > 1 << 20 || d.wchar > 1 << 20) {
      console.log(
        `t+${String(i).padStart(3)}s  disk r ${mb(d.read_bytes)}  disk w ${mb(d.write_bytes)}  read() ${mb(d.rchar)}  write() ${mb(d.wchar)}`
      );
    }
  }
  process.exit(0);
}

// ── Requests the pages make ─────────────────────────────────────────────────
let cookie = process.env.OMNI_COOKIE ? `auth_token=${process.env.OMNI_COOKIE}` : "";
if (!cookie && process.env.OMNI_PASSWORD) {
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ password: process.env.OMNI_PASSWORD }),
    redirect: "manual",
  });
  const setCookie = res.headers.getSetCookie?.() ?? [];
  const token = setCookie.map((c) => c.split(";")[0]).find((c) => c.startsWith("auth_token="));
  if (token) cookie = token;
  else
    console.log(`\nlogin did not return a session (HTTP ${res.status}); set OMNI_COOKIE instead`);
}
if (!cookie) {
  console.log("\nno session: set OMNI_PASSWORD or OMNI_COOKIE to measure the page requests");
  databaseReport();
  process.exit(0);
}

async function measure(url) {
  const before = ioTotals();
  const started = performance.now();
  let status = 0;
  let bytes = 0;
  try {
    const res = await fetch(`${base}${url}`, { headers: { cookie }, redirect: "manual" });
    status = res.status;
    bytes = (await res.arrayBuffer()).byteLength;
  } catch (error) {
    status = `ERR ${error.cause?.code || error.message}`;
  }
  const ms = performance.now() - started;
  // Let writes the request triggered (call logs, WAL) land before reading the counters.
  await new Promise((resolve) => setTimeout(resolve, 300));
  return { url, status, ms, bytes, io: diff(ioTotals(), before) };
}

function report(result, label) {
  const { io } = result;
  console.log(
    `${label.padEnd(5)} ${String(result.status).padEnd(4)} ${result.ms.toFixed(0).padStart(6)} ms  body ${mb(result.bytes).padStart(7)} MB  disk r ${mb(io.read_bytes).padStart(8)}  disk w ${mb(io.write_bytes).padStart(8)}  read() ${mb(io.rchar).padStart(8)}  write() ${mb(io.wchar).padStart(8)}  ${result.url}`
  );
}

const idleBefore = ioTotals();
await new Promise((resolve) => setTimeout(resolve, 3000));
const idle = diff(ioTotals(), idleBefore);
console.log(
  `\n## Idle baseline (3 s, no probe requests): disk r ${mb(idle.read_bytes)} MB, disk w ${mb(idle.write_bytes)} MB, read() ${mb(idle.rchar)} MB, write() ${mb(idle.wchar)} MB`
);

const PAGES = {
  "API Manager (/dashboard/api-manager)": [
    "/api/keys",
    "/api/key-templates",
    "/api/combos",
    "/api/providers",
    "/api/models?all=true",
    "/v1/models",
    "/api/sessions",
    "/api/quota/pools",
    "/api/quota/groups",
    "/api/usage/analytics?range=all&view=apiKeys",
    "/api/usage/analytics?range=30d&view=apiKeys",
  ],
  "Quota (/dashboard/quota)": [
    "/api/settings",
    "/api/providers",
    "/api/providers/quota-windows",
    "/api/usage/provider-limits",
  ],
};

console.log(
  "\n## Page requests, each sent twice (cold, warm). MB columns: disk = real disk, read()/write() = all file and socket syscalls, summed over the container"
);
for (const [page, urls] of Object.entries(PAGES)) {
  console.log(`\n### ${page}`);
  for (const url of urls) {
    report(await measure(url), "cold");
    report(await measure(url), "warm");
  }
}

if (process.env.PROBE_LIVE_QUOTA === "1") {
  console.log("\n### Quota page live quota, one request per connection (contacts providers)");
  const res = await fetch(`${base}/api/providers`, { headers: { cookie } });
  const data = res.ok ? await res.json() : {};
  const list = Array.isArray(data) ? data : data.connections || data.providers || [];
  for (const conn of list) {
    if (!conn?.id) continue;
    const result = await measure(`/api/usage/${encodeURIComponent(conn.id)}`);
    result.url = `/api/usage/<${conn.provider || "?"} connection>`;
    report(result, "live");
  }
} else {
  console.log("\n(live per-connection quota calls skipped; PROBE_LIVE_QUOTA=1 adds them)");
}

databaseReport();

/** Database and data-dir sizes. Runs after the page requests: reading every table warms the
 * page cache, which would hide the cold disk reads the requests are measured for. */
function databaseReport() {
  // ── Database size ───────────────────────────────────────────────────────────
  console.log(`\n## Database  ${dbPath}`);
  for (const suffix of ["", "-wal", "-shm"]) {
    try {
      console.log(`${path.basename(dbPath)}${suffix}: ${mb(fs.statSync(dbPath + suffix).size)} MB`);
    } catch {
      /* absent */
    }
  }
  try {
    const entries = fs.readdirSync(dataDir, { withFileTypes: true });
    let other = 0;
    for (const entry of entries) {
      const full = path.join(dataDir, entry.name);
      if (entry.isDirectory()) {
        let size = 0;
        const stack = [full];
        while (stack.length) {
          const dir = stack.pop();
          for (const child of fs.readdirSync(dir, { withFileTypes: true })) {
            const childPath = path.join(dir, child.name);
            if (child.isDirectory()) stack.push(childPath);
            else size += fs.statSync(childPath).size;
          }
        }
        console.log(`${entry.name}/: ${mb(size)} MB`);
      } else if (!entry.name.startsWith(path.basename(dbPath))) other += fs.statSync(full).size;
    }
    console.log(`other files in ${dataDir}: ${mb(other)} MB`);
  } catch (error) {
    console.log(`cannot list ${dataDir}: ${error.code || error.message}`);
  }

  let Database = null;
  for (const root of ["/app/", process.cwd() + "/"]) {
    try {
      Database = createRequire(root)("better-sqlite3");
      break;
    } catch {
      /* try next */
    }
  }
  if (!Database) {
    console.log("better-sqlite3 not found; skipping table sizes");
  } else {
    try {
      const db = new Database(dbPath, { readonly: true, fileMustExist: true });
      let sizes = new Map();
      try {
        sizes = new Map(
          db
            .prepare("SELECT name, SUM(pgsize) AS bytes FROM dbstat GROUP BY name")
            .all()
            .map((row) => [row.name, row.bytes])
        );
      } catch {
        console.log("(dbstat unavailable: sizes per table not shown)");
      }
      const tables = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
        .all()
        .map((row) => row.name);
      const rows = [];
      for (const name of tables) {
        const started = performance.now();
        const count = db.prepare(`SELECT COUNT(*) AS n FROM "${name.replace(/"/g, '""')}"`).get().n;
        rows.push({ name, count, ms: performance.now() - started, bytes: sizes.get(name) ?? null });
      }
      rows.sort((a, b) => (b.bytes ?? b.count) - (a.bytes ?? a.count));
      console.log("\ntable | rows | MB (data) | count ms");
      for (const row of rows.slice(0, 25)) {
        console.log(
          `${row.name} | ${row.count} | ${row.bytes === null ? "?" : mb(row.bytes)} | ${row.ms.toFixed(0)}`
        );
      }
      const indexBytes = [...sizes.entries()]
        .filter(([name]) => !tables.includes(name))
        .reduce((sum, [, bytes]) => sum + bytes, 0);
      if (sizes.size) console.log(`indexes total: ${mb(indexBytes)} MB`);
      db.close();
    } catch (error) {
      console.log(`cannot open database read-only: ${error.code || error.message}`);
    }
  }
}
