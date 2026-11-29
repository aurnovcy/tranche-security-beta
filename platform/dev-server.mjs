// Local dev server: runs the real Worker code with in-memory storage, no Cloudflare account needed.
//
//   node platform/dev-server.mjs            then open http://localhost:8787
//
// Secrets come from the environment when set (SESSION_SECRET, DEMO_PASSWORD, SIGNUP_CODE, PORT).
// Otherwise random values are generated and printed once. Data is lost when the server stops.

import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, resolve, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { randomBytes } from "node:crypto";
import { build } from "./build.mjs";

const here = resolve(dirname(fileURLToPath(import.meta.url)));
build();
const { default: worker } = await import("./worker/index.mjs");
const { MemoryKV } = await import("./dev/memory-kv.mjs");

const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8" };
const generated = [];
const pick = (name, make) => {
  if (process.env[name]) return process.env[name];
  const value = make();
  generated.push([name, value]);
  return value;
};

const env = {
  DATA: new MemoryKV(),
  SESSION_SECRET: pick("SESSION_SECRET", () => randomBytes(32).toString("base64")),
  DEMO_PASSWORD: pick("DEMO_PASSWORD", () => randomBytes(9).toString("base64url")),
  SIGNUP_CODE: pick("SIGNUP_CODE", () => randomBytes(6).toString("hex")),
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
  if (generated.length) {
    console.log("\nNo secrets were set, so these were generated for this run:");
    for (const [k, v] of generated) console.log(`  ${k} = ${v}`);
  }
  console.log("\nDemo accounts (password is DEMO_PASSWORD):");
  console.log("  demo-company@demo.tranche.example");
  console.log("  demo-pe@demo.tranche.example");
  console.log("Create a workspace on the sign-in page with the SIGNUP_CODE above.");
});
