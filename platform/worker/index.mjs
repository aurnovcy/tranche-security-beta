// Tranche Security platform: a Cloudflare Worker that serves the web app behind a login.
//
// Bindings and secrets (see platform/DEPLOY.md):
//   ASSETS          static files from platform/dist (served only through this Worker). Always present.
//
// Two modes:
//   Demo-only (default, no DATA binding): nothing to configure. The two demo accounts sign in with the
//     fixed passwords in demo.mjs. No storage, no password hashing, so it runs on Cloudflare's Free plan.
//   Full (DATA bound): accounts and workspaces are stored in KV and passwords are hashed with PBKDF2,
//     which needs the Paid plan. Also set these secrets:
//       DATA            KV namespace: accounts, workspaces, login rate limits
//       SESSION_SECRET  at least 32 random characters, signs session cookies
//       DEMO_PASSWORD   optional, replaces the fixed demo passwords
//       SIGNUP_CODE     invite code for creating a workspace. Unset = signup off

import { assess } from "../../risk-engine/src/core.mjs";
import { portfolioView } from "../../risk-engine/src/portfolio.mjs";
import { qbomFromSbom } from "../../risk-engine/src/qbom.mjs";
import { quantumPosture, portfolioPosture } from "../../risk-engine/src/posture.mjs";
import { CONNECTORS } from "../../customer-agents/connectors/registry.mjs";
import { buildInventory, inventoryFromSources } from "../../customer-agents/connectors/inventory.mjs";
import { ONBOARDING, ONBOARDING_IDS, sampleFor } from "../../customer-agents/connectors/onboarding.mjs";
import { composeEndpoints } from "../../customer-agents/connectors/cloud.mjs";
import { cbomFromTlsScan } from "../../risk-engine/src/core.mjs";
import {
  SESSION_SECONDS, SESSION_COOKIE, clearCookie, hashPassword, readCookie, safeEqualStrings,
  sessionCookie, signToken, verifyPassword, verifyToken,
} from "./auth.mjs";
import { DEMO_ACCOUNTS, DEMO_AS_OF, DEMO_ONLY_SESSION_SECRET, GUIDANCE, QUANTUM_GUIDANCE, demoPassword, demoRecords } from "./demo.mjs";
import { ValidationError, LIMITS, applyUpdate, parseIngest } from "./validate.mjs";

const MAX_BODY = 4_000_000;
const LOCK_SECONDS = 900;
const LIMIT_PER_EMAIL = 5;
const LIMIT_PER_IP = 30;
const MIN_PASSWORD = 12;

const PUBLIC_ASSETS = new Set(["/landing.html", "/landing.js", "/landing.css", "/login.html", "/login.js", "/editorial.css", "/platform.css", "/favicon.svg", "/favicon.ico", "/apple-touch-icon.png", "/shot-fund-overview.jpg", "/shot-fund-overview-phone.jpg", "/shot-fund-plan-phone.jpg", "/shot-fund-deadlines-phone.jpg", "/shot-fund-ic-phone.jpg", "/shot-fund-plan.jpg", "/shot-fund-deadlines.jpg", "/shot-fund-ic.jpg"]);
const PRIVATE_ASSETS = new Set(["/app.html", "/app.js", "/ui.js", "/names.js", "/resilience.js", "/quantum.js", "/connectors.js", "/posture.js", "/dossier.js", "/onboarding.js", "/portfolio.js"]);

const CSP = "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'";

// ---- Response helpers --------------------------------------------------------

function withHeaders(resp, extra = {}) {
  const r = new Response(resp.body, resp);
  r.headers.set("Content-Security-Policy", CSP);
  r.headers.set("X-Content-Type-Options", "nosniff");
  r.headers.set("X-Frame-Options", "DENY");
  r.headers.set("Referrer-Policy", "same-origin");
  r.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  r.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  for (const [k, v] of Object.entries(extra)) r.headers.set(k, v);
  return r;
}
const json = (data, status = 200, headers = {}) =>
  withHeaders(new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...headers } }));
const redirect = (to) => withHeaders(new Response(null, { status: 303, headers: { Location: to, "Cache-Control": "no-store" } }));
const fail = (status, error, headers) => json({ error }, status, headers);

// ---- Request helpers ---------------------------------------------------------

