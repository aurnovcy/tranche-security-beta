// Run from the repo root:  node --test platform/test/worker.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "../build.mjs";
import { ROOT } from "../../risk-engine/src/assess.mjs";

build();
const { default: worker } = await import("../worker/index.mjs");
const { MemoryKV } = await import("../dev/memory-kv.mjs");
const { hashPassword, verifyPassword, signToken } = await import("../worker/auth.mjs");
const { CONTOSO_DEMO_PASSWORD, DEFAULT_DEMO_PASSWORD, DEMO_ONLY_SESSION_SECRET } = await import("../worker/demo.mjs");

const SECRET = "s".repeat(40);
const ORIGIN = "https://app.test";
const DEMO_PE = "demo-pe@demo.tranche.example";
const DEMO_CO = "info@contoso.com";

function makeEnv(extra = {}) {
  return {
    DATA: new MemoryKV(),
    SESSION_SECRET: SECRET,
    DEMO_PASSWORD: "demo-pass-123",
    SIGNUP_CODE: "invite-123",
    ASSETS: { fetch: async (req) => new Response(`asset:${new URL(req.url).pathname}`, { headers: { "Content-Type": "text/plain" } }) },
    ...extra,
  };
}

async function call(env, method, path, { body, cookie, origin = ORIGIN, raw, headers = {} } = {}) {
  const h = { ...headers };
  if (cookie) h.Cookie = cookie;
  if (origin && method !== "GET") h.Origin = origin;
  if (body !== undefined || raw !== undefined) h["Content-Type"] = "application/json";
  const res = await worker.fetch(new Request(ORIGIN + path, { method, headers: h, body: raw ?? (body !== undefined ? JSON.stringify(body) : undefined) }), env);
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* not json */ }
  return { res, status: res.status, data, text };
}

const cookieOf = (res) => (res.headers.getSetCookie()[0] ?? "").split(";")[0];

async function signIn(env, email, password) {
  const r = await call(env, "POST", "/api/login", { body: { email, password } });
  assert.equal(r.status, 200, r.text);
  return cookieOf(r.res);
}

async function signUp(env, kind, email, orgName = "Test Org") {
  const r = await call(env, "POST", "/api/signup", { body: { kind, orgName, sector: "Healthcare", email, password: "a-long-password-1", inviteCode: "invite-123" } });
  assert.equal(r.status, 201, r.text);
  return cookieOf(r.res);
}

const fx = (company, file) => JSON.parse(readFileSync(join(ROOT, "risk-engine", "fixtures", company, file), "utf8"));
const inputs = (company) => ({ packageLock: fx(company, "package-lock.json"), tlsScan: fx(company, "tls-scan.json"), vulns: fx(company, "vulns.json") });

// ---- Gating -------------------------------------------------------------------

test("without a session, pages and private scripts redirect to the login page", async () => {
  const env = makeEnv();
  for (const path of ["/app", "/app.js", "/resilience.js", "/quantum.js", "/connectors.js", "/posture.js", "/dossier.js", "/onboarding.js", "/portfolio.js", "/ui.js", "/names.js", "/app.html", "/anything-else"]) {
    const r = await call(env, "GET", path);
    assert.equal(r.status, 303, path);
    assert.equal(r.res.headers.get("Location"), "/login", path);
  }
});

test("signed out, the home page is the public landing page; signed in, it is the app", async () => {
  const env = makeEnv();
  const out = await call(env, "GET", "/");
  assert.equal(out.status, 200);
  assert.equal(out.text, "asset:/landing.html");
  assert.match(out.res.headers.get("Cache-Control"), /no-store/);
  for (const path of ["/landing.js", "/landing.css"]) assert.equal((await call(env, "GET", path)).status, 200, path);
  // Every file the landing page loads (images, phone variants in srcset, styles, icons) is served to a signed-out visitor.
  const page = readFileSync(join(ROOT, "platform", "dist", "landing.html"), "utf8");
  const files = [...page.matchAll(/(?:src|srcset|href)="(\/[\w.-]+\.(?:jpg|png|svg|ico|css|js))"/g)].map((m) => m[1]);
  for (const f of ["/shot-fund-plan-phone.jpg", "/shot-fund-deadlines-phone.jpg", "/shot-fund-ic-phone.jpg"]) assert.ok(files.includes(f), f);
  for (const path of new Set(files)) assert.equal((await call(env, "GET", path)).status, 200, path);
  const cookie = await signIn(env, DEMO_PE, "demo-pass-123");
  assert.equal((await call(env, "GET", "/", { cookie })).text, "asset:/app.html");
});

test("the login page and its assets are public, and the login page is served at /login", async () => {
  const env = makeEnv();
  assert.equal((await call(env, "GET", "/login")).text, "asset:/login.html");
  for (const path of ["/login.js", "/editorial.css", "/platform.css"]) assert.equal((await call(env, "GET", path)).status, 200, path);
});

test("API routes other than login, signup, logout, and health require a session", async () => {
  const env = makeEnv();
  for (const path of ["/api/me", "/api/workspace", "/api/companies/main"]) assert.equal((await call(env, "GET", path)).status, 401, path);
  assert.equal((await call(env, "POST", "/api/companies", { body: { meta: { name: "x" } } })).status, 401);
  assert.equal((await call(env, "GET", "/api/health")).status, 200);
});

test("every response carries the security headers", async () => {
  const env = makeEnv();
  for (const r of [await call(env, "GET", "/login"), await call(env, "GET", "/api/me"), await call(env, "GET", "/")]) {
    assert.match(r.res.headers.get("Content-Security-Policy"), /script-src 'self'/);
    assert.match(r.res.headers.get("Content-Security-Policy"), /frame-ancestors 'none'/);
    assert.equal(r.res.headers.get("X-Content-Type-Options"), "nosniff");
    assert.equal(r.res.headers.get("X-Frame-Options"), "DENY");
  }
});

