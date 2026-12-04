// Connector inventory: which connectors a company has deployed, and how healthy each deployment is.
// This is simulated demo state for the class prototype. Real deployments would write the same shape from the refresh job.
//
// A deployment has a state (healthy, degraded, failing, deploying) and five health steps. Everything in the catalog
// that is not deployed is "available" and shows its setup checklist instead.

import { CONNECTORS } from "./registry.mjs";

export const STEP_LABELS = [
  ["credentials", "Credentials valid"],
  ["permissions", "Permissions read-only and scoped"],
  ["reachable", "Source reachable"],
  ["freshness", "Last sync within target"],
  ["match", "Data matches the inventory"],
];

const HOUR = 3600 * 1000;

// Per-company deployments. records: a number, or "sbom" (components) or "tls" (scanned endpoints).
// issue: the step that is not ok, its level (warn or fail), and what the operator sees.
const DEPLOYMENTS = {
  "co-contoso": [
    { id: "github", state: "healthy", version: "1.4.2", scope: "14 repositories, read-only", owner: "Platform engineering", ago: 2, every: 6, records: "sbom", unit: "components" },
    { id: "snyk", state: "degraded", version: "1.2.0", scope: "14 projects", owner: "Application security", ago: 31, every: 12, records: 143, unit: "findings",
      issue: { step: "freshness", level: "warn", detail: "Last sync was 31 hours ago against a 12-hour target. The upstream API returned rate-limit errors twice overnight." } },
    { id: "crowdstrike", state: "healthy", version: "2.0.1", scope: "612 hosts", owner: "Security operations", ago: 1, every: 4, records: 612, unit: "hosts" },
    { id: "palo-alto-panos", state: "degraded", version: "1.1.3", scope: "2 firewall pairs, read-only API role", owner: "Network engineering", ago: 3, every: 6, records: 5140, unit: "rules",
      issue: { step: "credentials", level: "warn", detail: "The API key expires in 9 days (December 12, 2026). Rotate it before then or the next syncs will fail." } },
    { id: "vmware-vcenter", state: "healthy", version: "1.3.0", scope: "1 vCenter, 16 hosts", owner: "Infrastructure", ago: 5, every: 12, records: 16, unit: "hosts" },
    { id: "illumio", state: "healthy", version: "1.0.4", scope: "3 pairing profiles", owner: "Network engineering", ago: 2, every: 6, records: 260, unit: "workloads" },
    { id: "cloudflare", state: "healthy", version: "1.2.2", scope: "6 zones", owner: "Platform engineering", ago: 4, every: 12, records: "tls", unit: "endpoints" },
    { id: "keyfactor", state: "failing", version: "1.0.1", scope: "Command, production collection", owner: "Security engineering", ago: 78, every: 24, records: 0, unit: "certificates",
      issue: { step: "credentials", level: "fail", detail: "The OAuth client secret was rejected on the last 3 attempts. Certificate data is 78 hours old and no longer matches the TLS scan." } },
    { id: "cbomkit", state: "deploying", version: "0.9.0", scope: "Scanning 14 repositories", owner: "Security engineering", ago: null, every: 24, records: 0, unit: "assets" },
    { id: "dependency-track", state: "healthy", version: "1.1.0", scope: "1 server, 14 projects", owner: "Application security", ago: 3, every: 6, records: "sbom", unit: "components" },
  ],
  "pc-001": [
    { id: "github", state: "healthy", version: "1.4.2", scope: "9 repositories, read-only", owner: "Engineering", ago: 3, every: 6, records: "sbom", unit: "components" },
    { id: "snyk", state: "healthy", version: "1.2.0", scope: "9 projects", owner: "Engineering", ago: 5, every: 12, records: 61, unit: "findings" },
    { id: "keyfactor", state: "degraded", version: "1.0.1", scope: "Command, production collection", owner: "IT", ago: 40, every: 24, records: "tls", unit: "certificates",
      issue: { step: "freshness", level: "warn", detail: "Last sync was 40 hours ago against a 24-hour target." } },
  ],
  "pc-002": [
    { id: "github", state: "healthy", version: "1.4.2", scope: "7 repositories, read-only", owner: "Engineering", ago: 2, every: 6, records: "sbom", unit: "components" },
    { id: "cloudflare", state: "healthy", version: "1.2.2", scope: "3 zones", owner: "IT", ago: 6, every: 12, records: "tls", unit: "endpoints" },
  ],
  "pc-003": [
    { id: "github", state: "healthy", version: "1.4.2", scope: "11 repositories, read-only", owner: "Engineering", ago: 1, every: 6, records: "sbom", unit: "components" },
    { id: "dependency-track", state: "failing", version: "1.1.0", scope: "1 server", owner: "Engineering", ago: 52, every: 6, records: 0, unit: "components",
      issue: { step: "reachable", level: "fail", detail: "The server did not answer on its last 8 attempts. Check the host and the firewall rule for the connector's address." } },
  ],
  "pc-004": [
    { id: "github", state: "healthy", version: "1.4.2", scope: "5 repositories, read-only", owner: "Engineering", ago: 4, every: 6, records: "sbom", unit: "components" },
    { id: "cbomkit", state: "deploying", version: "0.9.0", scope: "Scanning 5 repositories", owner: "Engineering", ago: null, every: 24, records: 0, unit: "assets" },
  ],
};