async function readJson(request) {
  if (!(request.headers.get("Content-Type") ?? "").includes("application/json")) throw new ValidationError("Send JSON.");
  const declared = Number(request.headers.get("Content-Length") ?? 0);
  if (declared > MAX_BODY) throw Object.assign(new ValidationError("That upload is too large. The limit is 4 MB."), { status: 413 });
  const text = await request.text();
  if (text.length > MAX_BODY) throw Object.assign(new ValidationError("That upload is too large. The limit is 4 MB."), { status: 413 });
  try {
    return JSON.parse(text);
  } catch {
    throw new ValidationError("That is not valid JSON.");
  }
}

function sameOrigin(request, url) {
  const origin = request.headers.get("Origin");
  return Boolean(origin) && origin === url.origin;
}

const normEmail = (v) => (typeof v === "string" ? v.trim().toLowerCase() : "");
const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,190}\.[^\s@]{2,}$/;
const randomHex = (bytes) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");

// ---- Sessions ----------------------------------------------------------------

const demoOnly = (env) => !env.DATA;

/** The signing key, or null when the server is half-configured (KV bound but no usable secret). */
function sessionSecret(env) {
  if (env.SESSION_SECRET && env.SESSION_SECRET.length >= 32) return env.SESSION_SECRET;
  return demoOnly(env) ? DEMO_ONLY_SESSION_SECRET : null; // fail closed when real accounts exist
}

async function getSession(request, env) {
  const secret = sessionSecret(env);
  if (!secret) return null;
  const session = await verifyToken(readCookie(request, SESSION_COOKIE), secret);
  // With no storage there are no real accounts. The key may be public, so accept only demo roles.
  if (session && demoOnly(env) && !(DEMO_ACCOUNTS[session.sub] && DEMO_ACCOUNTS[session.sub].role === session.role)) return null;
  return session;
}

async function startSession(env, request, { sub, role, org }, secure) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  const token = await signToken({ sub, role, org, exp }, sessionSecret(env));
  return { "Set-Cookie": sessionCookie(token, secure) };
}

// ---- Login rate limits (best effort: KV is eventually consistent) ------------

async function lockedFor(env, key, limit) {
  if (!env.DATA) return false;
  const rec = await env.DATA.get(key, "json");
  return rec && rec.count >= limit;
}
async function addFailure(env, key) {
  if (!env.DATA) return;
  const rec = (await env.DATA.get(key, "json")) ?? { count: 0 };
  await env.DATA.put(key, JSON.stringify({ count: rec.count + 1 }), { expirationTtl: LOCK_SECONDS });
}

// ---- Storage -----------------------------------------------------------------

const getUser = (env, email) => env.DATA.get(`user:${email}`, "json");
const getOrg = (env, id) => env.DATA.get(`org:${id}`, "json");
const putOrg = (env, org) => env.DATA.put(`org:${org.id}`, JSON.stringify(org));
const getRecord = (env, org, id) => env.DATA.get(`co:${org}:${id}`, "json");
const putRecord = (env, org, id, rec) => env.DATA.put(`co:${org}:${id}`, JSON.stringify(rec));

// ---- Views -------------------------------------------------------------------

function companyView(id, rec, now, real = false) {
  const assessment = assess({
    meta: { id, name: rec.meta.name, sector: rec.meta.sector ?? "" },
    sbom: rec.sbom,
    cbom: rec.cbom,
    vulns: rec.vulns ?? {},
    controls: rec.controls ?? null,
    now,
  });
  const coverage = {
    sbom: rec.sbom.components.length > 0,
    cbom: rec.cbom.cryptoAssets.length > 0,
    vulns: Object.keys(rec.vulns ?? {}).length > 0,
    controls: Boolean(assessment.controls),
  };
  // The Quantum CBOM is generated from the SBOM and the scan on request, so it is never stored.
  const qbom = qbomFromSbom(rec.sbom, rec.cbom, { name: rec.meta.name, now });
  const connectorInventory = real
    ? inventoryFromSources(rec.onboarding ?? {}, composeEndpoints(rec.onboarding?.sources), now)
    : buildInventory(id, { sbom: rec.sbom.components.length, tls: rec.cbom.cryptoAssets.length }, now);
  const posture = quantumPosture({ assessment, cbom: rec.cbom, sbom: rec.sbom, now });
  return { id, assessment, sbom: rec.sbom, cbom: rec.cbom, qbom, coverage, connectorInventory, posture };
}

