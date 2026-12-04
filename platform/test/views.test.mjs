// Run from the repo root:  node --test platform/test/views.test.mjs
// Runs the real browser scripts (ui.js, dossier.js, portfolio.js, app.js) against the real Worker,
// using a minimal fake DOM. It catches runtime errors and checks what each account sees.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { build } from "../build.mjs";
import { ROOT } from "../../risk-engine/src/assess.mjs";
import { installDom, findAll, byText, textOf, until } from "./dom-shim.mjs";

build();
const { default: worker } = await import("../worker/index.mjs");
const { MemoryKV } = await import("../dev/memory-kv.mjs");

const ORIGIN = "https://app.test";
const SECRET = "s".repeat(40);
const fixture = (c, f) => readFileSync(join(ROOT, "risk-engine", "fixtures", c, f), "utf8");
const jsonFile = (text) => ({ text: async () => text });

function makeEnv() {
  return {
    DATA: new MemoryKV(), SESSION_SECRET: SECRET, DEMO_PASSWORD: "demo-pass-123", SIGNUP_CODE: "invite-123",
    ASSETS: { fetch: async () => new Response("asset") },
  };
}

/** No visible "null", "undefined", or "NaN" anywhere on the page. */
function assertClean(root, label = "page") {
  const t = textOf(root);
  for (const bad of ["null", "undefined", "NaN", "[object"]) assert.ok(!t.includes(bad), `${label} shows "${bad}"`);
}

let counter = 0;
/** Boots the app as the given user and returns the fake root element. */
async function boot(env, cookie) {
  const root = installDom("app");
  const redirects = [];
  globalThis.location = { assign: (to) => redirects.push(to), origin: ORIGIN };
  globalThis.fetch = async (path, init = {}) => {
    const headers = { ...(init.headers ?? {}), Cookie: cookie };
    if ((init.method ?? "GET") !== "GET") headers.Origin = ORIGIN;
    return worker.fetch(new Request(ORIGIN + path, { method: init.method ?? "GET", headers, body: init.body }), env);
  };
  const base = join(ROOT, "platform", "public");
  const files = [join(ROOT, "design", "ui.js"), join(ROOT, "design", "names.js"), join(ROOT, "company-dashboard", "resilience.js"), join(ROOT, "company-dashboard", "connectors.js"), join(ROOT, "company-dashboard", "posture.js"), join(ROOT, "company-dashboard", "quantum.js"), join(ROOT, "company-dashboard", "dossier.js"), join(base, "portfolio.js"), join(base, "onboarding.js"), join(base, "app.js")];
  for (const f of files) await import(`${f}?run=${++counter}`);
  return { root, redirects };
}

async function login(env, email, password) {
  const res = await worker.fetch(new Request(ORIGIN + "/api/login", { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN }, body: JSON.stringify({ email, password }) }), env);
  assert.equal(res.status, 200);
  return res.headers.getSetCookie()[0].split(";")[0];
}
async function signup(env, kind, email, orgName) {
  const res = await worker.fetch(new Request(ORIGIN + "/api/signup", { method: "POST", headers: { "Content-Type": "application/json", Origin: ORIGIN }, body: JSON.stringify({ kind, orgName, sector: "Healthcare", email, password: "a-long-password-1", inviteCode: "invite-123" }) }), env);
  assert.equal(res.status, 201);
  return res.headers.getSetCookie()[0].split(";")[0];
}