test("with no session secret configured, the server fails closed", async () => {
  const env = makeEnv({ SESSION_SECRET: undefined });
  assert.equal((await call(env, "POST", "/api/login", { body: { email: DEMO_PE, password: "demo-pass-123" } })).status, 500);
  assert.equal((await call(env, "GET", "/app")).status, 303);
});

// ---- Login --------------------------------------------------------------------

test("an unknown email and a wrong password give the same answer", async () => {
  const env = makeEnv();
  await signUp(env, "company", "real@acme.example");
  const a = await call(env, "POST", "/api/login", { body: { email: "nobody@acme.example", password: "whatever-123456" } });
  const b = await call(env, "POST", "/api/login", { body: { email: "real@acme.example", password: "wrong-password-1" } });
  assert.equal(a.status, 401);
  assert.equal(b.status, 401);
  assert.equal(a.data.error, b.data.error);
});

test("demo login works with the shared password and sets a hardened cookie", async () => {
  const env = makeEnv();
  const r = await call(env, "POST", "/api/login", { body: { email: DEMO_PE, password: "demo-pass-123" } });
  assert.equal(r.status, 200);
  const cookie = r.res.headers.getSetCookie()[0];
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Lax/);
  assert.match(cookie, /Secure/); // the test origin is https
});

test("with no DEMO_PASSWORD secret, the fixed demo password applies, and nothing else does", async () => {
  const env = makeEnv({ DEMO_PASSWORD: undefined });
  assert.equal((await call(env, "POST", "/api/login", { body: { email: DEMO_PE, password: "undefined" } })).status, 401);
  assert.equal((await call(env, "POST", "/api/login", { body: { email: DEMO_CO, password: CONTOSO_DEMO_PASSWORD } })).status, 200);
  assert.equal((await call(env, "POST", "/api/login", { body: { email: DEMO_PE, password: "" } })).status, 401);
  assert.equal((await call(env, "POST", "/api/login", { body: { email: DEMO_PE, password: DEFAULT_DEMO_PASSWORD } })).status, 200);
});

// ---- Demo-only mode: no KV, no secrets (Cloudflare Free plan) -------------------

const demoOnlyEnv = () => ({ ASSETS: makeEnv().ASSETS });

test("demo-only mode: both demo accounts sign in with the fixed password and see their data", async () => {
  const env = demoOnlyEnv();
  const pe = await signIn(env, DEMO_PE, DEFAULT_DEMO_PASSWORD);
  const ws = await call(env, "GET", "/api/workspace", { cookie: pe });
  assert.equal(ws.status, 200);
  assert.equal(ws.data.companies.length, 4);
  const co = await signIn(env, DEMO_CO, CONTOSO_DEMO_PASSWORD);
  assert.equal(CONTOSO_DEMO_PASSWORD, "demo2026");
  const coWs = (await call(env, "GET", "/api/workspace", { cookie: co })).data;
  assert.deepEqual(coWs.companies.map((c) => c.assessment.name), ["Contoso"]);
  assert.equal(coWs.portfolio, null);
  // Each demo has its own password.
  assert.equal((await call(env, "POST", "/api/login", { body: { email: DEMO_CO, password: DEFAULT_DEMO_PASSWORD } })).status, 401);
  assert.equal((await call(env, "POST", "/api/login", { body: { email: DEMO_PE, password: CONTOSO_DEMO_PASSWORD } })).status, 401);
  assert.ok((await call(env, "GET", "/api/me", { cookie: pe })).data.guidance);
});

test("Lewis's fund dashboard at /fund/ is served only to the PE demo account", async () => {
  const env = demoOnlyEnv();
  for (const path of ["/fund", "/fund/", "/fund/assets/index.js"]) {
    const r = await call(env, "GET", path);
    assert.equal(r.status, 303, path);
    assert.equal(r.res.headers.get("Location"), "/login", path);
  }
  const pe = await signIn(env, DEMO_PE, DEFAULT_DEMO_PASSWORD);
  const page = await call(env, "GET", "/fund/", { cookie: pe });
  assert.equal(page.text, "asset:/fund/index.html");
  assert.equal(page.res.headers.get("Cache-Control"), "private, no-store");
  assert.equal((await call(env, "GET", "/fund/assets/index.js", { cookie: pe })).text, "asset:/fund/assets/index.js");
  assert.equal((await call(env, "GET", "/fund", { cookie: pe })).res.headers.get("Location"), "/fund/");
  const co = await signIn(env, DEMO_CO, CONTOSO_DEMO_PASSWORD);
  for (const path of ["/fund", "/fund/", "/fund/assets/index.js"]) {
    const r = await call(env, "GET", path, { cookie: co });
    assert.equal(r.status, 303, path);
    assert.equal(r.res.headers.get("Location"), "/", path);
  }
});

test("demo-only mode: wrong password, other emails, and signup are refused without touching storage", async () => {
  const env = demoOnlyEnv();
  assert.equal((await call(env, "POST", "/api/login", { body: { email: DEMO_PE, password: "wrong" } })).status, 401);
  assert.equal((await call(env, "POST", "/api/login", { body: { email: "real@acme.example", password: DEFAULT_DEMO_PASSWORD } })).status, 401);
  assert.equal((await call(env, "POST", "/api/signup", { body: { kind: "company", orgName: "X Co", email: "a@b.example", password: "a-long-password-1", inviteCode: "x" } })).status, 403);
  assert.equal((await call(env, "GET", "/app")).status, 303);
});

test("demo-only mode: the signing key is public, so a forged non-demo cookie is rejected", async () => {
  const env = demoOnlyEnv();
  const exp = Math.floor(Date.now() / 1000) + 600;
  for (const claims of [{ sub: "boss@x.example", role: "pe", org: "org-1" }, { sub: DEMO_CO, role: "demo-pe", org: "demo" }]) {
    const token = await signToken({ ...claims, exp }, DEMO_ONLY_SESSION_SECRET);
    assert.equal((await call(env, "GET", "/api/workspace", { cookie: `tr_session=${token}` })).status, 401);
  }
});

