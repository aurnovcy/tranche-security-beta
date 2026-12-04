// Run from the repo root:  node --test platform/test/onboarding.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "../build.mjs";
import { SAMPLE_STUBS, sampleFor, ONBOARDING, ONBOARDING_IDS } from "../../customer-agents/connectors/onboarding.mjs";
import { mapAws, mapAzure, mapGcp, mapServiceNow, composeEndpoints, parseKeyAlgorithm, elbPolicyHybrid, elbPolicyVersion, shelfLifeFor } from "../../customer-agents/connectors/cloud.mjs";
import { run as runAgent, collectAws, collectAzure, collectGcp, probe, parseArgs, parsePem } from "../../customer-agents/tranche-agent.mjs";

build();
const { default: worker } = await import("../worker/index.mjs");
const { MemoryKV } = await import("../dev/memory-kv.mjs");

const ORIGIN = "https://app.test";
const makeEnv = () => ({ DATA: new MemoryKV(), SESSION_SECRET: "s".repeat(40), DEMO_PASSWORD: "demo-pass-123", SIGNUP_CODE: "invite-123", ASSETS: { fetch: async () => new Response("x") } });

async function call(env, method, path, { body, cookie, headers = {} } = {}) {
  const h = { ...headers };
  if (cookie) h.Cookie = cookie;
  if (method !== "GET") h.Origin = ORIGIN;
  if (body !== undefined) h["Content-Type"] = "application/json";
  const res = await worker.fetch(new Request(ORIGIN + path, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined }), env);
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* not json */ }
  return { res, status: res.status, data };
}
async function signUp(env, kind = "company", email = "ops@nimbus.example") {
  const r = await call(env, "POST", "/api/signup", { body: { kind, orgName: "Nimbus Labs", sector: "Software", email, password: "a-long-password-1", inviteCode: "invite-123" } });
  assert.equal(r.status, 201);
  return (r.res.headers.getSetCookie()[0] ?? "").split(";")[0];
}
const workerFetch = (env) => (url, init) => worker.fetch(new Request(url, init), env);

test("mappers read provider shapes into TLS scan endpoints", () => {
  assert.deepEqual(parseKeyAlgorithm("EC_prime256v1"), { keyAlgorithm: "ECDSA", keyBits: 256 });
  assert.deepEqual(parseKeyAlgorithm("RSA-3072"), { keyAlgorithm: "RSA", keyBits: 3072 });
  assert.equal(elbPolicyHybrid("ELBSecurityPolicy-TLS13-1-2-PQ-2025-09"), true);
  assert.equal(elbPolicyHybrid("ELBSecurityPolicy-TLS13-1-2-2021-06"), false);
  assert.equal(elbPolicyVersion("ELBSecurityPolicy-TLS13-1-2-2021-06"), "1.3");
  assert.equal(elbPolicyVersion("ELBSecurityPolicy-TLS-1-2-2017-01"), "1.2");

  const aws = mapAws(SAMPLE_STUBS.aws);
  assert.equal(aws.endpoints.length, 5);
  assert.equal(aws.notes.unattached, 1, "the unused ACM certificate is counted, not scanned");
  const app = aws.endpoints.find((e) => e.host.startsWith("app."));
  assert.deepEqual([app.version, app.keyExchange, app.terminator, app.internetFacing], ["1.3", "X25519MLKEM768", "load-balancer", true]);
  assert.equal(aws.endpoints.find((e) => e.host.startsWith("www.")).terminator, "cdn");
  assert.equal(aws.endpoints.find((e) => e.host.startsWith("admin.")).internetFacing, false);

  const az = mapAzure(SAMPLE_STUBS.azure);
  assert.equal(az.endpoints.length, 3);
  assert.equal(az.endpoints.find((e) => e.host.startsWith("crm.")).keyBits, 3072);
  assert.equal(az.endpoints.find((e) => e.host.startsWith("hr.")).internetFacing, false);
  assert.equal(az.endpoints.find((e) => e.host.startsWith("hr.")).version, "1.3");

  const gcp = mapGcp(SAMPLE_STUBS.gcp);
  assert.equal(gcp.endpoints.length, 2);
  assert.equal(gcp.endpoints.find((e) => e.host.startsWith("data.")).internetFacing, false);
  assert.equal(gcp.endpoints.find((e) => e.host.startsWith("data.")).keyAlgorithm, undefined, "a managed certificate does not say its key type");

  assert.equal(shelfLifeFor("Restricted"), 25);
  assert.equal(shelfLifeFor("Confidential"), 10);
  assert.equal(shelfLifeFor("Something else"), undefined);
  const sn = mapServiceNow(SAMPLE_STUBS.servicenow);
  assert.equal(sn.services.length, 9);
  assert.equal(sn.services.find((s) => s.name === "Client payments").criticality, "high");
  assert.equal(sn.services.find((s) => s.name === "Reporting").shelfLifeYears, undefined);
});