/** Records and the clock for the signed-in account. Demo accounts use fixed data and a fixed date. */
async function loadRecords(env, session) {
  if (session.role.startsWith("demo-")) {
    return { now: new Date(DEMO_AS_OF), records: demoRecords(session.role).map((c) => [c.id, c]), org: null };
  }
  const org = await getOrg(env, session.org);
  if (!org) return { now: new Date(), records: [], org: null };
  const records = [];
  for (const id of org.companies) {
    const rec = await getRecord(env, org.id, id);
    if (rec) records.push([id, rec]);
  }
  return { now: new Date(), records, org };
}

// ---- Handlers ----------------------------------------------------------------

async function handleLogin(request, env, url) {
  const body = await readJson(request);
  const email = normEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  if (!sessionSecret(env)) return fail(500, "The server is not configured.");

  const eKey = `rl:e:${email}`;
  const iKey = `rl:i:${ip}`;
  if ((await lockedFor(env, eKey, LIMIT_PER_EMAIL)) || (await lockedFor(env, iKey, LIMIT_PER_IP))) {
    return fail(429, "Too many attempts. Try again in 15 minutes.", { "Retry-After": String(LOCK_SECONDS) });
  }

  let identity = null;
  if (email && password && password.length <= 200) {
    const demo = DEMO_ACCOUNTS[email];
    if (demo) {
      if (await safeEqualStrings(password, demoPassword(email, env))) identity = { sub: email, role: demo.role, org: "demo" };
    } else if (!demoOnly(env)) {
      const user = await getUser(env, email);
      // Hash even when the account does not exist, so response time does not reveal which emails are registered.
      const ok = await verifyPassword(user?.password ?? (await dummyHash()), password);
      if (user && ok) identity = { sub: email, role: user.role, org: user.org };
    }
  }
  if (!identity) {
    await Promise.all([addFailure(env, eKey), addFailure(env, iKey)]);
    return fail(401, "Email or password is incorrect.");
  }
  if (env.DATA) await env.DATA.delete(eKey);
  return json({ ok: true }, 200, await startSession(env, request, identity, url.protocol === "https:"));
}

let dummy;
const dummyHash = async () => (dummy ??= await hashPassword("not-a-real-password"));

async function handleSignup(request, env, url) {
  const body = await readJson(request);
  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  if (demoOnly(env)) return fail(403, "This site is in demo-only mode. Sign in with a demo account.");
  if (!sessionSecret(env)) return fail(500, "The server is not configured.");
  if (!env.SIGNUP_CODE) return fail(403, "Workspace creation is closed. Ask for an invite code.");

  const sKey = `rl:s:${ip}`;
  if (await lockedFor(env, sKey, 10)) return fail(429, "Too many attempts. Try again in 15 minutes.", { "Retry-After": String(LOCK_SECONDS) });
  if (!(await safeEqualStrings(String(body.inviteCode ?? ""), env.SIGNUP_CODE))) {
    await addFailure(env, sKey);
    return fail(403, "That invite code is not valid.");
  }

  const email = normEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";
  const kind = body.kind === "pe" ? "pe" : body.kind === "company" ? "company" : null;
  const orgName = typeof body.orgName === "string" ? body.orgName.trim().slice(0, 80) : "";
  if (!EMAIL.test(email) || email.endsWith("@demo.tranche.example") || DEMO_ACCOUNTS[email]) return fail(400, "Enter a valid work email.");
  if (password.length < MIN_PASSWORD || password.length > 200) return fail(400, `Use a password of at least ${MIN_PASSWORD} characters.`);
  if (!kind) return fail(400, "Choose a company or a private equity firm.");
  if (orgName.length < 2) return fail(400, kind === "pe" ? "Enter your firm's name." : "Enter your company's name.");
  if (await getUser(env, email)) return fail(409, "An account with that email already exists.");

  const org = { id: `org-${randomHex(8)}`, name: orgName, kind, companies: [], createdAt: new Date().toISOString() };
  if (kind === "company") {
    const sector = typeof body.sector === "string" ? body.sector.trim().slice(0, 60) : "";
    org.companies = ["main"];
    await putRecord(env, org.id, "main", { meta: { name: orgName, sector, internetFacing: [], suppliers: {} }, sbom: { components: [] }, cbom: { cryptoAssets: [] }, vulns: {}, updatedAt: org.createdAt });
  }
  await putOrg(env, org);
  const role = kind;
  await env.DATA.put(`user:${email}`, JSON.stringify({ email, role, org: org.id, password: await hashPassword(password), createdAt: org.createdAt }));
  return json({ ok: true }, 201, await startSession(env, request, { sub: email, role, org: org.id }, url.protocol === "https:"));
}

