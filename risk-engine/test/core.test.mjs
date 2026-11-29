// Run from the repo root:  node --test risk-engine/test/core.test.mjs
// Cases that real customer data brings and the demo fixtures do not.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sbomFromPackageLock, scoreSoftware, vendorResilience, UNKNOWN_SUPPLIER_CAP } from "../src/core.mjs";
import { portfolioView } from "../src/portfolio.mjs";
import { runAll } from "../src/assess.mjs";

const NOW = new Date("2026-11-29T00:00:00Z");

test("workspace folders, links, and entries without a version are not third-party components", () => {
  const sbom = sbomFromPackageLock({ packages: {
    "": { name: "root", version: "1.0.0" },
    "packages/app": { version: "1.0.0" },
    "node_modules/app": { resolved: "packages/app", link: true },
    "node_modules/noversion": {},
    "node_modules/express": { version: "4.18.2" },
    "node_modules/express/node_modules/qs": { version: "6.11.0" },
    "node_modules/@scope/pkg": { version: "2.0.0" },
  } });
  assert.deepEqual(sbom.components.map((c) => c.name), ["express", "qs", "@scope/pkg"]);
  assert.equal(sbom.components[2].purl, "pkg:npm/%40scope/pkg@2.0.0");
});

test("a large lockfile with no supplier data cannot push the software score to the ceiling on its own", () => {
  const components = Array.from({ length: 1000 }, (_, i) => ({ name: `pkg-${i}`, version: "1.0.0", purl: `pkg:npm/pkg-${i}@1.0.0`, supplier: null, exposure: "internal", license: null }));
  const r = scoreSoftware({ components }, {});
  assert.equal(r.items.length, 1);
  assert.equal(r.items[0].id, "sw-supplier:unknown");
  assert.equal(r.raw, UNKNOWN_SUPPLIER_CAP);
  assert.match(r.items[0].title, /1000 components have no recorded supplier/);
});

test("a single unknown supplier keeps its component-specific action", () => {
  const r = scoreSoftware({ components: [{ name: "x", version: "1.0.0", purl: "pkg:npm/x@1.0.0", supplier: null, exposure: "internal", license: null }] }, {});
  assert.equal(r.items[0].id, "sw-supplier:pkg:npm/x@1.0.0");
});

test("the supplier table lists at most 25 components per supplier but reports the real count", () => {
  const components = Array.from({ length: 60 }, (_, i) => ({ name: `p${i}`, version: "1.0.0", purl: `pkg:npm/p${i}@1.0.0`, supplier: "Big Supplier", exposure: "internal", license: null }));
  const [s] = vendorResilience({ components }, {});
  assert.equal(s.components.length, 25);
  assert.equal(s.componentCount, 60);
});

test("portfolio view of no companies is empty, not an error", () => {
  const v = portfolioView([]);
  assert.equal(v.companyCount, 0);
  assert.equal(v.averageOverall, 0);
  assert.deepEqual(v.suppliers, []);
  assert.equal(v.crypto.readyPct, 0);
});

test("portfolio view finds supplier concentration and shared critical components across the demo fund", () => {
  const assessments = runAll(new URL("../fixtures", import.meta.url).pathname, NOW).map((c) => c.assessment);
  const v = portfolioView(assessments);
  assert.equal(v.companyCount, 4);
  assert.equal(v.suppliers[0].vendor, "OpenJS Foundation");
  assert.equal(v.suppliers[0].share, 0.75);
  assert.ok(!v.suppliers.some((s) => s.vendor === "Unknown supplier"));
  const axios = v.sharedComponents.find((s) => s.component === "axios@0.21.1");
  assert.equal(axios.critical, true);
  assert.equal(v.sharedComponents[0].component, "axios@0.21.1"); // critical shared components sort first
  assert.equal(v.ledger[0].name, "Acme Health");
  assert.equal(v.crypto.endpoints, v.crypto.ready + v.crypto.partial + v.crypto.remediate);
});