test("composing sources adds ServiceNow context and keeps the first source for a host", () => {
  const src = Object.fromEntries(ONBOARDING_IDS.map((id) => [id, sampleFor(id)]));
  const c = composeEndpoints(src);
  assert.equal(c.endpoints.length, 10);
  assert.equal(c.matched, 9);
  assert.equal(c.unmatched, 1);
  const pay = c.endpoints.find((e) => e.host.startsWith("pay."));
  assert.deepEqual([pay.system, pay.dataShelfLifeYears, pay.owner], ["Client payments", 25, "Payments"]);
  assert.equal(composeEndpoints({ aws: sampleFor("aws") }).matched, 0);
  const wild = composeEndpoints({ aws: { endpoints: [{ host: "a.shop.example" }] }, servicenow: { services: [{ name: "Shop", hosts: ["*.shop.example"], shelfLifeYears: 5 }] } });
  assert.equal(wild.endpoints[0].system, "Shop");
});

test("the agent collects with read-only commands, maps, and sends only the inventory", async () => {
  const calls = [];
  const stub = SAMPLE_STUBS.aws;
  const runCli = (cmd, args) => {
    calls.push([cmd, ...args].join(" "));
    const key = args.join(" ");
    if (key.startsWith("acm list-certificates")) return { CertificateSummaryList: stub.certificates.map((c) => ({ CertificateArn: c.CertificateArn })) };
    if (key.startsWith("acm describe-certificate")) return { Certificate: stub.certificates.find((c) => key.includes(c.CertificateArn)) };
    if (key.startsWith("elbv2 describe-load-balancers")) return { LoadBalancers: stub.loadBalancers.map((l) => ({ LoadBalancerArn: l.arn, LoadBalancerName: l.name, DNSName: l.dnsName, Scheme: l.scheme })) };
    if (key.startsWith("elbv2 describe-listeners")) {
      const lb = stub.loadBalancers.find((l) => key.includes(l.arn));
      return { Listeners: lb.listeners.map((l) => ({ Protocol: l.protocol, SslPolicy: l.sslPolicy, Certificates: [{ CertificateArn: l.certificateArn }] })) };
    }
    if (key.startsWith("cloudfront list-distributions")) return { DistributionList: { Items: stub.distributions } };
    throw new Error(`unexpected command: ${key}`);
  };
  assert.ok(Object.keys(collectAws(runCli)).join() === "certificates,loadBalancers,distributions");
  assert.ok(calls.every((c) => /^aws (acm (list|describe)|elbv2 describe|cloudfront list)/.test(c)), "only list and describe calls");

  const dry = await runAgent(["aws", "--dry-run"], { runCli, env: {}, log: () => {} });
  assert.equal(dry.sent, false);
  assert.equal(dry.body.endpoints.length, 5);
  assert.deepEqual(dry.body.agent, { version: "0.1", scope: "read-only" });
  assert.ok(!JSON.stringify(dry.body).match(/AKIA|secret|password/i), "no credential-looking content in the payload");

  await assert.rejects(runAgent(["aws", "--url", "https://x.example"], { runCli, env: {}, log: () => {} }), /TRANCHE_TOKEN/);
  await assert.rejects(runAgent(["aws"], { runCli, env: { TRANCHE_TOKEN: "trn_" + "a".repeat(48) }, log: () => {} }), /--url/);
  await assert.rejects(runAgent(["ftp"], { env: {}, log: () => {} }), /Usage/);
  assert.deepEqual(parseArgs(["gcp", "--url", "https://x", "--project", "p", "--dry-run"]).flags, { url: "https://x", project: "p", "dry-run": true });
});