test("demo-only mode: demo accounts stay read-only, and health reports the mode and demo password", async () => {
  const env = demoOnlyEnv();
  const cookie = await signIn(env, DEMO_PE, DEFAULT_DEMO_PASSWORD);
  assert.equal((await call(env, "POST", "/api/companies", { cookie, body: { meta: { name: "x" } } })).status, 403);
  const h = (await call(env, "GET", "/api/health")).data;
  assert.equal(h.mode, "demo-only");
  assert.deepEqual(h.demoPasswords, { [DEMO_CO]: CONTOSO_DEMO_PASSWORD, [DEMO_PE]: DEFAULT_DEMO_PASSWORD });
  const full = (await call(makeEnv(), "GET", "/api/health")).data;
  assert.equal(full.mode, "full");
  assert.equal(full.demoPasswords, null);
});

test("five wrong passwords lock the account for a while, even against the right password", async () => {
  const env = makeEnv();
  for (let i = 0; i < 5; i++) assert.equal((await call(env, "POST", "/api/login", { body: { email: DEMO_CO, password: `wrong-${i}` } })).status, 401);
  const locked = await call(env, "POST", "/api/login", { body: { email: DEMO_CO, password: "demo-pass-123" } });
  assert.equal(locked.status, 429);
  assert.equal(locked.res.headers.get("Retry-After"), "900");
});

test("a tampered or expired session cookie is rejected", async () => {
  const env = makeEnv();
  const good = await signIn(env, DEMO_PE, "demo-pass-123");
  assert.equal((await call(env, "GET", "/api/me", { cookie: good })).status, 200);

  const [body, sig] = good.split("=")[1].split(".");
  const forgedBody = Buffer.from(JSON.stringify({ sub: DEMO_PE, role: "company", org: "org-x", exp: 9999999999 })).toString("base64url");
  assert.equal((await call(env, "GET", "/api/me", { cookie: `tr_session=${forgedBody}.${sig}` })).status, 401);
  assert.equal((await call(env, "GET", "/api/me", { cookie: `tr_session=${body}.AAAA` })).status, 401);

  const expired = await signToken({ sub: DEMO_PE, role: "demo-pe", org: "demo", exp: Math.floor(Date.now() / 1000) - 5 }, SECRET);
  assert.equal((await call(env, "GET", "/api/me", { cookie: `tr_session=${expired}` })).status, 401);
  const otherKey = await signToken({ sub: DEMO_PE, role: "demo-pe", org: "demo", exp: Math.floor(Date.now() / 1000) + 600 }, "x".repeat(40));
  assert.equal((await call(env, "GET", "/api/me", { cookie: `tr_session=${otherKey}` })).status, 401);
});

test("writes without a same-site Origin header are refused", async () => {
  const env = makeEnv();
  assert.equal((await call(env, "POST", "/api/login", { body: { email: "a", password: "b" }, origin: null })).status, 403);
  assert.equal((await call(env, "POST", "/api/login", { body: { email: "a", password: "b" }, origin: "https://evil.example" })).status, 403);
});

test("logout clears the cookie", async () => {
  const env = makeEnv();
  const r = await call(env, "POST", "/api/logout");
  assert.match(r.res.headers.getSetCookie()[0], /Max-Age=0/);
});

test("password hashing: salted, verifiable, and rejects a wrong password", async () => {
  const a = await hashPassword("correct horse battery");
  const b = await hashPassword("correct horse battery");
  assert.notEqual(a, b);
  assert.match(a, /^pbkdf2-sha256\$100000\$/);
  assert.equal(await verifyPassword(a, "correct horse battery"), true);
  assert.equal(await verifyPassword(a, "correct horse batterY"), false);
  assert.equal(await verifyPassword("garbage", "x"), false);
});

// ---- Signup -------------------------------------------------------------------

test("signup is closed without an invite code secret, and checks the code, email, and password", async () => {
  const body = { kind: "company", orgName: "Acme", email: "a@acme.example", password: "a-long-password-1", inviteCode: "invite-123" };
  assert.equal((await call(makeEnv({ SIGNUP_CODE: undefined }), "POST", "/api/signup", { body })).status, 403);

  const env = makeEnv();
  assert.equal((await call(env, "POST", "/api/signup", { body: { ...body, inviteCode: "nope" } })).status, 403);
  assert.equal((await call(env, "POST", "/api/signup", { body: { ...body, password: "short" } })).status, 400);
  assert.equal((await call(env, "POST", "/api/signup", { body: { ...body, email: "not-an-email" } })).status, 400);
  assert.equal((await call(env, "POST", "/api/signup", { body: { ...body, email: "x@demo.tranche.example" } })).status, 400);
  assert.equal((await call(env, "POST", "/api/signup", { body: { ...body, kind: "other" } })).status, 400);
  assert.equal((await call(env, "POST", "/api/signup", { body })).status, 201);
  assert.equal((await call(env, "POST", "/api/signup", { body })).status, 409);
});

test("repeated wrong invite codes are rate limited", async () => {
  const env = makeEnv();
  const body = { kind: "company", orgName: "Acme", email: "a@acme.example", password: "a-long-password-1", inviteCode: "wrong" };
  for (let i = 0; i < 10; i++) assert.equal((await call(env, "POST", "/api/signup", { body })).status, 403);
  assert.equal((await call(env, "POST", "/api/signup", { body })).status, 429);
});

// ---- Company workspace ---------------------------------------------------------

