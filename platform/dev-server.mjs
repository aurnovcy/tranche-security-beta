// Local dev server: runs the real Worker code with in-memory storage, no Cloudflare account needed.
//
//   node platform/dev-server.mjs            then open http://localhost:8787
//
// Default is demo-only mode, the same as the Free-plan deployment: no storage, fixed demo password.
// To try workspace creation too, run in full mode:  $env:FULL_MODE = "1"; node platform\dev-server.mjs
// Full mode reads SESSION_SECRET, DEMO_PASSWORD, SIGNUP_CODE from the environment, or generates and
// prints random ones. Data is lost when the server stops.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, resolve, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { build, buildFundViews } from "./build.mjs";

const here = resolve(dirname(fileURLToPath(import.meta.url)));
build();
buildFundViews();
const { default: worker } = await import("./worker/index.mjs");
const { MemoryKV } = await import("./dev/memory-kv.mjs");
const { DEMO_ACCOUNTS } = await import("./worker/demo.mjs");

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".png": "image/png", ".jpg": "image/jpeg" };
const generated = [];
const pick = (name, make) => {
  if (process.env[name]) return process.env[name];
  const value = make();
  generated.push([name, value]);
  return value;
};

const fullMode = process.env.FULL_MODE === "1";
const env = {
  ...(fullMode
    ? {
        DATA: new MemoryKV(),
        SESSION_SECRET: pick("SESSION_SECRET", () => randomBytes(32).toString("base64")),
        DEMO_PASSWORD: pick("DEMO_PASSWORD", () => randomBytes(9).toString("base64url")),
        SIGNUP_CODE: pick("SIGNUP_CODE", () => randomBytes(6).toString("hex")),
      }
    : {}),
  WAITLIST: new MemoryKV(), // landing page access requests, held in memory locally
  ASSETS: {
    async fetch(request) {
      const path = new URL(request.url).pathname;
      try {
        const body = await readFile(join(here, "dist", path));
        return new Response(body, { headers: { "Content-Type": TYPES[extname(path)] ?? "application/octet-stream" } });
      } catch {
        return new Response("Not found", { status: 404 });
      }
    },
  },
};

const port = Number(process.env.PORT ?? 8787);

createServer(async (req, res) => {
  try {
    const chunks = [];
    for await (const c of req) chunks.push(c);
    const body = chunks.length ? Buffer.concat(chunks) : undefined;
    const origin = `http://${req.headers.host ?? `localhost:${port}`}`;
    const request = new Request(origin + req.url, {
      method: req.method,
      headers: req.headers,
      body: req.method === "GET" || req.method === "HEAD" ? undefined : body,
    });
    const response = await worker.fetch(request, env);
    const headers = {};
    response.headers.forEach((v, k) => { if (k !== "set-cookie") headers[k] = v; });
    const cookies = response.headers.getSetCookie?.() ?? [];
    if (cookies.length) headers["set-cookie"] = cookies;
    res.writeHead(response.status, headers);
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (err) {
    console.error(err);
    res.writeHead(500, { "content-type": "text/plain" });
    res.end("Dev server error");
  }
}).listen(port, () => {
  console.log(`Tranche Security running at http://localhost:${port}`);
  if (!fullMode) console.log("\nDemo-only mode.");
  else if (generated.length) {
    console.log("\nNo secrets were set, so these were generated for this run:");
    for (const [k, v] of generated) console.log(`  ${k} = ${v}`);
  }
  // In full mode a DEMO_PASSWORD (set or generated above) replaces these passwords.
  console.log("\nDemo accounts:");
  for (const [email, a] of Object.entries(DEMO_ACCOUNTS)) console.log(`  ${email}${fullMode ? "" : ` / ${a.password}`}  (${a.role === "demo-pe" ? "private equity view" : "company view"})`);
  if (fullMode) console.log("Create a workspace on the sign-in page with the SIGNUP_CODE above.");
});