async function handleMe(env, session) {
  const demo = session.role.startsWith("demo-");
  const org = demo ? null : await getOrg(env, session.org);
  return json({
    email: session.sub,
    role: session.role,
    kind: session.role.endsWith("pe") ? "pe" : "company",
    demo,
    orgName: demo ? DEMO_ACCOUNTS[session.sub]?.orgName ?? "Demo" : org?.name ?? "",
    guidance: demo ? GUIDANCE[session.role] : null,
    quantumGuidance: demo ? QUANTUM_GUIDANCE[session.role] : null,
  });
}

/** Demo accounts see the whole catalog. A real workspace sees only the four sources self-serve onboarding offers. */
const connectorsFor = (real) => (real ? CONNECTORS.filter((c) => ONBOARDING_IDS.includes(c.id)) : CONNECTORS);

async function handleWorkspace(env, session) {
  const { now, records } = await loadRecords(env, session);
  const real = !session.role.startsWith("demo-");
  const views = records.map(([id, rec]) => companyView(id, rec, now, real));
  const isPe = session.role.endsWith("pe");
  return json({
    generatedAt: now.toISOString(),
    connectors: connectorsFor(real),
    posture: isPe && views.length ? portfolioPosture(views.map((v) => ({ id: v.id, name: v.assessment.name, posture: v.posture }))) : null,
    connectorFleet: Object.fromEntries(views.map((v) => [v.id, v.connectorInventory])),
    companies: views.map((v) => ({ id: v.id, assessment: v.assessment, coverage: v.coverage })),
    portfolio: isPe && views.length ? portfolioView(views.map((v) => v.assessment)) : null,
  });
}

async function handleCompanyGet(env, session, id) {
  const { now, records } = await loadRecords(env, session);
  const found = records.find(([rid]) => rid === id);
  if (!found) return fail(404, "Company not found.");
  const real = !session.role.startsWith("demo-");
  return json({ generatedAt: now.toISOString(), connectors: connectorsFor(real), ...companyView(id, found[1], now, real) });
}

function requireWriter(session) {
  if (session.role.startsWith("demo-")) return fail(403, "Demo accounts are read-only. Create a workspace to add your own data.");
  return null;
}

async function handleCompanyWrite(request, env, session, id) {
  const denied = requireWriter(session);
  if (denied) return denied;
  const org = await getOrg(env, session.org);
  if (!org) return fail(404, "Workspace not found.");
  const body = await readJson(request);

  let companyId = id;
  let existing = null;
  if (id) {
    if (!org.companies.includes(id)) return fail(404, "Company not found.");
    existing = await getRecord(env, org.id, id);
  } else {
    if (org.kind !== "pe") return fail(403, "A company workspace has one company.");
    if (org.companies.length >= LIMITS.companies) return fail(400, `A portfolio holds up to ${LIMITS.companies} companies.`);
    companyId = `c-${randomHex(4)}`;
  }
  const record = applyUpdate(body, existing);
  if (existing?.onboarding) record.onboarding = existing.onboarding;
  await putRecord(env, org.id, companyId, record);
  if (!id) {
    org.companies.push(companyId);
    await putOrg(env, org);
  }
  return json({ ok: true, id: companyId }, id ? 200 : 201);
}

async function handleCompanyDelete(env, session, id) {
  const denied = requireWriter(session);
  if (denied) return denied;
  const org = await getOrg(env, session.org);
  if (!org || org.kind !== "pe" || !org.companies.includes(id)) return fail(404, "Company not found.");
  org.companies = org.companies.filter((c) => c !== id);
  await putOrg(env, org);
  await env.DATA.delete(`co:${org.id}:${id}`);
  return json({ ok: true });
}

// ---- Guided onboarding -------------------------------------------------------
// A company workspace picks sources, creates a revocable sync token for each, and runs the agent next to its own
// credentials. The workspace stores only the mapped inventory the agent sends, never provider credentials.

const sha256Hex = async (text) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, "0")).join("");
const blankOnboarding = () => ({ selected: [], tokens: {}, sources: {} });