test("a new company starts empty, then scores once inputs are uploaded", async () => {
  const env = makeEnv();
  const cookie = await signUp(env, "company", "ceo@acme.example", "Acme Health");

  const me = await call(env, "GET", "/api/me", { cookie });
  assert.equal(me.data.kind, "company");
  assert.equal(me.data.demo, false);
  assert.equal(me.data.orgName, "Acme Health");
  assert.equal(me.data.guidance, null);

  const empty = await call(env, "GET", "/api/workspace", { cookie });
  assert.equal(empty.data.companies.length, 1);
  assert.deepEqual(empty.data.companies[0].coverage, { sbom: false, cbom: false, vulns: false, controls: false });
  assert.equal(empty.data.portfolio, null);

  const put = await call(env, "PUT", "/api/companies/main", { cookie, body: { meta: { name: "Acme Health", sector: "Healthcare", internetFacing: ["express"] }, ...inputs("acme-health") } });
  assert.equal(put.status, 200, put.text);

  const full = await call(env, "GET", "/api/companies/main", { cookie });
  assert.deepEqual(full.data.coverage, { sbom: true, cbom: true, vulns: true, controls: false });
  assert.equal(full.data.assessment.dependencies.total, 5);
  assert.equal(full.data.assessment.crypto.endpointCount, 7);
  assert.ok(full.data.assessment.scores.overall > 0);
  assert.equal(full.data.sbom.components.find((c) => c.name === "express").exposure, "internet");
});

test("a company can upload a controls.json, and Compensating Controls scores it", async () => {
  const env = makeEnv();
  const cookie = await signUp(env, "company", "ceo@acme.example", "Acme");
  const controls = JSON.parse(readFileSync(join(ROOT, "risk-engine", "demo-company", "contoso", "controls.json"), "utf8"));
  const put = await call(env, "PUT", "/api/companies/main", { cookie, body: { packageLock: fx("acme-health", "package-lock.json"), tlsScan: fx("acme-health", "tls-scan.json"), controls } });
  assert.equal(put.status, 200);
  const r = await call(env, "GET", "/api/companies/main", { cookie });
  assert.equal(r.data.coverage.controls, true);
  assert.equal(r.data.assessment.controls.exposureScore > 0, true);
  assert.ok(r.data.assessment.controls.perimeter.services.length > 0);
  // A later update that sends no controls keeps them.
  await call(env, "PUT", "/api/companies/main", { cookie, body: { tlsScan: fx("acme-health", "tls-scan.json") } });
  assert.equal((await call(env, "GET", "/api/companies/main", { cookie })).data.coverage.controls, true);
  // A malformed controls file is refused with a clear message.
  const bad = await call(env, "PUT", "/api/companies/main", { cookie, body: { controls: { perimeter: "nope" } } });
  assert.equal(bad.status, 400);
});

test("a later update that sends only a TLS scan keeps the earlier software inputs", async () => {
  const env = makeEnv();
  const cookie = await signUp(env, "company", "ceo@acme.example", "Acme");
  await call(env, "PUT", "/api/companies/main", { cookie, body: { packageLock: fx("acme-health", "package-lock.json") } });
  await call(env, "PUT", "/api/companies/main", { cookie, body: { tlsScan: fx("acme-health", "tls-scan.json") } });
  const r = await call(env, "GET", "/api/companies/main", { cookie });
  assert.equal(r.data.sbom.components.length, 5);
  assert.equal(r.data.cbom.cryptoAssets.length > 0, true);
});

test("a company workspace cannot add a second company or delete one", async () => {
  const env = makeEnv();
  const cookie = await signUp(env, "company", "ceo@acme.example");
  assert.equal((await call(env, "POST", "/api/companies", { cookie, body: { meta: { name: "Another" } } })).status, 403);
  assert.equal((await call(env, "DELETE", "/api/companies/main", { cookie })).status, 404);
});

test("no API response ever contains a password hash", async () => {
  const env = makeEnv();
  const cookie = await signUp(env, "company", "ceo@acme.example");
  for (const path of ["/api/me", "/api/workspace", "/api/companies/main"]) assert.ok(!(await call(env, "GET", path, { cookie })).text.includes("pbkdf2"), path);
});

// ---- Input validation ----------------------------------------------------------

test("bad uploads are rejected with a clear message", async () => {
  const env = makeEnv();
  const cookie = await signUp(env, "company", "ceo@acme.example");
  const put = (body, extra = {}) => call(env, "PUT", "/api/companies/main", { cookie, body, ...extra });

  assert.equal((await put({})).status, 400);
  const old = await put({ packageLock: { dependencies: { a: {} } } });
  assert.equal(old.status, 400);
  assert.match(old.data.error, /version 2 or 3/);
  assert.equal((await put({ packageLock: {}, sbom: { components: [] } })).status, 400);
  assert.equal((await put({ tlsScan: { hosts: [] } })).status, 400);
  assert.equal((await put({ sbom: { components: "nope" } })).status, 400);
  assert.equal((await put(null, { raw: "{not json" })).status, 400);
  assert.equal((await put({ meta: { name: "x".repeat(5), sector: 7 } })).status, 400);
});

test("an oversized upload is refused", async () => {
  const env = makeEnv();
  const cookie = await signUp(env, "company", "ceo@acme.example");
  const r = await call(env, "PUT", "/api/companies/main", { cookie, raw: JSON.stringify({ vulns: { pad: "x".repeat(4_100_000) } }) });
  assert.equal(r.status, 413);
});

