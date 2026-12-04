// Run from the repo root:  node --test risk-engine/test/readiness.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, assess, cryptoReadiness, dependencySummary, loadCompany, vendorResilience } from "../src/assess.mjs";
import { parsePurl, spdxToComponents, fetchSbom } from "../../customer-agents/connectors/github.mjs";
import { buildAlerts } from "../../customer-agents/tprm.mjs";
import { CONNECTORS } from "../../customer-agents/connectors/registry.mjs";

const NOW = new Date("2026-11-29T00:00:00Z");
const fixture = (name) => join(ROOT, "risk-engine", "fixtures", name);

test("crypto readiness marks broken TLS and expired certificates as remediate", () => {
  const { cbom } = loadCompany(fixture("acme-health"));
  const r = cryptoReadiness(cbom, NOW);
  const byLoc = Object.fromEntries(r.endpoints.map((e) => [e.location, e]));
  assert.equal(byLoc["api.acme-health.example"].readiness, "remediate");
  assert.equal(byLoc["internal.acme-health.example"].readiness, "remediate"); // expired certificate
  assert.equal(byLoc["portal.acme-health.example"].readiness, "partial");     // TLS 1.2 only
  assert.equal(byLoc["telehealth.acme-health.example"].readiness, "ready");   // TLS 1.3, P-256, GCM
  assert.equal(r.endpointCount, 7);
  assert.equal(r.remediate, 2);
  assert.equal(r.readyPct, Math.round((100 * r.ready) / r.endpointCount));
});

test("crypto readiness suggests post-quantum planning only for internet-facing key exchange", () => {
  const cbom = {
    cryptoAssets: [
      { kind: "protocol", algorithm: "TLS", version: "1.3", location: "edge", exposure: "internet" },
      { kind: "certificate", algorithm: "ECDSA", keyBits: 256, expiresAt: "2030-01-01T00:00:00Z", location: "edge", exposure: "internet" },
      { kind: "protocol", algorithm: "TLS", version: "1.3", location: "back", exposure: "internal" },
      { kind: "certificate", algorithm: "ECDSA", keyBits: 256, expiresAt: "2030-01-01T00:00:00Z", location: "back", exposure: "internal" },
    ],
  };
  const r = cryptoReadiness(cbom, NOW);
  const edge = r.endpoints.find((e) => e.location === "edge");
  const back = r.endpoints.find((e) => e.location === "back");
  assert.equal(edge.readiness, "ready");
  assert.ok(edge.steps.some((s) => s.includes("ML-KEM")));
  assert.equal(back.steps.length, 0);
  assert.equal(r.readyPct, 100);
});

test("vendor resilience puts end-of-life suppliers in the act tier with a successor option", () => {
  const { sbom, vulns } = loadCompany(fixture("acme-health"));
  const vendors = vendorResilience(sbom, vulns);
  const request = vendors.find((v) => v.vendor === "Community maintainers");
  assert.equal(request.tier, "act");
  assert.ok(request.options.some((o) => o.kind === "end-of-life"));
  // Tier order: act first, then watch, then stable
  const tiers = vendors.map((v) => v.tier);
  assert.equal(tiers[0], "act");
});

test("dependency readiness counts end-of-life packages as not ready", () => {
  const { sbom, vulns } = loadCompany(fixture("acme-health"));
  const d = dependencySummary(sbom, vulns);
  assert.equal(d.eol, 1);
  assert.equal(d.clean + d.fixable + d.noFixPath + d.eol, d.total);
  assert.equal(d.readyPct, Math.round((100 * d.clean) / d.total));
});

test("assessment includes the new readiness views", () => {
  const a = assess({ ...loadCompany(fixture("acme-health")), now: NOW });
  assert.ok(a.dependencies && a.vendors && a.crypto && a.quantum && a.controls);
  assert.equal(a.crypto.endpointCount, 7);
  assert.equal(a.quantum.endpointCount, a.crypto.endpointCount, "both views read the same CBOM");
});

test("parsePurl handles scoped npm packages", () => {
  assert.deepEqual(parsePurl("pkg:npm/%40acme/logger@2.1.0"), {
    ecosystem: "npm", name: "@acme/logger", version: "2.1.0", purl: "pkg:npm/%40acme/logger@2.1.0",
  });
  assert.equal(parsePurl("not-a-purl"), null);
});

test("GitHub SPDX response becomes SBOM components, skipping the repository itself", () => {
  const doc = {
    sbom: {
      packages: [
        { name: "repo", externalRefs: [] },
        {
          name: "express", versionInfo: "4.17.1", supplier: "Organization: OpenJS Foundation", licenseConcluded: "MIT",
          externalRefs: [{ referenceType: "purl", referenceLocator: "pkg:npm/express@4.17.1" }],
        },
        {
          name: "@acme/logger", supplier: "NOASSERTION", licenseConcluded: "NOASSERTION",
          externalRefs: [{ referenceType: "purl", referenceLocator: "pkg:npm/%40acme/logger@2.1.0" }],
        },
      ],
    },
  };
  const { components } = spdxToComponents(doc, { internetFacing: ["express"] });
  assert.equal(components.length, 2);
  assert.deepEqual(components[0], {
    name: "express", version: "4.17.1", purl: "pkg:npm/express@4.17.1",
    supplier: "OpenJS Foundation", exposure: "internet", license: "MIT",
  });
  assert.equal(components[1].name, "@acme/logger");
  assert.equal(components[1].supplier, null);
  assert.equal(components[1].license, null);
});