async function onboardingContext(env, session) {
  const denied = requireWriter(session);
  if (denied) return { error: denied };
  const org = await getOrg(env, session.org);
  if (!org) return { error: fail(404, "Workspace not found.") };
  if (org.kind !== "company") return { error: fail(403, "Guided connection is for company workspaces. A firm adds each portfolio company under Get started.") };
  const record = await getRecord(env, org.id, "main");
  if (!record) return { error: fail(404, "Company not found.") };
  return { org, record, ob: record.onboarding ?? blankOnboarding() };
}

/** Re-merges every source's latest data into the company's CBOM. */
function recompose(record) {
  const merged = composeEndpoints(record.onboarding.sources);
  record.cbom = cbomFromTlsScan({ endpoints: merged.endpoints });
  record.updatedAt = new Date().toISOString();
  return merged;
}

function onboardingView(ob) {
  const merged = composeEndpoints(ob.sources);
  const cloud = ONBOARDING.filter((c) => c.kind === "cloud");
  const connectors = ONBOARDING.map((c) => {
    const src = ob.sources[c.id];
    return {
      ...c, selected: ob.selected.includes(c.id), tokenIssuedAt: ob.tokens[c.id]?.createdAt ?? null,
      synced: Boolean(src), lastSync: src?.receivedAt ?? null, count: src?.count ?? 0, simulated: Boolean(src?.simulated), notes: src?.notes ?? null,
    };
  });
  return {
    selected: ob.selected, connectors,
    compose: { endpoints: merged.endpoints.length, matched: merged.matched, unmatched: merged.unmatched, services: merged.services },
    ready: cloud.some((c) => ob.sources[c.id] && ob.selected.includes(c.id)),
  };
}

async function handleOnboardingGet(env, session) {
  const ctx = await onboardingContext(env, session);
  if (ctx.error) return ctx.error;
  return json(onboardingView(ctx.ob));
}

async function handleOnboardingSelect(request, env, session) {
  const ctx = await onboardingContext(env, session);
  if (ctx.error) return ctx.error;
  const body = await readJson(request);
  const wanted = Array.isArray(body.selected) ? [...new Set(body.selected.filter((x) => ONBOARDING_IDS.includes(x)))] : [];
  if (!wanted.some((id) => ONBOARDING.find((c) => c.id === id)?.kind === "cloud")) {
    return fail(400, "Choose at least one cloud source. ServiceNow adds business context, but only a cloud source produces a CBOM.");
  }
  const { ob, record } = ctx;
  for (const id of ob.selected.filter((x) => !wanted.includes(x))) {
    if (ob.tokens[id]?.hash) await env.DATA.delete(`tok:${ob.tokens[id].hash}`);
    delete ob.tokens[id];
    delete ob.sources[id];
  }
  ob.selected = ONBOARDING_IDS.filter((id) => wanted.includes(id));
  record.onboarding = ob;
  recompose(record);
  await putRecord(env, ctx.org.id, "main", record);
  return json(onboardingView(ob));
}

async function handleOnboardingToken(env, session, id) {
  const ctx = await onboardingContext(env, session);
  if (ctx.error) return ctx.error;
  const { ob, record } = ctx;
  if (!ob.selected.includes(id)) return fail(400, "Choose that source first.");
  if (ob.tokens[id]?.hash) await env.DATA.delete(`tok:${ob.tokens[id].hash}`);
  const token = `trn_${randomHex(24)}`;
  const hash = await sha256Hex(token);
  await env.DATA.put(`tok:${hash}`, JSON.stringify({ org: ctx.org.id, company: "main", connector: id }));
  ob.tokens[id] = { createdAt: new Date().toISOString(), hash };
  record.onboarding = ob;
  await putRecord(env, ctx.org.id, "main", record);
  // The token is shown once. Only its hash is stored.
  return json({ token, view: onboardingView(ob) });
}

async function storeSync(env, org, record, id, parsed, { simulated }) {
  const ob = record.onboarding ?? blankOnboarding();
  ob.sources[id] = {
    receivedAt: new Date().toISOString(), simulated, agent: parsed.agent, count: parsed.count, notes: parsed.notes ?? null,
    ...(parsed.kind === "itsm" ? { services: parsed.services } : { endpoints: parsed.endpoints }),
  };
  record.onboarding = ob;
  const merged = recompose(record);
  await putRecord(env, org, "main", record);
  return merged;
}