test("hostile strings are stored as text and bounded in length", async () => {
  const env = makeEnv();
  const cookie = await signUp(env, "company", "ceo@acme.example");
  const evil = "<img src=x onerror=alert(1)>";
  const r = await call(env, "PUT", "/api/companies/main", {
    cookie,
    body: {
      meta: { name: evil + "a".repeat(200), sector: evil },
      sbom: { components: [{ name: evil, version: "1.0.0", supplier: "s".repeat(500), exposure: "internet", license: "L".repeat(500) }, { name: 5, version: {} }] },
      vulns: { "pkg:npm/x@1": { vulns: [{ id: "a".repeat(500), severity: "critical" }, { id: "bad", severity: "catastrophic" }] }, "not-a-purl": {} },
    },
  });
  assert.equal(r.status, 200, r.text);
  const got = (await call(env, "GET", "/api/companies/main", { cookie })).data;
  assert.ok(got.assessment.name.length <= 80);
  assert.equal(got.sbom.components.length, 1);
  assert.ok(got.sbom.components[0].supplier.length <= 120);
  assert.ok(got.sbom.components[0].license.length <= 64);
});

test("real lockfile entries that are not third-party packages are skipped", async () => {
  const env = makeEnv();
  const cookie = await signUp(env, "company", "ceo@acme.example");
  const lock = { lockfileVersion: 3, packages: {
    "": { name: "root", version: "1.0.0" },
    "packages/app": { version: "1.0.0" },
    "node_modules/app": { resolved: "packages/app", link: true },
    "node_modules/express": { version: "4.18.2", license: "MIT" },
    "node_modules/express/node_modules/qs": { version: "6.11.0" },
  } };
  await call(env, "PUT", "/api/companies/main", { cookie, body: { packageLock: lock } });
  const got = (await call(env, "GET", "/api/companies/main", { cookie })).data;
  assert.deepEqual(got.sbom.components.map((c) => c.name).sort(), ["express", "qs"]);
});

// ---- PE workspace and isolation --------------------------------------------------

test("a PE workspace adds companies and returns the cross-portfolio view", async () => {
  const env = makeEnv();
  const cookie = await signUp(env, "pe", "partner@fund.example", "Fund IV");
  assert.equal((await call(env, "GET", "/api/workspace", { cookie })).data.companies.length, 0);

  const ids = [];
  for (const [name, dir] of [["Acme Health", "acme-health"], ["Harbor", "harbor-financial"], ["Lumen", "lumen-retail"]]) {
    const r = await call(env, "POST", "/api/companies", { cookie, body: { meta: { name, sector: "x", suppliers: fx(dir, "meta.json").suppliers }, ...inputs(dir) } });
    assert.equal(r.status, 201, r.text);
    ids.push(r.data.id);
  }
  const ws = (await call(env, "GET", "/api/workspace", { cookie })).data;
  assert.equal(ws.companies.length, 3);
  assert.equal(ws.portfolio.companyCount, 3);
  assert.equal(ws.portfolio.suppliers[0].vendor, "OpenJS Foundation");
  assert.equal(ws.portfolio.suppliers[0].companies.length, 3);
  assert.ok(ws.portfolio.sharedComponents.some((s) => s.component === "axios@0.21.1" && s.critical));

  assert.equal((await call(env, "DELETE", `/api/companies/${ids[0]}`, { cookie })).status, 200);
  assert.equal((await call(env, "GET", "/api/workspace", { cookie })).data.companies.length, 2);
  assert.equal((await call(env, "GET", `/api/companies/${ids[0]}`, { cookie })).status, 404);
});

test("one customer cannot read or change another customer's companies", async () => {
  const env = makeEnv();
  const a = await signUp(env, "pe", "a@fund-a.example", "Fund A");
  const b = await signUp(env, "pe", "b@fund-b.example", "Fund B");
  const made = await call(env, "POST", "/api/companies", { cookie: a, body: { meta: { name: "Secret Co" }, ...inputs("acme-health") } });
  const id = made.data.id;

  assert.equal((await call(env, "GET", `/api/companies/${id}`, { cookie: b })).status, 404);
  assert.equal((await call(env, "PUT", `/api/companies/${id}`, { cookie: b, body: { meta: { name: "Hijack" } } })).status, 404);
  assert.equal((await call(env, "DELETE", `/api/companies/${id}`, { cookie: b })).status, 404);
  const wsB = (await call(env, "GET", "/api/workspace", { cookie: b })).data;
  assert.equal(wsB.companies.length, 0);
  assert.ok(!JSON.stringify(wsB).includes("Secret Co"));
  assert.equal((await call(env, "GET", `/api/companies/${id}`, { cookie: a })).status, 200);
});

test("a portfolio holds at most 50 companies", async () => {
  const env = makeEnv();
  const cookie = await signUp(env, "pe", "partner@fund.example");
  for (let i = 0; i < 50; i++) assert.equal((await call(env, "POST", "/api/companies", { cookie, body: { meta: { name: `Co ${i}` } } })).status, 201);
  assert.equal((await call(env, "POST", "/api/companies", { cookie, body: { meta: { name: "One too many" } } })).status, 400);
});

// ---- Demo accounts ---------------------------------------------------------------

test("demo accounts show fictional data, guidance, and are read-only", async () => {
  const env = makeEnv();
  const co = await signIn(env, DEMO_CO, "demo-pass-123");
  const me = (await call(env, "GET", "/api/me", { cookie: co })).data;
  assert.equal(me.demo, true);
  assert.ok(me.guidance.headline && me.guidance.steps.length >= 3);
  const ws = (await call(env, "GET", "/api/workspace", { cookie: co })).data;
  assert.deepEqual(ws.companies.map((c) => c.assessment.name), ["Contoso"]);
  assert.equal(ws.portfolio, null);
  assert.equal((await call(env, "PUT", "/api/companies/co-contoso", { cookie: co, body: { meta: { name: "x" } } })).status, 403);

  const pe = await signIn(env, DEMO_PE, "demo-pass-123");
  const wsPe = (await call(env, "GET", "/api/workspace", { cookie: pe })).data;
  assert.equal(wsPe.companies.length, 4);
  assert.ok(!wsPe.companies.some((c) => c.assessment.name === "Contoso"), "Contoso is not in the fund");
  assert.equal(wsPe.portfolio.companyCount, 4);
  assert.equal((await call(env, "POST", "/api/companies", { cookie: pe, body: { meta: { name: "x" } } })).status, 403);
  assert.equal((await call(env, "DELETE", "/api/companies/pc-001", { cookie: pe })).status, 403);
});