test("the agent reads ServiceNow over HTTPS with paging and its own credentials", async () => {
  const seen = [];
  const fetchStub = async (url, init) => { seen.push({ url, auth: init.headers.Authorization }); return new Response(JSON.stringify({ result: SAMPLE_STUBS.servicenow }), { status: 200 }); };
  const env = { SERVICENOW_INSTANCE: "https://nimbus.service-now.com/", SERVICENOW_USER: "svc", SERVICENOW_PASSWORD: "pw", SERVICENOW_HOST_FIELD: "url" };
  const out = await runAgent(["servicenow", "--dry-run"], { env, fetch: fetchStub, log: () => {} });
  assert.equal(out.body.services.length, 9);
  assert.equal(seen.length, 1);
  assert.match(seen[0].url, /^https:\/\/nimbus\.service-now\.com\/api\/now\/table\/cmdb_ci_service\?/);
  assert.match(seen[0].auth, /^Basic /);
  assert.ok(!JSON.stringify(out.body).includes("pw"), "the password is never part of what is sent");
  await assert.rejects(runAgent(["servicenow", "--dry-run"], { env: {}, fetch: fetchStub, log: () => {} }), /SERVICENOW_INSTANCE/);
  await assert.rejects(runAgent(["servicenow", "--dry-run"], { env, fetch: async () => new Response("no", { status: 403 }), log: () => {} }), /403/);
});

test("a live handshake overrides what a policy name says", async () => {
  const eps = [{ host: "a.example", internetFacing: true, version: "1.2" }, { host: "b.example", internetFacing: false, version: "1.2" }, { host: "*.c.example", internetFacing: true, version: "1.2" }];
  const scan = async (host) => (host === "a.example" ? { ok: true, endpoint: { version: "1.3", keyExchange: "X25519MLKEM768", keyAlgorithm: "ECDSA", keyBits: 256, cipherAlgorithms: ["AES-256-GCM"] } } : { ok: false });
  const r = await probe(eps, scan);
  assert.equal(r.observed, 1);
  assert.deepEqual([r.endpoints[0].version, r.endpoints[0].keyExchange], ["1.3", "X25519MLKEM768"]);
  assert.equal(r.endpoints[1].version, "1.2", "internal hosts are not probed");
  assert.equal(parsePem("not a certificate").keyAlgorithm, undefined);
});

test("onboarding offers only cloud infrastructure and ServiceNow", () => {
  assert.deepEqual(ONBOARDING.map((c) => c.id), ["aws", "azure", "gcp", "servicenow"]);
  assert.deepEqual(ONBOARDING.map((c) => c.kind), ["cloud", "cloud", "cloud", "itsm"]);
  for (const c of ONBOARDING) assert.ok(c.reads.length && c.doesNotRead.length && c.access.length && c.agent.startsWith("node customer-agents/tranche-agent.mjs"), c.id);
});