async function handleOnboardingSample(env, session, id) {
  const ctx = await onboardingContext(env, session);
  if (ctx.error) return ctx.error;
  if (!ctx.ob.selected.includes(id)) return fail(400, "Choose that source first.");
  const sample = sampleFor(id);
  const parsed = parseIngest(id, { ...(id === "servicenow" ? { services: sample.services } : { endpoints: sample.endpoints, notes: sample.notes }), agent: { version: "sample", scope: "read-only" } });
  await storeSync(env, ctx.org.id, ctx.record, id, parsed, { simulated: true });
  return json(onboardingView(ctx.record.onboarding));
}

async function handleIngest(request, env, id) {
  if (!env.DATA) return fail(404, "Not found.");
  const auth = request.headers.get("Authorization") ?? "";
  const token = /^Bearer (trn_[0-9a-f]{48})$/.exec(auth)?.[1];
  if (!token) return fail(401, "Send the sync token as a Bearer token.");
  const grant = await env.DATA.get(`tok:${await sha256Hex(token)}`, "json");
  if (!grant || grant.connector !== id) return fail(401, "That sync token is not valid. Create a new one in your workspace.");
  const record = await getRecord(env, grant.org, grant.company);
  if (!record || !record.onboarding?.selected?.includes(id)) return fail(409, "That source is no longer selected in the workspace.");
  const parsed = parseIngest(id, await readJson(request));
  const merged = await storeSync(env, grant.org, record, id, parsed, { simulated: false });
  return json({ ok: true, received: parsed.count, endpoints: merged.endpoints.length, matched: merged.matched });
}

// ---- Request access (public landing page) -----------------------------------
// Stored in a WAITLIST namespace if one is bound, otherwise in DATA under its own key prefixes (access:, rl:a:).
// Binding WAITLIST alone does not switch the app out of demo-only mode; that switch is the DATA binding.
// With neither bound, the endpoint says requests are not open yet.

const ACCESS_KINDS = new Set(["pe", "company"]);
const ACCESS_ROLES = new Set(["portops", "deal", "cto", "security", "other"]);
const ACCESS_SITUATIONS = new Set(["diligence", "hold", "exit", "exploring"]);
const ACCESS_LIMIT_PER_IP = 10;

const cleanText = (v, max) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "");

async function handleRequestAccess(request, env) {
  const body = await readJson(request);
  if (typeof body.website === "string" && body.website.trim() !== "") return json({ ok: true }, 202); // honeypot: accept silently
  const kind = body.kind;
  const role = body.role;
  const situation = body.situation;
  const name = cleanText(body.name, 100);
  const org = cleanText(body.org, 120);
  const email = normEmail(body.email);
  if (!ACCESS_KINDS.has(kind) || !ACCESS_ROLES.has(role) || !ACCESS_SITUATIONS.has(situation)) throw new ValidationError("Choose an option in each list.");
  if (!name || !org) throw new ValidationError("Fill in your name and your firm or company.");
  if (!EMAIL.test(email) || email.length > 200) throw new ValidationError("Enter a valid work email.");
  const store = env.WAITLIST ?? env.DATA;
  if (!store) return fail(503, "Access requests are not open yet. The demo is available now.");

  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  const ipKey = `rl:a:${ip}`;
  const seen = (await store.get(ipKey, "json")) ?? { count: 0 };
  if (seen.count >= ACCESS_LIMIT_PER_IP) return fail(429, "Too many requests. Try again later.");
  await store.put(ipKey, JSON.stringify({ count: seen.count + 1 }), { expirationTtl: 3600 });

  const at = new Date().toISOString();
  await store.put(`access:${at}:${randomHex(4)}`, JSON.stringify({ at, kind, name, email, org, role, situation }));
  return json({ ok: true }, 201);
}

// ---- Routing -----------------------------------------------------------------

async function asset(env, url, path, { isPublic }) {
  const resp = await env.ASSETS.fetch(new Request(new URL(path, url.origin)));
  return withHeaders(resp, { "Cache-Control": isPublic ? "public, max-age=300" : "private, no-store" });
}