test("demo PE: guidance on sign-in, then the portfolio view, then a dossier", async () => {
  const env = makeEnv();
  const { root } = await boot(env, await login(env, "demo-pe@demo.tranche.example", "demo-pass-123"));
  await until(() => textOf(root).includes("Portfolio ledger"));

  const text = textOf(root);
  assert.match(text, /Demo · Portfolio view/);
  assert.ok(!text.includes("Contoso"), "the company demo is not in the fund");
  assert.match(text, /Three of four portcos depend on one supplier/);
  assert.match(text, /3 of 4 portcos depend on OpenJS Foundation/);
  assert.match(text, /Supplier breach scenario/);
  assert.match(text, /axios@0\.21\.1/);
  assert.match(text, /Critical vulnerability/);
  assert.match(text, /Fund III \(demo\)/);
  assert.ok(!findAll(root, (n) => n.tag === "form").length, "demo accounts have no upload form");
  assertClean(root, "portfolio view");

  // The ledger lists all four portcos, highest risk first.
  const names = ["Acme Health", "Lumen Retail", "Harbor Financial Services", "Northwind Logistics"];
  const ledger = findAll(root, (n) => n.tag === "table")[0];
  const rows = findAll(ledger, (n) => n.tag === "tr").slice(1);
  assert.equal(rows.length, 4);
  names.forEach((name, i) => assert.ok(textOf(rows[i]).startsWith(name), `${name} at row ${i}`));

  // The guide can be closed and reopened.
  await byText(root, "button", "Close guide").fire("click");
  await until(() => !textOf(root).includes("Close guide"));
  assert.ok(byText(root, "button", "Demo guide"));

  // Open Acme's dossier from the ledger.
  await byText(rows[0], "button", "Acme Health").fire("click");
  await until(() => textOf(root).includes("Acme Health: resilience 41 of 100, below the target of 70"));
  assert.match(textOf(root), /Back to portfolio/);
  assert.match(textOf(root), /Upgrade axios to 0\.21\.4/);
  assertClean(root, "PE dossier");
  await byText(root, "button", "← Back to portfolio").fire("click");
  await until(() => textOf(root).includes("Portfolio ledger"));
});

test("demo company: Contoso on its own, with the resilience tabs and the evidence tabs and no portco picker", async () => {
  const env = makeEnv();
  const { root } = await boot(env, await login(env, "info@contoso.com", "demo-pass-123"));
  await until(() => textOf(root).includes("Contoso: resilience 49 of 100, below the target of 70"));
  assert.match(textOf(root), /Demo · Company view/);
  assert.match(textOf(root), /Company dossier/);
  assert.ok(!findAll(root, (n) => n.tag === "select" && n.attrs["aria-label"] === "Choose a portco").length, "a single company has no picker");
  assert.ok(!textOf(root).includes("Acme Health"), "the fund's companies are not in the company demo");

  const tabs = [
    ["Services", "Services and what each can tolerate"],
    ["Runway", "when each thing stops being safe to run"],
    ["Breach drill", "Walk an entry point through the network"],
    ["Plan and targets", "Moves ranked by gain per unit of effort"],
    ["Third Party Risk", "Supplier resilience"],
    ["Quantum Safe", "Post-quantum readiness"],
    ["Compensating Controls", "Network exposure"],
    ["Connectors", "10 deployed of 53"],
  ];
  for (const [tab, expected] of tabs) {
    await byText(root, "button", tab).fire("click");
    const panel = findAll(root, (n) => n.tag === "section" && n.attrs.role === "tabpanel" && !n.hidden)[0];
    assert.match(textOf(panel), new RegExp(expected), tab);
  }
  assert.ok(!findAll(root, (n) => n.tag === "button" && textOf(n) === "Dependencies").length, "Dependencies is now Third Party Risk");
  assert.ok(!findAll(root, (n) => n.tag === "button" && textOf(n) === "Crypto readiness").length, "Crypto readiness is now Quantum Safe");
  assertClean(root, "company dossier");

  const quantum = findAll(root, (n) => n.attrs?.id === "panel-quantum")[0];
  assert.match(textOf(quantum), /24 endpoints/);
  assert.match(textOf(quantum), /Harvest now, decrypt later/);
  assert.match(textOf(quantum), /Migration timeline/);
  assert.match(textOf(quantum), /Modernization program/);
  const controls = findAll(root, (n) => n.attrs?.id === "panel-controls")[0];
  for (const heading of ["Network perimeter", "Micro-segmentation by environment", "Isolation of recovery systems", "Legacy and end-of-support infrastructure"]) assert.match(textOf(controls), new RegExp(heading));
  const connectors = findAll(root, (n) => n.attrs?.id === "panel-connectors")[0];
  assert.match(textOf(connectors), /10 deployed of 53/);
  for (const name of ["GitHub", "ServiceNow", "CrowdStrike", "Palo Alto Networks", "Cloudflare", "VMware vCenter", "Illumio", "Snyk", "Okta"]) assert.match(textOf(connectors), new RegExp(name));
});

