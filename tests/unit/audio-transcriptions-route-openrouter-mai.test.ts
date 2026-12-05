import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import fs from "node:fs";
import os from "node:os";
import { spawnSync } from "node:child_process";
import path from "node:path";
import test from "node:test";

// A Nomily upload through the whole route to a mocked OpenRouter: OmniRoute sends
// openrouter/microsoft/mai-transcribe-2 WAV, MP3 or FLAC only, so Nomily's Ogg/Opus and M4A
// must arrive upstream as FLAC.

// audio-transcode.test.ts counts `omniroute-stt-*` folders in the OS temp dir as leaked
// conversions, and test files run in parallel. This file's conversions (and its database) go to
// a private temp dir instead: os.tmpdir() reads TMPDIR on every call, per test process.
const PRIVATE_TMP = fs.mkdtempSync(path.join(os.tmpdir(), "omniroute-test-route-or-mai-"));
process.env.TMPDIR = PRIVATE_TMP;
const TEST_DATA_DIR = fs.mkdtempSync(path.join(PRIVATE_TMP, "data-"));
process.env.DATA_DIR = TEST_DATA_DIR;
process.env.API_KEY_SECRET = process.env.API_KEY_SECRET || "stt-route-or-test-secret";
// Outbound guard "none": no DNS lookup or pinned socket, so the upstream call reaches the
// mocked globalThis.fetch below and never the network.
process.env.OMNIROUTE_ALLOW_PRIVATE_PROVIDER_URLS = "true";

// A real ffmpeg converts here. The route spawns `ffmpeg` from PATH, so OMNIROUTE_TEST_FFMPEG
// (CI sets it, so a missing binary fails instead of skipping) must name a file called `ffmpeg`;
// its folder goes first on PATH. Without it, `ffmpeg` on PATH is used, else the tests skip.
const explicitFfmpeg = process.env.OMNIROUTE_TEST_FFMPEG;
if (explicitFfmpeg) {
  // Executable too: PATH lookup skips a file it cannot run and would fall through to another.
  if (path.basename(explicitFfmpeg) !== "ffmpeg") {
    throw new Error("OMNIROUTE_TEST_FFMPEG must name a file called ffmpeg");
  }
  fs.accessSync(explicitFfmpeg, fs.constants.X_OK);
  process.env.PATH = `${path.dirname(explicitFfmpeg)}${path.delimiter}${process.env.PATH ?? ""}`;
}
const ffmpegOnPath = (process.env.PATH ?? "")
  .split(path.delimiter)
  .some((dir) => dir && fs.existsSync(path.join(dir, "ffmpeg")));
const realFfmpeg = {
  skip:
    explicitFfmpeg || ffmpegOnPath ? false : "ffmpeg is not on PATH (set OMNIROUTE_TEST_FFMPEG)",
};

const route = await import("../../src/app/api/v1/audio/transcriptions/route.ts");
const core = await import("../../src/lib/db/core.ts");
const apiKeysDb = await import("../../src/lib/db/apiKeys.ts");
const providersDb = await import("../../src/lib/db/providers.ts");
const rateLimiter = await import("../../src/shared/utils/rateLimiter.ts");
rateLimiter.setRateLimiterTestMode(true);

const fixture = (name: string) =>
  new Uint8Array(fs.readFileSync(new URL(`../fixtures/audio/${name}`, import.meta.url)));
const OGG = fixture("sine-440hz-3s-opus.ogg");
const M4A = fixture("sine-440hz-0.5s-aac.m4a");

const OPENROUTER_STT_URL = "https://openrouter.ai/api/v1/audio/transcriptions";
const UPSTREAM_ANSWER = {
  text: "hello from mai",
  language: "ko",
  duration: 3,
  segments: [{ start: 0, end: 3, text: "hello from mai" }],
  usage: { seconds: 3, cost: 0.0001 },
};

const sttCalls: { headers: Headers; body: Record<string, unknown> }[] = [];
const originalFetch = globalThis.fetch;
globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
  const url = input instanceof Request ? input.url : String(input);
  if (url !== OPENROUTER_STT_URL) {
    return new Response(JSON.stringify({ error: "not mocked" }), { status: 404 });
  }
  sttCalls.push({
    headers: new Headers(init?.headers),
    body: JSON.parse(String(init?.body)) as Record<string, unknown>,
  });
  return Response.json(UPSTREAM_ANSWER);
}) as typeof fetch;