test("fetchSbom sends the token and surfaces API errors clearly", async () => {
  let seen;
  const ok = async (url, init) => {
    seen = { url, init };
    return { ok: true, json: async () => ({ sbom: { packages: [] } }) };
  };
  const result = await fetchSbom({ owner: "o", repo: "r", token: "t0k", fetchImpl: ok });
  assert.equal(seen.url, "https://api.github.com/repos/o/r/dependency-graph/sbom");
  assert.equal(seen.init.headers.Authorization, "Bearer t0k");
  assert.deepEqual(result.components, []);

  const denied = async () => ({ ok: false, status: 404 });
  await assert.rejects(fetchSbom({ owner: "o", repo: "r", token: "x", fetchImpl: denied }), /404/);
});

test("connector catalog: GitHub is code-ready, the four self-serve sources are code-ready, and no secret values appear", () => {
  const byId = Object.fromEntries(CONNECTORS.map((c) => [c.id, c]));
  assert.equal(byId.github.status, "code-ready");
  for (const id of ["servicenow", "aws", "azure", "gcp"]) assert.equal(byId[id].status, "code-ready");
  assert.ok(CONNECTORS.length >= 53, "the catalog covers code, ITSM, cloud, scanners, identity, certificates, and the security and infrastructure stack");
  for (const id of ["crowdstrike", "palo-alto-panos", "cortex-xpanse", "cloudflare-zero-trust", "zscaler", "illumio", "vmware-vcenter", "vmware-nsx", "azure-arc", "keyfactor"]) {
    assert.ok(byId[id], `${id} is in the catalog`);
  }
  const SECTIONS = new Set(["Third Party Risk", "Quantum Safe", "Compensating Controls", "Quantum Readiness"]);
  for (const c of CONNECTORS) assert.ok(c.feeds.length && c.feeds.every((f) => SECTIONS.has(f)), `${c.id} names the sections it feeds`);
  assert.equal(new Set(CONNECTORS.map((c) => c.id)).size, CONNECTORS.length, "connector ids are unique");
  for (const c of CONNECTORS) assert.ok(c.setup.length >= 3 && c.secrets.length >= 1 && c.provides.length >= 1, c.id);
  const text = JSON.stringify(CONNECTORS);
  assert.ok(!/ghp_|AKIA|-----BEGIN/.test(text), "no credential-looking strings in the catalog");
});

test("TPRM alerts include open vendor incidents and suppliers needing action", () => {
  const network = JSON.parse(readFileSync(join(ROOT, "customer-agents", "fixtures", "tprm-network.json"), "utf8"));
  const status = JSON.parse(readFileSync(join(ROOT, "customer-agents", "fixtures", "vendor-status.json"), "utf8"));
  const assessments = [
    assess({ ...loadCompany(fixture("acme-health")), now: NOW }),
    assess({ ...loadCompany(fixture("northwind-logistics")), now: NOW }),
  ];
  const alerts = buildAlerts(network, assessments, status);
  assert.ok(alerts.some((a) => a.type === "vendor-incident" && a.vendor === "Matt Zabriskie and contributors"));
  assert.ok(alerts.some((a) => a.type === "vendor-needs-action" && a.vendor === "Community maintainers"));
  // Resolved incidents do not alert
  const resolved = { vendors: { "OpenJS Foundation": { incidents: [{ title: "x", impact: "critical", status: "resolved", startedAt: "2026-01-01" }] } } };
  assert.ok(!buildAlerts(network, assessments, resolved).some((a) => a.type === "vendor-incident"));
});

// The guide bans these words in product copy: "Block the following terms at both the prompt and post-processing layers."
const BANNED = [
  "delve", "underscore", "tapestry", "landscape", "testament", "realm", "pivotal", "leverage", "unlock",
  "streamline", "empower", "actionable insights", "holistic", "seamless", "cyber-hygiene", "bad actors",
  "sophisticated threat landscape", "next-generation", "single pane of glass", "zero-trust journey", "mission-critical synergy",
];

test("generated assessments and the company view avoid banned vocabulary", () => {
  const texts = [];
  for (const dir of ["acme-health", "northwind-logistics"]) {
    texts.push(JSON.stringify(assess({ ...loadCompany(fixture(dir)), now: NOW })));
  }
  texts.push(readFileSync(join(ROOT, "company-dashboard", "index.html"), "utf8"));
  texts.push(readFileSync(join(ROOT, "customer-agents", "README.md"), "utf8"));
  for (const t of texts) {
    const lower = t.toLowerCase();
    for (const word of BANNED) {
      assert.ok(!lower.includes(word), `banned word "${word}" found`);
    }
  }
});