test("a new company is guided through onboarding and lands on a scored dossier", async () => {
  const env = makeEnv();
  const { root } = await boot(env, await signup(env, "company", "ceo@newco.example", "NewCo Health"));
  await until(() => textOf(root).includes("Set up NewCo Health"));

  assert.match(textOf(root), /Produce your crypto inputs/);
  assert.match(textOf(root), /scan-tls\.mjs/);
  assert.match(textOf(root), /Connect a data source/);
  assert.ok(!textOf(root).includes("Demo guide"));
  const todo = findAll(root, (n) => n.tag === "span" && n.className.includes("tag") && textOf(n) === "To do");
  assert.ok(todo.length >= 3);

  // Fill the form the way a browser would, with files.
  const form = findAll(root, (n) => n.tag === "form")[0];
  const fileInputs = findAll(form, (n) => n.tag === "input" && n.attrs.type === "file");
  assert.equal(fileInputs.length, 4);
  fileInputs[0].files = [jsonFile(fixture("acme-health", "package-lock.json"))];
  fileInputs[1].files = [jsonFile(fixture("acme-health", "tls-scan.json"))];
  fileInputs[2].files = [jsonFile(fixture("acme-health", "vulns.json"))];
  await form.fire("submit");

  await until(() => /NewCo Health: resilience/.test(textOf(root)));
  assert.match(textOf(root), /Upgrade axios/);
  assert.ok(!textOf(root).includes("No software bill of materials yet"));
  assertClean(root, "scored new company");
});

test("a bad upload shows the server's message and keeps the form usable", async () => {
  const env = makeEnv();
  const { root } = await boot(env, await signup(env, "company", "ceo@newco.example", "NewCo"));
  await until(() => textOf(root).includes("Set up NewCo"));
  const form = findAll(root, (n) => n.tag === "form")[0];
  const [software] = findAll(form, (n) => n.tag === "input" && n.attrs.type === "file");
  software.files = [jsonFile(JSON.stringify({ lockfileVersion: 1, dependencies: {} }))];
  await form.fire("submit");
  const error = findAll(form, (n) => n.className === "form-error")[0];
  assert.match(textOf(error), /not recognized/);
  software.files = [jsonFile("{ nope")];
  await form.fire("submit");
  assert.match(textOf(error), /not valid JSON/);
  const button = findAll(form, (n) => n.tag === "button")[0];
  assert.equal(button.disabled, false);
});

test("a coverage notice appears when a company has no vulnerability data", async () => {
  const env = makeEnv();
  const { root } = await boot(env, await signup(env, "company", "ceo@newco.example", "NewCo"));
  await until(() => textOf(root).includes("Set up NewCo"));
  const form = findAll(root, (n) => n.tag === "form")[0];
  const [software] = findAll(form, (n) => n.tag === "input" && n.attrs.type === "file");
  software.files = [jsonFile(fixture("harbor-financial", "package-lock.json"))];
  await form.fire("submit");
  await until(() => textOf(root).includes("NewCo: "));
  assert.match(textOf(root), /No vulnerability data attached/);
  assert.match(textOf(root), /No TLS scan yet/);
  assertClean(root, "partial-coverage company");
});

test("a new PE firm adds companies and reads the portfolio view", async () => {
  const env = makeEnv();
  const { root } = await boot(env, await signup(env, "pe", "partner@fund.example", "Fund V"));
  await until(() => textOf(root).includes("Set up Fund V"));
  assert.match(textOf(root), /Add your first portfolio company/);

  for (const [name, dir] of [["Acme", "acme-health"], ["Harbor", "harbor-financial"], ["Lumen", "lumen-retail"]]) {
    const form = findAll(root, (n) => n.tag === "form")[0];
    const inputs = findAll(form, (n) => n.tag === "input");
    inputs.find((n) => n.attrs.type === "text" && n.attrs.maxlength === "80").value = name;
    const files = inputs.filter((n) => n.attrs.type === "file");
    files[0].files = [jsonFile(fixture(dir, "package-lock.json"))];
    files[1].files = [jsonFile(fixture(dir, "tls-scan.json"))];
    files[2].files = [jsonFile(fixture(dir, "vulns.json"))];
    const suppliers = findAll(form, (n) => n.tag === "textarea")[0];
    suppliers.value = Object.entries(JSON.parse(fixture(dir, "meta.json")).suppliers).map(([k, v]) => `${k} = ${v}`).join("\n");
    await form.fire("submit");
    await until(() => textOf(root).includes("Portfolio ledger"));
    if (name !== "Lumen") await byText(root, "button", "Add a company").fire("click");
  }
  assert.match(textOf(root), /Fund V/);
  assert.match(textOf(root), /3 of 3 portcos depend on OpenJS Foundation/);
  assertClean(root, "new PE portfolio");
  assert.match(textOf(root), /Acme/);
  assert.ok(!textOf(root).includes("Demo guide"));
});