test.after(() => {
  globalThis.fetch = originalFetch;
  core.resetDbInstance();
  fs.rmSync(PRIVATE_TMP, { recursive: true, force: true });
});

let apiKey = "";
test.before(async () => {
  await providersDb.createProviderConnection({
    provider: "openrouter",
    authType: "apikey",
    name: "openrouter-conn",
    apiKey: "or-key",
    isActive: true,
    testStatus: "active",
  });
  apiKey = (await apiKeysDb.createApiKey("STT OpenRouter key", "stt-route-or-machine"))
    .key as string;
});

/** Nomily's Custom ASR form (CustomASR.swift / AsrClients.kt): model, file, verbose_json, language. */
function nomilyPost(model: string, file: File) {
  const form = new FormData();
  form.append("model", model);
  form.append("file", file);
  form.append("response_format", "verbose_json");
  form.append("language", "ko");
  return route.POST(
    new Request("http://localhost/v1/audio/transcriptions", {
      method: "POST",
      body: form,
      headers: { Authorization: `Bearer ${apiKey}` },
    })
  );
}

// A file on PATH can still fail to run (an unconfigured version-manager shim, a missing loader);
// this names that cause instead of leaving it to surface as the route's 400 "could not be decoded".
test("the ffmpeg on PATH runs", realFfmpeg, () => {
  const probe = spawnSync(explicitFfmpeg || "ffmpeg", ["-version"], {
    encoding: "utf8",
    timeout: 15_000,
    killSignal: "SIGKILL",
  });
  assert.equal(probe.error, undefined, `ffmpeg could not start: ${probe.error?.message}`);
  assert.equal(probe.status, 0, `ffmpeg -version failed: ${probe.stderr.slice(-500)}`);
});

// iOS labels every non-WAV upload audio/ogg, so the M4A carries that type too.
for (const [label, bytes, name] of [
  ["Ogg/Opus", OGG, "audio.ogg"],
  ["M4A", M4A, "audio.m4a"],
] as const) {
  test(
    `Nomily ${label} to openrouter/microsoft/mai-transcribe-2 reaches OpenRouter as FLAC`,
    realFfmpeg,
    async () => {
      sttCalls.length = 0;
      const response = await nomilyPost(
        "openrouter/microsoft/mai-transcribe-2",
        new File([bytes], name, { type: "audio/ogg" })
      );
      assert.equal(response.status, 200, await response.clone().text());

      assert.equal(sttCalls.length, 1);
      const { headers, body } = sttCalls[0];
      assert.equal(headers.get("authorization"), "Bearer or-key");
      assert.equal(body.model, "microsoft/mai-transcribe-2");
      assert.equal(body.language, "ko");
      assert.equal(body.response_format, "verbose_json");
      const input = body.input_audio as { data: string; format: string };
      assert.equal(input.format, "flac");
      const sent = Buffer.from(input.data, "base64");
      assert.equal(sent.subarray(0, 4).toString("latin1"), "fLaC", "the upstream gets FLAC bytes");

      const transcript = await response.json();
      assert.equal(transcript.task, "transcribe");
      assert.equal(transcript.text, "hello from mai");
      assert.equal(transcript.language, "ko");
      assert.equal(transcript.duration, 3);
      assert.deepEqual(transcript.segments, [{ id: 0, start: 0, end: 3, text: "hello from mai" }]);
    }
  );
}

test("other OpenRouter models still get Nomily's Ogg unchanged", async () => {
  sttCalls.length = 0;
  const response = await nomilyPost(
    "openrouter/deepgram/nova-3",
    new File([OGG], "audio.ogg", { type: "audio/ogg" })
  );
  assert.equal(response.status, 200, await response.clone().text());
  assert.equal(sttCalls.length, 1);
  assert.deepEqual(sttCalls[0].body.input_audio, {
    data: Buffer.from(OGG).toString("base64"),
    format: "ogg",
  });
});
