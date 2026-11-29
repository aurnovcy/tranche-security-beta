// Third-party risk (TPRM) alerts. Four kinds:
//   portco-rated-high                 a company that depends on a vendor is rated high or critical
//   vendor-component-critical-vulnerability  a component the vendor supplies has a critical vulnerability
//   vendor-needs-action               a supplier has a dependency with no fix path or that is end-of-life
//   vendor-incident                   the vendor's status feed shows an open incident
//
// Alerts recommend options. They never change production systems.

const SEVERITY_RANK = { high: 0, medium: 1, low: 2 };
const IMPACT_SEVERITY = { critical: "high", major: "high", minor: "medium", none: "low" };

/**
 * @param {{vendors: Array<{name: string, tier: string, companies: string[], components?: string[]}>}} network
 * @param {Array} assessments  CompanyAssessment objects from risk-engine/out
 * @param {{vendors?: Record<string, {incidents: Array}>}} status  optional vendor status feed
 */
export function buildAlerts(network, assessments, status = {}) {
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

    for (const incident of status.vendors?.[v.name]?.incidents ?? []) {
      if (incident.status === "resolved") continue;
      alerts.push({
        severity: IMPACT_SEVERITY[incident.impact] ?? "medium",
        vendor: v.name,
        type: "vendor-incident",
        message: `${v.name} has an open incident: ${incident.title} (${incident.status}, started ${incident.startedAt}). Check each linked company's fallback before the next release.`,
        companies: linked.map((a) => a.companyId),
      });
    }
  }

  // Suppliers that need action, aggregated across companies by supplier name.
  const needsAction = new Map();
  for (const a of assessments) {
    for (const vendor of a.vendors ?? []) {
      if (vendor.tier !== "act") continue;
      if (!needsAction.has(vendor.vendor)) needsAction.set(vendor.vendor, { companies: new Set(), option: vendor.options[0].text });
      needsAction.get(vendor.vendor).companies.add(a.companyId);
    }
  }
  for (const [vendor, info] of needsAction) {
    alerts.push({
      severity: "medium",
      vendor,
      type: "vendor-needs-action",
      message: `${vendor} supplies dependencies that need action at ${info.companies.size} compan${info.companies.size === 1 ? "y" : "ies"}. ${info.option}`,
      companies: [...info.companies],
    });
  }

  return alerts.sort((a, b) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity]);
}