const OK_DETAIL = {
  credentials: "Token accepted on the last call.",
  permissions: "Read-only scopes only. No write or admin permissions found.",
  reachable: "The source answered the last health call.",
  freshness: "Synced inside the target window.",
  match: "Record counts agree with the company's inventory.",
};

function stepsFor(d) {
  const keys = STEP_LABELS.map(([k]) => k);
  const at = d.issue ? keys.indexOf(d.issue.step) : -1;
  return STEP_LABELS.map(([key, label], i) => {
    if (d.state === "deploying") {
      const status = i < 3 ? "ok" : "pending";
      return { key, label, status, detail: status === "ok" ? OK_DETAIL[key] : "Waits for the first sync to finish." };
    }
    if (d.issue && key === d.issue.step) return { key, label, status: d.issue.level, detail: d.issue.detail };
    if (d.issue?.level === "fail" && i > at) return { key, label, status: "warn", detail: "Cannot be confirmed until the failing step is fixed." };
    return { key, label, status: "ok", detail: OK_DETAIL[key] };
  });
}

/**
 * Deployments for one company at a given time. counts = { sbom, tls } are the sizes of the company's own inputs.
 * Accounts with no recorded deployments (every real account) get an empty list, so the whole catalog shows as available.
 */
export function buildInventory(companyId, counts = {}, asOf = new Date()) {
  const now = new Date(asOf).getTime();
  const deployments = (DEPLOYMENTS[companyId] ?? []).map((d) => {
    const k = CONNECTORS.find((c) => c.id === d.id);
    if (!k) throw new Error(`Unknown connector in inventory: ${d.id}`);
    const records = d.records === "sbom" ? counts.sbom ?? 0 : d.records === "tls" ? counts.tls ?? 0 : d.records;
    return {
      connectorId: d.id, name: k.name, category: k.category, state: d.state, version: d.version, scope: d.scope, owner: d.owner,
      lastSync: d.ago === null ? null : new Date(now - d.ago * HOUR).toISOString(),
      nextSync: d.state === "failing" ? null : new Date(now + (d.ago === null ? 1 : Math.max(1, d.every - (d.ago % d.every))) * HOUR).toISOString(),
      targetHours: d.every, records, unit: d.unit, steps: stepsFor(d),
    };
  });
  return { asOf: new Date(now).toISOString(), deployments, summary: summarize(deployments) };
}

export function summarize(deployments, total = CONNECTORS.length) {
  const n = (s) => deployments.filter((d) => d.state === s).length;
  return { catalog: total, deployed: deployments.length, healthy: n("healthy"), degraded: n("degraded"), failing: n("failing"), deploying: n("deploying"), available: total - deployments.length };
}