test("a new company connects sources, syncs through the agent, and gets a CBOM and a plan", async () => {
  const env = makeEnv();
  const cookie = await signUp(env);
  const view = await call(env, "GET", "/api/onboarding", { cookie });
  assert.equal(view.status, 200);
  assert.equal(view.data.ready, false);
  assert.equal(view.data.connectors.length, 4);

  const ws0 = (await call(env, "GET", "/api/workspace", { cookie })).data;
  assert.deepEqual(ws0.connectors.map((c) => c.id).sort(), ["aws", "azure", "gcp", "servicenow"], "a real workspace sees only the self-serve sources");

  assert.equal((await call(env, "PUT", "/api/onboarding", { cookie, body: { selected: ["servicenow"] } })).status, 400, "ServiceNow alone cannot produce a CBOM");
  assert.equal((await call(env, "PUT", "/api/onboarding", { cookie, body: { selected: ["github", "aws"] } })).data.selected.join(), "aws", "unknown sources are dropped");
  const sel = await call(env, "PUT", "/api/onboarding", { cookie, body: { selected: ["aws", "servicenow"] } });
  assert.equal(sel.data.selected.join(), "aws,servicenow");

  assert.equal((await call(env, "POST", "/api/onboarding/azure/token", { cookie })).status, 400, "an unselected source gets no token");
  const t = await call(env, "POST", "/api/onboarding/aws/token", { cookie });
  assert.match(t.data.token, /^trn_[0-9a-f]{48}$/);
  assert.ok(!JSON.stringify(t.data.view).includes(t.data.token), "the token is shown once and never listed again");
  const stored = JSON.stringify([...env.DATA.map.values()]);
  assert.ok(!stored.includes(t.data.token), "only the token's hash is stored");

  // Before any sync the deployment is waiting, with the credentials step done.
  const waiting = (await call(env, "GET", "/api/companies/main", { cookie })).data.connectorInventory;
  const w = waiting.deployments.find((d) => d.connectorId === "aws");
  assert.equal(w.state, "deploying");
  assert.equal(w.steps[0].status, "ok");
  assert.equal(w.steps[2].status, "pending");

  // The agent syncs through the real ingest route.
  const stub = SAMPLE_STUBS.aws;
  const runCli = (cmd, args) => {
    const key = args.join(" ");
    if (key.startsWith("acm list-certificates")) return { CertificateSummaryList: stub.certificates.map((c) => ({ CertificateArn: c.CertificateArn })) };
    if (key.startsWith("acm describe-certificate")) return { Certificate: stub.certificates.find((c) => key.includes(c.CertificateArn)) };
    if (key.startsWith("elbv2 describe-load-balancers")) return { LoadBalancers: stub.loadBalancers.map((l) => ({ LoadBalancerArn: l.arn, LoadBalancerName: l.name, DNSName: l.dnsName, Scheme: l.scheme })) };
    if (key.startsWith("elbv2 describe-listeners")) { const lb = stub.loadBalancers.find((l) => key.includes(l.arn)); return { Listeners: lb.listeners.map((l) => ({ Protocol: l.protocol, SslPolicy: l.sslPolicy, Certificates: [{ CertificateArn: l.certificateArn }] })) }; }
    return { DistributionList: { Items: stub.distributions } };
  };
  const sent = await runAgent(["aws", "--url", ORIGIN], { runCli, env: { TRANCHE_TOKEN: t.data.token }, fetch: workerFetch(env), log: () => {} });
  assert.equal(sent.reply.endpoints, 5);

  const after = (await call(env, "GET", "/api/onboarding", { cookie })).data;
  assert.equal(after.ready, true);
  const aws = after.connectors.find((c) => c.id === "aws");
  assert.deepEqual([aws.synced, aws.count, aws.simulated], [true, 5, false]);

  const co = (await call(env, "GET", "/api/companies/main", { cookie })).data;
  assert.equal(co.cbom.cryptoAssets.filter((a) => a.kind === "protocol").length, 5);
  assert.equal(co.assessment.qri.endpoints.total, 5);
  assert.ok(co.assessment.qri.score !== null, "quantum readiness is measured from the CBOM alone");
  assert.ok(co.posture.rootCauses.length >= 1 && co.posture.findings.length >= 1);
  const dep = co.connectorInventory.deployments.find((d) => d.connectorId === "aws");
  assert.equal(dep.state, "degraded", "one ACM certificate is unattached, which the match step reports");
  assert.equal(dep.steps.find((s) => s.key === "match").status, "warn");
  assert.equal(dep.steps.find((s) => s.key === "permissions").status, "ok");
  assert.equal(co.connectorInventory.deployments.find((d) => d.connectorId === "servicenow").steps[0].status, "pending");

  // ServiceNow sample data adds names and data shelf lives to the same endpoints.
  const sn = await call(env, "POST", "/api/onboarding/servicenow/sample", { cookie });
  assert.equal(sn.data.compose.matched, 5, "all five AWS hosts match a sample service");
  const co2 = (await call(env, "GET", "/api/companies/main", { cookie })).data;
  const pay = co2.cbom.cryptoAssets.find((a) => a.kind === "protocol" && a.location.startsWith("pay."));
  assert.deepEqual([pay.system, pay.dataShelfLifeYears], ["Client payments", 25]);
  assert.equal(co2.connectorInventory.deployments.find((d) => d.connectorId === "servicenow").scope, "Sample data (simulated)");

  // Issuing a new token revokes the old one.
  const t2 = await call(env, "POST", "/api/onboarding/aws/token", { cookie });
  const old = await call(env, "POST", "/api/ingest/aws", { headers: { Authorization: `Bearer ${t.data.token}` }, body: { endpoints: [{ host: "x.example" }] } });
  assert.equal(old.status, 401);
  const fresh = await call(env, "POST", "/api/ingest/aws", { headers: { Authorization: `Bearer ${t2.data.token}` }, body: { endpoints: [{ host: "only.example", version: "1.3", internetFacing: true }] } });
  assert.equal(fresh.status, 200);
  assert.equal(fresh.data.endpoints, 1, "a real sync replaces that source's earlier data");
});