async function handleApi(request, env, url, session) {
  const { pathname: path } = url;
  const method = request.method;

  if (path === "/api/health" && method === "GET") {
    // The login page reads this to hide workspace creation in demo-only mode and to show the demo passwords.
    // They are shown only while they are the public defaults, never when a DEMO_PASSWORD secret is set.
    const demoPasswords = env.DEMO_PASSWORD ? null : Object.fromEntries(Object.entries(DEMO_ACCOUNTS).map(([email, a]) => [email, a.password]));
    return json({ ok: true, mode: demoOnly(env) ? "demo-only" : "full", demoPasswords });
  }

  // Agents sync with a Bearer token, not a cookie, so the same-origin check does not apply to them.
  const ingest = /^\/api\/ingest\/(aws|azure|gcp|servicenow)$/.exec(path);
  if (ingest && method === "POST") return handleIngest(request, env, ingest[1]);

  if (method !== "GET" && method !== "HEAD" && !sameOrigin(request, url)) return fail(403, "Cross-site requests are not allowed.");

  if (path === "/api/login" && method === "POST") return handleLogin(request, env, url);
  if (path === "/api/signup" && method === "POST") return handleSignup(request, env, url);
  if (path === "/api/request-access" && method === "POST") return handleRequestAccess(request, env);
  if (path === "/api/logout" && method === "POST") return json({ ok: true }, 200, { "Set-Cookie": clearCookie(url.protocol === "https:") });

  if (!session) return fail(401, "Sign in to continue.");

  if (path === "/api/me" && method === "GET") return handleMe(env, session);
  if (path === "/api/workspace" && method === "GET") return handleWorkspace(env, session);
  if (path === "/api/onboarding" && method === "GET") return handleOnboardingGet(env, session);
  if (path === "/api/onboarding" && method === "PUT") return handleOnboardingSelect(request, env, session);
  const ob = /^\/api\/onboarding\/(aws|azure|gcp|servicenow)\/(token|sample)$/.exec(path);
  if (ob && method === "POST") return ob[2] === "token" ? handleOnboardingToken(env, session, ob[1]) : handleOnboardingSample(env, session, ob[1]);
  if (path === "/api/companies" && method === "POST") return handleCompanyWrite(request, env, session, null);

  const m = /^\/api\/companies\/([A-Za-z0-9_-]{1,40})$/.exec(path);
  if (m) {
    if (method === "GET") return handleCompanyGet(env, session, m[1]);
    if (method === "PUT") return handleCompanyWrite(request, env, session, m[1]);
    if (method === "DELETE") return handleCompanyDelete(env, session, m[1]);
  }
  return fail(404, "Not found.");
}

// Lewis's fund dashboard (pe-dashboard/, built into dist/fund/). It shows the PE demo fund from risk-engine/out,
// so only the PE demo account sees it; every other account goes back to its own app.
function fundView(env, url, path, session) {
  if (session.role !== "demo-pe") return redirect("/");
  if (path === "/fund") return redirect("/fund/");
  return asset(env, url, path === "/fund/" ? "/fund/index.html" : path, { isPublic: false });
}

async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname;
  const session = await getSession(request, env);

  if (path.startsWith("/api/")) return handleApi(request, env, url, session);
  if (request.method !== "GET" && request.method !== "HEAD") return fail(405, "Method not allowed.");

  if (path === "/login") return session ? redirect("/") : asset(env, url, "/login.html", { isPublic: false });
  if (PUBLIC_ASSETS.has(path)) return asset(env, url, path, { isPublic: true });

  // Signed-out visitors to the home page get the public landing page. Signed-in users get the app, as before.
  // Not cacheable: "/" answers differently once the visitor signs in.
  if (path === "/" && !session) return asset(env, url, "/landing.html", { isPublic: false });
  if (!session) return redirect("/login");
  if (path === "/" || path === "/app") return asset(env, url, "/app.html", { isPublic: false });
  if (PRIVATE_ASSETS.has(path)) return asset(env, url, path, { isPublic: false });
  if (path === "/fund" || path.startsWith("/fund/")) return fundView(env, url, path, session);
  return withHeaders(new Response("Not found", { status: 404, headers: { "Content-Type": "text/plain" } }));
}

export default {
  async fetch(request, env) {
    try {
      return await route(request, env);
    } catch (err) {
      if (err instanceof ValidationError) return fail(err.status ?? 400, err.message);
      console.error("Unhandled error", err?.stack ?? err);
      return fail(500, "Something went wrong. Try again.");
    }
  },
};