test("the demo company account cannot open the PE companies", async () => {
  const env = makeEnv();
  const co = await signIn(env, DEMO_CO, "demo-pass-123");
  for (const id of ["pc-001", "pc-002", "pc-003", "pc-004"]) assert.equal((await call(env, "GET", `/api/companies/${id}`, { cookie: co })).status, 404, id);
  assert.equal((await call(env, "GET", "/api/companies/co-contoso", { cookie: co })).status, 200);
  const pe = await signIn(env, DEMO_PE, "demo-pass-123");
  assert.equal((await call(env, "GET", "/api/companies/co-contoso", { cookie: pe })).status, 404);
});

const PILLARS_ORDER = ["velocity", "exposure", "recoverability", "durability"];
test("the demo guidance matches what the engine computes", async () => {
  const env = makeEnv();
  const co = await signIn(env, DEMO_CO, "demo-pass-123");
  const a = (await call(env, "GET", "/api/companies/co-contoso", { cookie: co })).data.assessment;
  const g = (await call(env, "GET", "/api/me", { cookie: co })).data.guidance;
  const r = a.resilience;
  assert.equal(a.scores.overall, 67);
  assert.equal(r.score, 49);
  assert.equal(r.plan.projected, 66);
  assert.match(g.headline, /resilience is 49 against a target of 70/);
  assert.match(g.standfirst, /from 49 to 66/);
  assert.deepEqual(PILLARS_ORDER.map((k) => r.pillars[k].score), [71, 47, 41, 42]);
  assert.equal(r.weakest, "recoverability");
  assert.match(g.steps[0].text, /Velocity 71, Exposure 47, Recoverability 41, Durability 42/);
  assert.equal(r.pillars.durability.unsafeSystems, 15);
  assert.equal(r.pillars.durability.nextCliff.days, 40);
  assert.match(g.steps[1].text, /15 systems already run without security updates/);
  assert.match(g.steps[1].text, /31 Windows Server 2016 systems lose them in 40 days/);
  const sqlEntry = r.drill.entries.find((x) => x.service === "SQL Server");
  assert.equal(sqlEntry.crownReached, 74);
  assert.equal(sqlEntry.crownTotal, 260);
  assert.match(g.steps[2].text, /74 of 260 crown-jewel workloads/);
  assert.equal(r.services.list.find((x) => x.name === "Trading and order routing").toleranceHours, 2);
  assert.match(g.steps[3].text, /Trading tolerates 2 hours/);
  assert.match(g.steps[4].text, /53 Connectors/);
  const qri = a.qri;
  assert.equal(qri.score, 25);
  assert.equal(qri.guidance.projectedTop3, 81);
  assert.equal(qri.inventory.libraries, 8);
  assert.equal(qri.inventory.algorithms, 18);
  assert.equal(qri.endpoints.protected, 3);
  assert.equal(qri.endpoints.harvestNowDecryptLater, 18);
  assert.match(g.steps[5].text, /index of 25 against a target of 75/);
  assert.match(g.steps[5].text, /3 of 24 endpoints on hybrid ML-KEM and 18 exposed/);
  assert.match(g.steps[5].text, /8 crypto libraries and 18 algorithms/);
  assert.match(g.steps[5].text, /Three moves reach 81/);
  const detail = (await call(env, "GET", "/api/companies/co-contoso", { cookie: co })).data;
  assert.equal(detail.qbom.bomFormat, "CycloneDX");
  assert.equal(detail.qbom.specVersion, "1.6");
  const ws2016 = a.controls.legacy.assets.find((x) => x.label === "Windows Server 2016");
  assert.equal(ws2016.count, 31);
  assert.equal(ws2016.endOfSupport, "2027-01-12");
  assert.equal(a.controls.perimeter.services.find((x) => x.service === "SQL Server").severity, "critical");

  const pe = await signIn(env, DEMO_PE, "demo-pass-123");
  const p = (await call(env, "GET", "/api/workspace", { cookie: pe })).data.portfolio;
  const gp = (await call(env, "GET", "/api/me", { cookie: pe })).data.guidance;
  assert.equal(p.suppliers[0].vendor, "OpenJS Foundation");
  assert.equal(Math.round(p.suppliers[0].share * 100), 75);
  assert.equal(p.averageOverall, 29);
  assert.deepEqual(p.ledger.map((l) => l.overall), [56, 26, 21, 12]);
  assert.equal(p.quantumReadiness.score, 32);
  assert.equal(p.quantumReadiness.belowTarget, 4);
  assert.equal(p.quantumReadiness.ledger[0].name, "Harbor Financial Services");
  assert.match(gp.steps[5].text, /index is 32 against a target of 75/);
  assert.match(gp.steps[5].text, /Harbor Financial Services is least ready at 24/);
  const axios = p.sharedComponents.find((s) => s.component === "axios@0.21.1");
  assert.deepEqual(axios.companies, ["Acme Health", "Lumen Retail"]);
  assert.equal(axios.critical, true);
  const ws = p.sharedLegacy.find((x) => x.label === "Windows Server 2016");
  assert.equal(ws.systems, 46);
  assert.deepEqual(ws.companies.map((c) => c.name).sort(), ["Acme Health", "Harbor Financial Services", "Northwind Logistics"]);
  const harbor = p.controls.find((x) => x.name === "Harbor Financial Services");
  assert.equal(harbor.exposure, 51);
  assert.equal(p.ledger.find((l) => l.name === "Harbor Financial Services").overall, 21);
  assert.equal(p.quantum.endpoints, 22);
  assert.equal(p.quantum.protected, 5);
  assert.equal(p.quantum.harvestNowDecryptLater, 17);
  assert.match(gp.headline, /Three of four portcos/);
  assert.match(gp.standfirst, /75%/);
  assert.match(gp.standfirst, /46 servers/);
  assert.match(gp.steps[0].text, /between 12 and 26/);
  assert.match(gp.steps[0].text, /29/);
  assert.match(gp.steps[1].text, /Harbor Financial Services scores 21 on risk but 51 on network exposure/);
  assert.match(gp.steps[3].text, /5 of 22 endpoints/);
  assert.match(gp.steps[3].text, /17 carry data/);
});

