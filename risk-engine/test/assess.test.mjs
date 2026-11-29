// Run from the repo root:  node --test risk-engine/test/assess.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import {
  ROOT,
  band,
  purlFor,
  saturate,
  sbomFromPackageLock,
  cbomFromTlsScan,
  scoreCrypto,
  assess,
  loadCompany,
} from "../src/assess.mjs";

const NOW = new Date("2026-11-29T00:00:00Z");
const fixture = (name) => join(ROOT, "risk-engine", "fixtures", name);

test("saturate rises with raw points and never exceeds 100", () => {
  assert.equal(saturate(0), 0);
  assert.ok(saturate(10) < saturate(20));
  assert.ok(saturate(1000) < 100);
});

test("band thresholds: <25 low, <50 moderate, <75 high, otherwise critical", () => {
  assert.equal(band(24), "low");
  assert.equal(band(25), "moderate");
  assert.equal(band(49), "moderate");
  assert.equal(band(50), "high");
  assert.equal(band(75), "critical");
});

test("scoped npm packages get an encoded purl", () => {
  assert.equal(purlFor("@acme/logger", "2.1.0"), "pkg:npm/%40acme/logger@2.1.0");
  assert.equal(purlFor("lodash", "4.17.20"), "pkg:npm/lodash@4.17.20");
});

test("SBOM lists every dependency with its exposure and supplier, skipping the root", () => {
  const lock = {
    packages: {
      "": { name: "app", version: "1.0.0" },
      "node_modules/express": { version: "4.17.1", license: "MIT" },
      "node_modules/@acme/logger": { version: "2.1.0" },
    },
  };
  const sbom = sbomFromPackageLock(lock, { internetFacing: ["express"], suppliers: { express: "OpenJS" } });
  assert.equal(sbom.components.length, 2);
  assert.deepEqual(sbom.components[0], {
    name: "express",
    version: "4.17.1",
    purl: "pkg:npm/express@4.17.1",
    supplier: "OpenJS",
    exposure: "internet",
    license: "MIT",
  });
  assert.equal(sbom.components[1].supplier, null);
  assert.equal(sbom.components[1].exposure, "internal");
});

test("CBOM splits each endpoint into protocol, certificate and cipher assets", () => {
  const cbom = cbomFromTlsScan({
    endpoints: [{ host: "h", internetFacing: true, version: "1.2", keyAlgorithm: "RSA", keyBits: 2048,
      notAfter: "2027-01-01T00:00:00Z", cipherAlgorithms: ["AES-256-GCM"] }],
  });
  assert.deepEqual(cbom.cryptoAssets.map((a) => a.kind), ["protocol", "certificate", "cipher"]);
  assert.ok(cbom.cryptoAssets.every((a) => a.location === "h" && a.exposure === "internet"));
});

test("expired and soon-to-expire certificates score differently", () => {
  // ECDSA is quantum-vulnerable, so every cert also carries a 3-point planning item (cr-pqc).
  const cert = (expiresAt) => ({ cryptoAssets: [{ kind: "certificate", algorithm: "ECDSA", keyBits: 256, expiresAt, location: "x", exposure: "internal" }] });
  const expired = scoreCrypto(cert("2026-11-01T00:00:00Z"), NOW);
  assert.ok(expired.items.some((i) => i.id === "cr-expired:x"));
  assert.equal(expired.raw, 40 + 3);

  const expiring = scoreCrypto(cert("2026-12-10T00:00:00Z"), NOW); // 11 days out
  assert.ok(expiring.items.some((i) => i.id === "cr-expiring:x"));
  assert.equal(expiring.raw, 15 + 3);

  const fine = scoreCrypto(cert("2028-01-01T00:00:00Z"), NOW);
  assert.ok(!fine.items.some((i) => i.id.startsWith("cr-expired") || i.id.startsWith("cr-expiring")));
  assert.equal(fine.raw, 3);
});

test("broken ciphers and weak RSA keys are flagged, internet-facing counts double", () => {
  const cbom = {
    cryptoAssets: [
      { kind: "cipher", algorithm: "3DES", location: "api", exposure: "internet" },
      { kind: "certificate", algorithm: "RSA", keyBits: 1024, expiresAt: "2030-01-01T00:00:00Z", location: "api", exposure: "internal" },
    ],
  };
  const r = scoreCrypto(cbom, NOW);
  // 3DES (internet-facing, x2) + weak RSA key (internal, x1) + RSA quantum planning item (x1)
  assert.equal(r.raw, 30 * 2 + 25 * 1 + 3 * 1);
});

test("assess orders actions by priority and combines domains with the fixed weights", () => {
  const a = assess({ ...loadCompany(fixture("acme-health")), now: NOW });
  for (let i = 1; i < a.actions.length; i++) {
    assert.ok(a.actions[i - 1].priority >= a.actions[i].priority, "actions sorted by priority");
  }
  const expected = Math.round(0.55 * a.scores.software + 0.45 * a.scores.crypto);
  assert.equal(a.scores.overall, expected);
  assert.equal(a.scores.band, band(a.scores.overall));
});

test("fixing a vulnerability lowers the overall score by the predicted amount", () => {
  const company = loadCompany(fixture("acme-health"));
  const before = assess({ ...company, now: NOW });
  const top = before.actions.find((x) => x.id.startsWith("sw-vuln:"));
  const purl = top.id.slice("sw-vuln:".length);

  const vulns = structuredClone(company.vulns);
  vulns[purl] = { vulns: [] };
  const after = assess({ ...company, vulns, now: NOW });

  const actual = before.scores.overall - after.scores.overall;
  assert.ok(Math.abs(actual - top.scoreReduction) <= 1, `predicted ${top.scoreReduction}, got ${actual}`);
});

test("unknown suppliers and end-of-life packages show up as actions", () => {
  const a = assess({ ...loadCompany(fixture("acme-health")), now: NOW });
  const ids = a.actions.map((x) => x.id);
  assert.ok(ids.some((id) => id.startsWith("sw-supplier:")));
  assert.ok(ids.some((id) => id.startsWith("sw-eol:")));
});