test("the app sends a signed-out visitor to the login page", async () => {
  const env = makeEnv();
  const { redirects } = await boot(env, "tr_session=bad.token");
  await until(() => redirects.length > 0);
  assert.equal(redirects[0], "/login");
});

test("the standalone local dashboard still renders from data.js", async () => {
  const root = installDom("root");
  globalThis.window = globalThis;
  new Function("window", readFileSync(join(ROOT, "company-dashboard", "data.js"), "utf8"))(globalThis);
  assert.deepEqual(globalThis.TRANCHE_DATA.companies.map((c) => c.assessment.name), ["Contoso"]);
  assert.equal(globalThis.TRANCHE_DATA.connectors.length, 53);
  for (const f of [join(ROOT, "design", "ui.js"), join(ROOT, "company-dashboard", "resilience.js"), join(ROOT, "company-dashboard", "dossier.js"), join(ROOT, "company-dashboard", "local.js")]) {
    await import(`${f}?local=${++counter}`);
  }
  assert.match(textOf(root), /Contoso: resilience 49 of 100, below the target of 70/);
  assert.ok(!findAll(root, (n) => n.tag === "select" && n.attrs["aria-label"] === "Choose a portco").length, "the local dashboard shows one company");
  assert.match(textOf(root), /Export board packet/);
  assertClean(root, "local dashboard");
  delete globalThis.TRANCHE_DATA;
});