// ---- Copy rules ------------------------------------------------------------------

const BANNED = ["delve", "underscore", "tapestry", "landscape", "testament", "realm", "pivotal", "leverage", "unlock", "streamline", "empower", "actionable insights", "holistic", "seamless", "cyber-hygiene", "bad actors", "next-generation", "single pane of glass", "zero-trust journey", "mission-critical synergy"];

test("user-facing copy avoids the style guide's banned vocabulary", async () => {
  const demo = await import("../worker/demo.mjs");
  const files = ["login.html", "login.js", "app.js", "portfolio.js", "onboarding.js"].map((f) => readFileSync(join(ROOT, "platform", "public", f), "utf8"));
  files.push(readFileSync(join(ROOT, "company-dashboard", "resilience.js"), "utf8"));
  files.push(readFileSync(join(ROOT, "company-dashboard", "quantum.js"), "utf8"));
  files.push(readFileSync(join(ROOT, "company-dashboard", "connectors.js"), "utf8"));
  files.push(readFileSync(join(ROOT, "company-dashboard", "posture.js"), "utf8"));
  files.push(readFileSync(join(ROOT, "company-dashboard", "dossier.js"), "utf8"));
  files.push(JSON.stringify(demo.GUIDANCE));
  for (const text of files) {
    const lower = text.toLowerCase();
    for (const word of BANNED) assert.ok(!lower.includes(word), `banned word "${word}"`);
  }
});

