// Third-party risk (TPRM) alerts: links each vendor to the companies that depend on it,
// then raises an alert when a linked company is rated high or critical, or when a component
// the vendor supplies has a critical vulnerability at a linked company.

const SEVERITY_RANK = { high: 0, medium: 1, low: 2 };

/**
 * @param {{vendors: Array<{name: string, tier: string, companies: string[], components?: string[]}>}} network
 * @param {Array} assessments  CompanyAssessment objects from risk-engine/out
 */
export function buildAlerts(network, assessments) {
  const byId = new Map(assessments.map((a) => [a.companyId, a]));
  const alerts = [];

  for (const v of network.vendors) {
    const linked = v.companies.map((id) => byId.get(id)).filter(Boolean);
    const rated = linked.filter((a) => a.scores.band === "high" || a.scores.band === "critical");

    if (rated.length) {
      alerts.push({
        severity: v.tier === "critical" ? "high" : "medium",
        vendor: v.name,
        type: "portco-rated-high",
        message: `${rated.length} of ${linked.length} companies that depend on ${v.name} are rated high or critical: ${rated.map((a) => a.name).join(", ")}.`,
        companies: rated.map((a) => a.companyId),
      });
    }

    for (const purl of v.components ?? []) {
      const hit = linked.filter((a) => a.vulnerablePurls.includes(purl));
      if (hit.length) {
        alerts.push({
          severity: "high",
          vendor: v.name,
          type: "vendor-component-critical-vulnerability",
          message: `${purl}, supplied by ${v.name}, has a critical vulnerability at ${hit.map((a) => a.name).join(", ")}.`,
          companies: hit.map((a) => a.companyId),
        });
      }
    }
  }

  return alerts.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}