test("ingest rejects bad tokens, wrong connectors, bad bodies, and unselected sources", async () => {
  const env = makeEnv();
  const cookie = await signUp(env);
  await call(env, "PUT", "/api/onboarding", { cookie, body: { selected: ["aws", "gcp"] } });
  const aws = (await call(env, "POST", "/api/onboarding/aws/token", { cookie })).data.token;
  const post = (id, token, body) => call(env, "POST", `/api/ingest/${id}`, { headers: token ? { Authorization: `Bearer ${token}` } : {}, body });
  assert.equal((await post("aws", null, { endpoints: [] })).status, 401);
  assert.equal((await post("aws", "trn_" + "0".repeat(48), { endpoints: [] })).status, 401);
  assert.equal((await post("gcp", aws, { endpoints: [{ host: "a.example" }] })).status, 401, "a token only works for its own connector");
  assert.equal((await post("aws", aws, { endpoints: [] })).status, 400);
  assert.equal((await post("aws", aws, { nothing: true })).status, 400);
  assert.equal((await post("aws", aws, { endpoints: [{ host: "a.example", version: "1.3", keyBits: 99999999, system: "x".repeat(500) }] })).status, 200);
  const co = (await call(env, "GET", "/api/companies/main", { cookie })).data;
  assert.ok(co.cbom.cryptoAssets.every((a) => !a.keyBits || a.keyBits <= 16384), "values are range-checked");
  // Deselecting a source revokes its token and drops its data.
  await call(env, "PUT", "/api/onboarding", { cookie, body: { selected: ["gcp"] } });
  assert.equal((await post("aws", aws, { endpoints: [{ host: "a.example" }] })).status, 401);
  assert.equal((await call(env, "GET", "/api/companies/main", { cookie })).data.cbom.cryptoAssets.length, 0);
});

test("guided onboarding is for real company workspaces only", async () => {
  const demo = makeEnv();
  const r = await call(demo, "POST", "/api/login", { body: { email: "info@contoso.com", password: "demo-pass-123" } });
  const dcookie = (r.res.headers.getSetCookie()[0] ?? "").split(";")[0];
  assert.equal((await call(demo, "GET", "/api/onboarding", { cookie: dcookie })).status, 403, "demo accounts are read-only");
  assert.equal((await call(demo, "POST", "/api/onboarding/aws/sample", { cookie: dcookie })).status, 403);
  const penv = makeEnv();
  const pcookie = await signUp(penv, "pe", "partner@fund.example");
  assert.equal((await call(penv, "GET", "/api/onboarding", { cookie: pcookie })).status, 403);
  const noStore = { ASSETS: makeEnv().ASSETS };
  assert.equal((await worker.fetch(new Request(`${ORIGIN}/api/ingest/aws`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer trn_${"0".repeat(48)}` }, body: "{}" }), noStore)).status, 404, "no storage, no ingest");
});