test("the browser code uses no inline event handlers or style attributes that a strict CSP would block", () => {
  for (const f of ["login.html", "app.html"]) {
    const html = readFileSync(join(ROOT, "platform", "public", f), "utf8");
    assert.ok(!/\sstyle="/.test(html), `${f} has an inline style attribute`);
    assert.ok(!/\son[a-z]+="/.test(html), `${f} has an inline event handler`);
    assert.ok(!/<script>[^<]/.test(html), `${f} has an inline script`);
  }
});

test("the login page prints the public demo passwords", () => {
  const html = readFileSync(join(ROOT, "platform", "public", "login.html"), "utf8");
  assert.match(html, /info@contoso\.com/);
  assert.match(html, /Password: <strong class="mono">demo2026<\/strong>/);
  assert.match(html, /Password: <strong class="mono">tranche-demo-2026<\/strong>/);
});

test("the quantum guide matches the engine, and the home page has no view picker", async () => {
  const env = makeEnv();
  const co = await signIn(env, DEMO_CO, "demo-pass-123");
  const me = (await call(env, "GET", "/api/me", { cookie: co })).data;
  const a = (await call(env, "GET", "/api/companies/co-contoso", { cookie: co })).data;
  const q = a.assessment.qri;
  const g = me.quantumGuidance;
  assert.equal(g.steps.length, 6);
  assert.match(g.headline, /quantum readiness is 25 against a target of 75, and 18 of 24 endpoints/);
  assert.equal(q.score, 25);
  assert.equal(q.endpoints.harvestNowDecryptLater, 18);
  assert.match(g.steps[0].text, /Key establishment is 13, harvest-now exposure 25, library readiness 0, authentication 0, crypto-agility 46, and inventory completeness 100/);
  assert.deepEqual(q.components.map((c) => c.score), [13, 25, 0, 0, 46, 100]);
  const inv = q.inventory;
  assert.equal(`${inv.components}|${inv.libraries}|${inv.algorithms}|${inv.certificates}|${inv.protocols}`, "74|8|18|24|24");
  assert.match(g.steps[1].text, /3 below hygiene, 10 hygienic, 8 PQC-capable, 3 HNDL-protected, none complete.*60 open findings collapse into 7 root causes.*closes 24/);
  assert.deepEqual(a.posture.stages.map((x) => x.count), [3, 10, 8, 3, 0]);
  assert.equal(a.posture.findings.length, 60);
  assert.equal(a.posture.rootCauses.length, 7);
  assert.match(g.steps[2].text, /All 60 findings.*4 cross-asset patterns.*first in 12/);
  assert.equal(a.posture.verification.anomalies.length, 4);
  assert.match(g.steps[3].text, /74 components: 8 crypto libraries.*18 algorithms, 24 certificates, and 24 protocols/);
  assert.match(g.steps[4].text, /25, 41, 71, 75, 88, 100/);
  assert.deepEqual(q.guidance.trajectory.map((t) => t.score), [25, 41, 71, 75, 88, 100]);
  assert.match(g.steps[4].text, /top three moves reach 81/);
  const ws = (await call(env, "GET", "/api/workspace", { cookie: co })).data;
  const mine = ws.connectors.filter((c) => c.feeds.includes("Quantum Readiness"));
  assert.match(g.steps[5].text, new RegExp(`${mine.length} connectors were built for this view and ${mine.filter((c) => c.tiedTo?.includes("SBOM")).length} read or write the SBOM`));

  const pe = await signIn(env, DEMO_PE, "demo-pass-123");
  const gp = (await call(env, "GET", "/api/me", { cookie: pe })).data.quantumGuidance;
  const p = (await call(env, "GET", "/api/workspace", { cookie: pe })).data.portfolio.quantumReadiness;
  assert.equal(p.score, 32);
  assert.deepEqual([p.ledger[0].score, p.ledger.at(-1).score], [24, 47]);
  assert.equal(p.hndl, 17);
  assert.equal(p.endpoints, 22);
  assert.equal(p.trajectory.find((t) => t.id === "wave1").score, 55);
  assert.equal(p.trajectory.at(-1).score, 100);
  assert.equal(p.sharedLibraries.find((x) => x.library === "pg").companies.length, 2);
  assert.match(gp.steps[0].text, /Harbor Financial Services is least ready at 24 and Lumen Retail most ready at 47/);
  assert.match(gp.steps[3].text, /from 32 to 100. Wave 1 alone reaches 55/);

  const html = readFileSync(join(ROOT, "platform", "public", "login.html"), "utf8");
  assert.doesNotMatch(html, /name="mode"|Choose a view/);
  const js = readFileSync(join(ROOT, "platform", "public", "login.js"), "utf8");
  assert.doesNotMatch(js, /tranche-mode|saveMode|modeInputs/);
});

test("connector inventory: deployments, health steps, and an empty inventory for real accounts", async () => {
  const env = makeEnv();
  const co = await signIn(env, DEMO_CO, "demo-pass-123");
  const a = (await call(env, "GET", "/api/companies/co-contoso", { cookie: co })).data;
  const inv = a.connectorInventory;
  assert.deepEqual(inv.summary, { catalog: 53, deployed: 10, healthy: 6, degraded: 2, failing: 1, deploying: 1, available: 43 });
  assert.equal(inv.asOf, "2026-12-03T00:00:00.000Z");
  for (const d of inv.deployments) {
    assert.deepEqual(d.steps.map((s) => s.key), ["credentials", "permissions", "reachable", "freshness", "match"], d.connectorId);
    assert.equal(d.state === "healthy", d.steps.every((s) => s.status === "ok"), d.connectorId);
  }
  const gh = inv.deployments.find((d) => d.connectorId === "github");
  assert.equal(gh.records, a.sbom.components.length);
  const kf = inv.deployments.find((d) => d.connectorId === "keyfactor");
  assert.equal(kf.state, "failing");
  assert.equal(kf.steps[0].status, "fail");
  assert.equal(kf.nextSync, null);
  const pe = await signIn(env, DEMO_PE, "demo-pass-123");
  const ws = (await call(env, "GET", "/api/workspace", { cookie: pe })).data;
  assert.deepEqual(Object.keys(ws.connectorFleet).sort(), ["pc-001", "pc-002", "pc-003", "pc-004"]);
  assert.equal(ws.connectorFleet["pc-003"].summary.failing, 1);
  const { buildInventory } = await import("../../customer-agents/connectors/inventory.mjs");
  assert.equal(buildInventory("someone-else", {}, "2026-12-03T00:00:00Z").summary.available, 53);
});

// ---- Request access (landing page) --------------------------------------------

const reqKeys = (kv) => [...kv.map.keys()].filter((k) => k.startsWith("access:"));
const ACCESS = { kind: "pe", name: "Pat Doe", email: "Pat@Fund.example", org: "Example Capital", role: "portops", situation: "diligence" };

test("request access stores a clean record in WAITLIST, not in DATA", async () => {
  const env = makeEnv({ DATA: undefined, WAITLIST: new MemoryKV() });
  const r = await call(env, "POST", "/api/request-access", { body: ACCESS });
  assert.equal(r.status, 201, r.text);
  const keys = reqKeys(env.WAITLIST);
  assert.equal(keys.length, 1);
  const rec = await env.WAITLIST.get(keys[0], "json");
  assert.equal(rec.email, "pat@fund.example");
  assert.equal(rec.situation, "diligence");
  // Binding WAITLIST leaves the app in demo-only mode.
  assert.equal((await call(env, "GET", "/api/health")).data.mode, "demo-only");
});

test("in full mode with no WAITLIST, requests go to DATA under their own prefix and never touch accounts", async () => {
  const env = makeEnv();
  const r = await call(env, "POST", "/api/request-access", { body: ACCESS });
  assert.equal(r.status, 201, r.text);
  const keys = reqKeys(env.DATA);
  assert.equal(keys.length, 1);
  assert.equal((await env.DATA.get(keys[0], "json")).email, "pat@fund.example");
  assert.equal(await env.DATA.get("user:pat@fund.example"), null);
});

test("request access validates input, rejects cross-site posts, and fails clearly with no storage bound", async () => {
  const env = makeEnv({ WAITLIST: new MemoryKV() });
  assert.equal((await call(env, "POST", "/api/request-access", { body: { ...ACCESS, role: "ceo" } })).status, 400);
  assert.equal((await call(env, "POST", "/api/request-access", { body: { ...ACCESS, email: "not-an-email" } })).status, 400);
  assert.equal((await call(env, "POST", "/api/request-access", { body: { ...ACCESS, name: "  " } })).status, 400);
  assert.equal((await call(env, "POST", "/api/request-access", { body: ACCESS, origin: "https://evil.test" })).status, 403);
  const off = makeEnv({ DATA: undefined, WAITLIST: undefined });
  assert.equal((await call(off, "POST", "/api/request-access", { body: ACCESS })).status, 503);
});

test("request access accepts the honeypot silently and limits each address", async () => {
  const env = makeEnv({ WAITLIST: new MemoryKV() });
  assert.equal((await call(env, "POST", "/api/request-access", { body: { ...ACCESS, website: "spam" } })).status, 202);
  assert.equal(reqKeys(env.WAITLIST).length, 0);
  const statuses = [];
  for (let i = 0; i < 11; i++) statuses.push((await call(env, "POST", "/api/request-access", { body: ACCESS })).status);
  assert.equal(statuses.filter((s) => s === 201).length, 10);
  assert.equal(statuses.at(-1), 429);
});
