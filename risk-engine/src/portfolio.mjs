// Cross-portfolio view: the risk a PE owner sees only across companies.
// Pure function over CompanyAssessment objects, so it runs in Node, a browser, or a Worker.

import { purlFor } from "./core.mjs";

const UNKNOWN = "Unknown supplier";
const MATERIAL = new Set(["high", "critical"]);

/** "name@1.2.3" or "@scope/name@1.2.3" to its package URL. */
function purlOfListed(listed) {
  const at = listed.lastIndexOf("@");
  return at > 0 ? purlFor(listed.slice(0, at), listed.slice(at + 1)) : null;
}

/**
 * @param {Array} assessments CompanyAssessment objects
 * @returns supplier concentration, shared components, fleet readiness, and a ranked ledger
 */
export function portfolioView(assessments) {
  const n = assessments.length;
  const suppliers = new Map();
  const shared = new Map();
  const critical = new Set();
  const fleet = { endpoints: 0, ready: 0, partial: 0, remediate: 0 };
  const deps = { total: 0, clean: 0 };

  for (const a of assessments) {
    for (const p of a.vulnerablePurls) critical.add(p);
    fleet.endpoints += a.crypto.endpointCount;
    fleet.ready += a.crypto.ready;
    fleet.partial += a.crypto.partial;
    fleet.remediate += a.crypto.remediate;
    deps.total += a.dependencies.total;
    deps.clean += a.dependencies.clean;

    for (const v of a.vendors) {
      if (v.vendor === UNKNOWN) continue;
      if (!suppliers.has(v.vendor)) {
        suppliers.set(v.vendor, { vendor: v.vendor, companies: [], componentCount: 0, needsAction: 0 });
      }
      const row = suppliers.get(v.vendor);
      row.companies.push({ id: a.companyId, name: a.name, tier: v.tier, components: v.components });
      row.componentCount += v.componentCount ?? v.components.length;
      if (v.tier === "act") row.needsAction++;

      for (const listed of v.components) {
        if (!shared.has(listed)) shared.set(listed, { component: listed, vendor: v.vendor, companies: new Set() });
        shared.get(listed).companies.add(a.name);
      }
    }
  }

  const supplierRows = [...suppliers.values()]
    .map((s) => ({ ...s, share: n ? s.companies.length / n : 0 }))
    .sort((x, y) => y.share - x.share || y.needsAction - x.needsAction || x.vendor.localeCompare(y.vendor));

  const sharedComponents = [...shared.values()]
    .filter((s) => s.companies.size > 1)
    .map((s) => ({
      component: s.component,
      vendor: s.vendor,
      companies: [...s.companies].sort(),
      critical: critical.has(purlOfListed(s.component)),
    }))
    .sort((x, y) => Number(y.critical) - Number(x.critical) || y.companies.length - x.companies.length || x.component.localeCompare(y.component));

  const ledger = [...assessments]
    .map((a) => ({
      id: a.companyId,
      name: a.name,
      sector: a.sector,
      overall: a.scores.overall,
      band: a.scores.band,
      dependenciesReadyPct: a.dependencies.readyPct,
      cryptoReadyPct: a.crypto.readyPct,
      openFixes: a.actions.length,
      topFix: a.actions[0]?.action ?? null,
    }))
    .sort((x, y) => y.overall - x.overall || x.name.localeCompare(y.name));

  return {
    companyCount: n,
    averageOverall: n ? Math.round(assessments.reduce((s, a) => s + a.scores.overall, 0) / n) : 0,
    materialCount: assessments.filter((a) => MATERIAL.has(a.scores.band)).length,
    suppliers: supplierRows,
    sharedComponents,
    crypto: { ...fleet, readyPct: fleet.endpoints ? Math.round((100 * fleet.ready) / fleet.endpoints) : 0 },
    dependencies: { ...deps, readyPct: deps.total ? Math.round((100 * deps.clean) / deps.total) : 0 },
    ledger,
  };
}