test("Quantum Readiness is a separate tab for the company demo and the PE demo", async () => {
  const env = makeEnv();
  const co = await boot(env, await login(env, "info@contoso.com", "demo-pass-123"));
  await until(() => textOf(co.root).includes("Contoso"));
  const tab = byText(co.root, "button", "Quantum Readiness");
  assert.ok(tab, "the company view has the Quantum Readiness tab");
  assert.ok(byText(co.root, "button", "Cyber Resiliency"), "the Dossier tab is now Cyber Resiliency");
  assert.ok(!byText(co.root, "button", "Dossier"));
  await tab.fire("click");
  await until(() => textOf(co.root).includes("quantum readiness 25 of 100"));
  const t = textOf(co.root);
  assert.match(t, /Contoso: quantum readiness 25 of 100, exposed against a target of 75/);
  assert.match(t, /Six components, each a counted ratio/);
  assert.match(t, /Alignment with CISA's discovery and inventory strategy/);
  assert.match(t, /Quantum Cryptographic Bill of Materials/);
  assert.match(t, /Download QBOM \(CycloneDX 1\.6 JSON\)/);
  assert.match(t, /jsonwebtoken/);
  assert.match(t, /Readiness after each step/);
  assert.match(t, /Moves ranked by gain per unit of effort/);
  assert.match(t, /Quantum connectors/);
  assert.match(t, /IBM Guardium Quantum Safe/);
  assert.ok(!t.includes("Compensating Controls ·"), "the Quantum view is narrowed to quantum readiness");
  assertClean(co.root, "company quantum");

  const pe = await boot(env, await login(env, "demo-pe@demo.tranche.example", "demo-pass-123"));
  await until(() => textOf(pe.root).includes("Portfolio ledger"));
  await byText(pe.root, "button", "Quantum Readiness").fire("click");
  await until(() => textOf(pe.root).includes("quantum readiness 32 of 100"));
  const p = textOf(pe.root);
  assert.match(p, /Fund III \(demo\): quantum readiness 32 of 100, exposed against a target of 75/);
  assert.match(p, /Companies, least ready first/);
  assert.match(p, /Harbor Financial Services/);
  assert.ok(!p.includes("Contoso"));
  assertClean(pe.root, "fund quantum");
  await byText(pe.root, "button", "Harbor Financial Services").fire("click");
  await until(() => textOf(pe.root).includes("Harbor Financial Services: quantum readiness 24 of 100"));
  assert.match(textOf(pe.root), /Back to fund quantum readiness/);
  assertClean(pe.root, "portco quantum");
});

test("quantum readiness is an internal tab with its own guide, and there is no view switch", async () => {
  const env = makeEnv();
  const co = await boot(env, await login(env, "info@contoso.com", "demo-pass-123"));
  await until(() => textOf(co.root).includes("resilience 49 of 100"));
  assert.match(textOf(co.root), /Demo · Company view/);
  assert.ok(!byText(co.root, "button", "Switch to quantum view"), "no view switch in the header");
  await byText(co.root, "button", "Quantum Readiness").fire("click");
  await until(() => textOf(co.root).includes("quantum readiness 25 of 100"));
  assert.match(textOf(co.root), /Demo · Quantum view/);
  assert.match(textOf(co.root), /Contoso's quantum readiness is 25 against a target of 75/);
  assert.ok(byText(co.root, "button", "Cyber Resiliency"), "the other internal tab is still there");
  await byText(co.root, "button", "Cyber Resiliency").fire("click");
  await until(() => textOf(co.root).includes("resilience 49 of 100"));
});

test("connectors list deployed inventory with health steps, and the rest as deployable", async () => {
  const env = makeEnv();
  const co = await boot(env, await login(env, "info@contoso.com", "demo-pass-123"));
  await until(() => textOf(co.root).includes("Contoso: resilience 49 of 100"));
  await byText(co.root, "button", "Connectors").fire("click");
  const panel = () => textOf(findAll(co.root, (n) => n.tag === "section" && n.attrs.role === "tabpanel" && !n.hidden)[0]);
  const t = panel();
  assert.match(t, /10 deployed of 53/);
  assert.match(t, /Deployed · 10/);
  assert.match(t, /Available to deploy · 43/);
  assert.match(t, /Health steps · 5 of 5 passing/);
  assert.match(t, /Credentials valid/);
  assert.match(t, /Permissions read-only and scoped/);
  assert.match(t, /The OAuth client secret was rejected/);
  assert.match(t, /API key expires in 9 days/);
  assert.match(t, /Deployment checklist/);
  const disabled = findAll(co.root, (n) => n.tag === "button" && textOf(n) === "Run health check");
  assert.ok(disabled.length === 10 && disabled.every((b) => b.attrs.disabled !== undefined), "actions are shown but disabled in the demo");
  await byText(co.root, "button", "Needs attention").fire("click");
  assert.doesNotMatch(panel(), /Available to deploy ·/);
  assert.match(panel(), /Deployed · 4/);
  await byText(co.root, "button", "Available to deploy").fire("click");
  assert.doesNotMatch(panel(), /Health steps/);
  assertClean(co.root, "connector inventory");

  await byText(co.root, "button", "Quantum Readiness").fire("click");
  await until(() => textOf(co.root).includes("quantum readiness 25 of 100"));
  await byText(co.root, "button", "Quantum connectors").fire("click");
  assert.match(panel(), /5 deployed of 24/);
  assert.match(panel(), /Deployed · 5/);
  assert.match(panel(), /Dependency-Track|Dependency Track/);

  const pe = await boot(env, await login(env, "demo-pe@demo.tranche.example", "demo-pass-123"));
  await until(() => textOf(pe.root).includes("Portfolio ledger"));
  await byText(pe.root, "button", "Quantum Readiness").fire("click");
  await until(() => textOf(pe.root).includes("quantum readiness 32 of 100"));
  await byText(pe.root, "button", "Quantum connectors").fire("click");
  assert.match(textOf(pe.root), /Connector fleet|Quantum connectors/);
  assert.match(textOf(pe.root), /By connector/);
  assert.match(textOf(pe.root), /By company/);
  assertClean(pe.root, "connector fleet");
});

test("quantum posture tabs: stages, asset graph, root causes, verification, policy, and the fund view", async () => {
  const env = makeEnv();
  const co = await boot(env, await login(env, "info@contoso.com", "demo-pass-123"));
  await until(() => textOf(co.root).includes("Contoso: resilience 49 of 100"));
  await byText(co.root, "button", "Quantum Readiness").fire("click");
  await until(() => textOf(co.root).includes("quantum readiness 25 of 100"));
  const panel = () => textOf(findAll(co.root, (n) => n.tag === "section" && n.attrs.role === "tabpanel" && !n.hidden)[0]);
  const tab = async (label) => { await byText(co.root, "button", label).fire("click"); return panel(); };

  let t = await tab("Asset discovery");
  assert.match(t, /120 assets · 0 stale/);
  for (const stage of ["Below hygiene", "Hygienic", "PQC-capable", "HNDL-protected", "PQC-complete"]) assert.match(t, new RegExp(stage));
  assert.match(t, /Asset graph/);
  assert.match(t, /Where TLS ends/);
  const chip = byText(co.root, "button", "app-api");
  await chip.fire("click");
  assert.match(panel(), /app-api\.contoso\.example/);
  assert.ok(findAll(co.root, (n) => n.tag === "svg" && /app-api\.contoso\.example: capable/.test(n.attrs["aria-label"] ?? "") || /app-api/.test(n.attrs["aria-label"] ?? "")).length >= 1, "the graph is labelled for the selected asset");

  t = await tab("Root causes");
  assert.match(t, /60 findings → 7 causes/);
  assert.match(t, /60 open findings collapse into 7 root causes/);
  assert.match(t, /closes 24 on its own/);
  assert.match(t, /Ranked fixes/);
  await byText(co.root, "button", "Certificates are issued with RSA and ECDSA").fire("click");
  assert.match(panel(), /Certificate re-issuance/);
  assert.match(panel(), /24 of 24|Verified24 of 24/);

  t = await tab("Agent verification");
  assert.match(t, /60 of 60 findings verified/);
  assert.match(t, /0 of 4 recommendations approved/);
  assert.match(t, /Nothing changes until a person approves it/);
  await byText(co.root, "button", "Approve").fire("click");
  assert.match(panel(), /1 of 4 recommendations approved/);
  assert.match(panel(), /Approved · change drafted \(simulated\)/);

  t = await tab("Policy");
  assert.match(t, /8 of 9 rules broken/);
  assert.match(t, /NIST SP 800-52r2/);
  assert.match(t, /CNSA 2\.0/);
  assert.match(t, /Framework coverage/);
  assertClean(co.root, "quantum posture");

  const pe = await boot(env, await login(env, "demo-pe@demo.tranche.example", "demo-pass-123"));
  await until(() => textOf(pe.root).includes("Portfolio ledger"));
  await byText(pe.root, "button", "Quantum Readiness").fire("click");
  await until(() => textOf(pe.root).includes("quantum readiness 32 of 100"));
  await byText(pe.root, "button", "Shared root causes").fire("click");
  const p = textOf(pe.root);
  assert.match(p, /49 findings · 7 shared causes/);
  assert.match(p, /Root causes shared across companies/);
  assert.match(p, /Load balancer-terminated endpoints/);
  assertClean(pe.root, "fund posture");
});

test("new company: guided onboarding from source choice to a quantum plan", async () => {
  const env = makeEnv();
  const { root } = await boot(env, await signup(env, "company", "ops@onboard.example", "Onboard Co"));
  await until(() => textOf(root).includes("1. Choose what to connect"));
  let text = textOf(root);
  for (const name of ["AWS", "Azure", "Google Cloud", "ServiceNow"]) assert.ok(text.includes(name), name);
  assert.match(text, /Advanced: upload files instead/);
  assertClean(root, "onboarding start");

  // ServiceNow alone is refused: a cloud source is needed for the CBOM.
  const pick = (id) => findAll(root, (n) => n.tag === "input" && n.attrs?.id === `ob-pick-${id}`)[0];
  pick("servicenow").checked = true; pick("servicenow").fire("change");
  await byText(root, "button", "Continue").fire("click");
  await until(() => textOf(root).includes("Choose at least one cloud source"));

  pick("aws").checked = true; pick("aws").fire("change");
  await byText(root, "button", "Continue").fire("click");
  await until(() => textOf(root).includes("A. Give the agent read-only access") || textOf(root).includes("Create sync token"));
  await byText(root, "button", "Create sync token").fire("click");
  await until(() => findAll(root, (n) => n.tag === "code" && n.className === "secret").length === 1);
  assert.match(textOf(findAll(root, (n) => n.tag === "code" && n.className === "secret")[0]), /^trn_[0-9a-f]{48}$/);

  await byText(root, "button", "Use sample data").fire("click");
  await until(() => textOf(root).includes("Open Quantum Readiness"));
  text = textOf(root);
  assert.match(text, /Sample data/);
  assert.match(text, /Endpoints in the CBOM/);
  assertClean(root, "onboarding results");
});
