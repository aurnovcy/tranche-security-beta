// Validates and normalizes customer-supplied inputs. Nothing from a request reaches storage or the
// scoring code without passing through here. Strings are trimmed and length-capped, numbers are
// range-checked, and unknown fields are dropped.

import { cbomFromTlsScan, purlFor, sbomFromPackageLock } from "../../risk-engine/src/core.mjs";

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

export const LIMITS = { components: 10_000, endpoints: 500, vulns: 10_000, listed: 2_000, companies: 50, services: 500, environments: 100, infrastructure: 500 };
const TERMINATORS = new Set(["cdn", "load-balancer", "server", "appliance", "mainframe", "partner"]);
const ISOLATION = new Set(["air-gapped", "logically-isolated", "connected"]);
const CRITICALITY = new Set(["high", "medium", "low"]);
const SEVERITIES = new Set(["critical", "high", "medium", "low"]);

const isObj = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

function str(v, max, label, { required = false } = {}) {
  if (v === undefined || v === null || v === "") {
    if (required) throw new ValidationError(`${label} is required.`);
    return null;
  }
  if (typeof v !== "string") throw new ValidationError(`${label} must be text.`);
  const t = v.trim();
  if (required && !t) throw new ValidationError(`${label} is required.`);
  return t.slice(0, max);
}

function strList(v, label) {
  if (v === undefined || v === null) return [];
  if (!Array.isArray(v)) throw new ValidationError(`${label} must be a list.`);
  if (v.length > LIMITS.listed) throw new ValidationError(`${label} has too many entries.`);
  return v.filter((x) => typeof x === "string").map((x) => x.trim().slice(0, 214)).filter(Boolean);
}

function parseMeta(meta, existing) {
  if (meta === undefined) return existing ?? null;
  if (!isObj(meta)) throw new ValidationError("meta must be an object.");
  const prev = existing ?? {};
  const name = str(meta.name ?? prev.name, 80, "Company name", { required: true });
  const out = {
    name,
    sector: str(meta.sector ?? prev.sector, 60, "Sector") ?? "",
    internetFacing: meta.internetFacing !== undefined ? strList(meta.internetFacing, "Internet-facing packages") : prev.internetFacing ?? [],
    suppliers: prev.suppliers ?? {},
  };
  if (meta.suppliers !== undefined) {
    if (!isObj(meta.suppliers)) throw new ValidationError("suppliers must be an object.");
    const entries = Object.entries(meta.suppliers);
    if (entries.length > LIMITS.listed) throw new ValidationError("suppliers has too many entries.");
    out.suppliers = {};
    for (const [k, v] of entries) {
      if (typeof v === "string" && v.trim()) out.suppliers[k.slice(0, 214)] = v.trim().slice(0, 120);
    }
  }
  return out;
}

function parsePackageLock(lock, meta) {
  if (!isObj(lock) || !isObj(lock.packages)) {
    throw new ValidationError("This lockfile has no packages section. Use an npm lockfile of version 2 or 3 (npm 7 or later), or upload an SBOM.");
  }
  const entries = Object.entries(lock.packages);
  if (entries.length > LIMITS.components + 1) throw new ValidationError(`That lockfile has more than ${LIMITS.components} packages.`);
  const clean = { packages: {} };
  for (const [key, entry] of entries) {
    if (!isObj(entry)) continue;
    clean.packages[key.slice(0, 600)] = {
      version: typeof entry.version === "string" ? entry.version.slice(0, 64) : undefined,
      license: typeof entry.license === "string" ? entry.license.slice(0, 64) : undefined,
      link: entry.link === true ? true : undefined,
    };
  }
  return sbomFromPackageLock(clean, meta);
}

function parseSbom(sbom, meta) {
  if (!isObj(sbom) || !Array.isArray(sbom.components)) throw new ValidationError("An SBOM needs a components list.");
  if (sbom.components.length > LIMITS.components) throw new ValidationError(`That SBOM has more than ${LIMITS.components} components.`);
  const exposed = new Set(meta?.internetFacing ?? []);
  const components = [];
  for (const c of sbom.components) {
    if (!isObj(c) || typeof c.name !== "string" || typeof c.version !== "string") continue;
    const name = c.name.trim().slice(0, 214);
    const version = c.version.trim().slice(0, 64);
    if (!name || !version) continue;
    const given = typeof c.purl === "string" && c.purl.startsWith("pkg:") ? c.purl.slice(0, 300) : null;
    components.push({
      name,
      version,
      purl: given ?? purlFor(name, version),
      supplier: meta?.suppliers?.[name] ?? (typeof c.supplier === "string" && c.supplier.trim() ? c.supplier.trim().slice(0, 120) : null),
      exposure: exposed.has(name) || c.exposure === "internet" ? "internet" : "internal",
      license: typeof c.license === "string" ? c.license.slice(0, 64) : null,
    });
  }
  return { components };
}

/** Cleans a list of TLS scan endpoints. Shared by the manual upload and by connector syncs. */
export function normalizeEndpoints(list, label = "A TLS scan") {
  if (!Array.isArray(list)) throw new ValidationError(`${label} needs an endpoints list.`);
  if (list.length > LIMITS.endpoints) throw new ValidationError(`${label} has more than ${LIMITS.endpoints} endpoints.`);
  const endpoints = [];
  for (const e of list) {
    if (!isObj(e) || typeof e.host !== "string" || !e.host.trim()) continue;
    const notAfter = typeof e.notAfter === "string" && !Number.isNaN(Date.parse(e.notAfter)) ? new Date(e.notAfter).toISOString() : undefined;
    const bits = Number.isFinite(e.keyBits) && e.keyBits > 0 && e.keyBits <= 16384 ? Math.floor(e.keyBits) : undefined;
    endpoints.push({
      host: e.host.trim().slice(0, 253),
      internetFacing: e.internetFacing === true,
      version: typeof e.version === "string" ? e.version.trim().slice(0, 10) : undefined,
      keyAlgorithm: typeof e.keyAlgorithm === "string" ? e.keyAlgorithm.trim().toUpperCase().slice(0, 20) : undefined,
      keyBits: bits,
      notAfter,
      cipherAlgorithms: strList(e.cipherAlgorithms, "cipherAlgorithms").map((c) => c.slice(0, 40)),
      // Optional Quantum Safe context. The scan helper records keyExchange; the rest is added by hand or by a connector.
      keyExchange: typeof e.keyExchange === "string" && e.keyExchange.trim() ? e.keyExchange.trim().slice(0, 40) : undefined,
      system: typeof e.system === "string" && e.system.trim() ? e.system.trim().slice(0, 80) : undefined,
      dataShelfLifeYears: Number.isFinite(e.dataShelfLifeYears) && e.dataShelfLifeYears >= 0 && e.dataShelfLifeYears <= 100 ? e.dataShelfLifeYears : undefined,
      terminator: TERMINATORS.has(e.terminator) ? e.terminator : undefined,
      owner: typeof e.owner === "string" && e.owner.trim() ? e.owner.trim().slice(0, 80) : undefined,
    });
  }
  return endpoints;
}

function parseTlsScan(scan) {
  if (!isObj(scan)) throw new ValidationError("A TLS scan needs an endpoints list.");
  return cbomFromTlsScan({ endpoints: normalizeEndpoints(scan.endpoints) });
}

/**
 * A sync from an onboarding connector. Cloud sources send endpoints; ServiceNow sends service records.
 * Returns only cleaned fields. Nothing else in the body is kept.
 */
export function parseIngest(id, body) {
  if (!isObj(body)) throw new ValidationError("Send a JSON object.");
  const agent = isObj(body.agent) ? { version: txt(body.agent.version, 20) ?? undefined, scope: body.agent.scope === "read-only" ? "read-only" : "unknown" } : { scope: "unknown" };
  if (id === "servicenow") {
    if (!Array.isArray(body.services)) throw new ValidationError("A ServiceNow sync needs a services list.");
    if (body.services.length > LIMITS.services) throw new ValidationError(`A sync has more than ${LIMITS.services} services.`);
    const services = body.services.filter(isObj).map((x) => ({
      name: txt(x.name, 80),
      hosts: (Array.isArray(x.hosts) ? x.hosts : []).filter((h) => typeof h === "string").slice(0, 20).map((h) => h.trim().toLowerCase().slice(0, 253)).filter(Boolean),
      criticality: CRITICALITY.has(x.criticality) ? x.criticality : undefined,
      owner: txt(x.owner, 80) ?? undefined,
      dataClass: txt(x.dataClass, 40) ?? undefined,
      shelfLifeYears: Number.isFinite(x.shelfLifeYears) && x.shelfLifeYears >= 0 && x.shelfLifeYears <= 100 ? x.shelfLifeYears : undefined,
    })).filter((x) => x.name);
    if (!services.length) throw new ValidationError("That sync has no services with a name.");
    return { kind: "itsm", services, agent, count: services.length };
  }
  const endpoints = normalizeEndpoints(body.endpoints, "A sync");
  if (!endpoints.length) throw new ValidationError("That sync has no endpoints with a host name.");
  return { kind: "cloud", endpoints, agent, count: endpoints.length, notes: isObj(body.notes) ? { certificates: count(body.notes.certificates, 100_000), unattached: count(body.notes.unattached, 100_000), observed: count(body.notes.observed, 100_000) } : undefined };
}

function parseVulns(vulns) {
  if (!isObj(vulns)) throw new ValidationError("Vulnerability data must be an object keyed by package URL.");
  const entries = Object.entries(vulns);
  if (entries.length > LIMITS.vulns) throw new ValidationError(`That file lists more than ${LIMITS.vulns} packages.`);
  const out = {};
  for (const [purl, entry] of entries) {
    if (!purl.startsWith("pkg:") || !isObj(entry)) continue;
    const list = Array.isArray(entry.vulns) ? entry.vulns : [];
    out[purl.slice(0, 300)] = {
      eol: entry.eol === true ? true : undefined,
      vulns: list
        .filter((v) => isObj(v) && SEVERITIES.has(v.severity))
        .slice(0, 50)
        .map((v) => ({ id: String(v.id ?? "").slice(0, 40), severity: v.severity, fixedIn: typeof v.fixedIn === "string" ? v.fixedIn.slice(0, 64) : undefined })),
    };
  }
  return out;
}

const count = (v, max) => (Number.isFinite(v) && v >= 0 ? Math.min(Math.floor(v), max) : 0);
const txt = (v, max) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
const isoDay = (v) => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}/.test(v) && !Number.isNaN(Date.parse(v)) ? v.slice(0, 10) : undefined);

/** Network and infrastructure inventory for the Compensating Controls view. */
function parseControls(c) {
  if (!isObj(c)) throw new ValidationError("The network and infrastructure file must be a JSON object.");
  const list = (v, label, max) => {
    if (v === undefined || v === null) return [];
    if (!Array.isArray(v)) throw new ValidationError(`${label} must be a list.`);
    if (v.length > max) throw new ValidationError(`${label} has more than ${max} entries.`);
    return v.filter(isObj);
  };
  const p = isObj(c.perimeter) ? c.perimeter : {};
  const services = list(p.services, "perimeter.services", LIMITS.services)
    .map((s) => ({
      host: txt(s.host, 253),
      port: Number.isInteger(s.port) && s.port > 0 && s.port < 65536 ? s.port : null,
      service: txt(s.service, 40),
      product: txt(s.product, 80) ?? undefined,
      mfa: s.mfa === true ? true : undefined,
      behindWaf: s.behindWaf === true ? true : undefined,
      supported: s.supported === false ? false : undefined,
      environment: txt(s.environment, 80) ?? undefined,
    }))
    .filter((s) => s.host && s.service);
  const waf = isObj(p.wafCoverage) && count(p.wafCoverage.total, 100_000) > 0
    ? { covered: Math.min(count(p.wafCoverage.covered, 100_000), count(p.wafCoverage.total, 100_000)), total: count(p.wafCoverage.total, 100_000) }
    : undefined;
  const environments = list(c.environments, "environments", LIMITS.environments)
    .map((e) => ({
      name: txt(e.name, 80),
      criticality: CRITICALITY.has(e.criticality) ? e.criticality : "medium",
      workloads: count(e.workloads, 1_000_000),
      segmented: count(e.segmented, 1_000_000),
      flat: e.flat === true ? true : undefined,
      isolation: ISOLATION.has(e.isolation) ? e.isolation : undefined,
      isolationRequired: e.isolationRequired === true ? true : undefined,
    }))
    .filter((e) => e.name);
  const infrastructure = list(c.infrastructure, "infrastructure", LIMITS.infrastructure)
    .map((a) => ({
      product: txt(a.product, 60),
      version: txt(String(a.version ?? ""), 30),
      count: Math.max(1, count(a.count, 1_000_000)),
      environment: txt(a.environment, 80) ?? undefined,
      internetFacing: a.internetFacing === true ? true : undefined,
      esuEnrolled: a.esuEnrolled === true ? true : undefined,
      endOfSupport: isoDay(a.endOfSupport),
    }))
    .filter((a) => a.product && a.version);
  const names = new Set(environments.map((e) => e.name));
  const connections = list(c.connections, "connections", 500)
    .map((x) => ({ from: txt(x.from, 80), to: txt(x.to, 80), state: x.state === "filtered" ? "filtered" : "open" }))
    .filter((x) => x.from && x.to && names.has(x.from) && names.has(x.to));
  const hours = (v) => (Number.isFinite(v) && v > 0 && v <= 24 * 365 ? v : undefined);
  const strings = (v, n) => (Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 100).map((x) => x.slice(0, n)) : []);
  const svcList = list(c.services, "services", 100)
    .map((x) => ({ name: txt(x.name, 80), toleranceHours: hours(x.toleranceHours), environments: strings(x.environments, 80), hosts: strings(x.hosts, 253), platforms: strings(x.platforms, 80) }))
    .filter((x) => x.name);
  const recoveryTests = list(c.recoveryTests, "recoveryTests", 200)
    .map((x) => ({ environment: txt(x.environment, 80) ?? undefined, service: txt(x.service, 80) ?? undefined, testedAt: isoDay(x.testedAt), restoreHours: hours(x.restoreHours), toleranceHours: hours(x.toleranceHours) }))
    .filter((x) => (x.environment || x.service) && x.testedAt && x.restoreHours);
  const targets = isObj(c.targets) && Number.isFinite(c.targets.score) && c.targets.score >= 1 && c.targets.score <= 100 ? { score: Math.round(c.targets.score) } : undefined;
  if (!services.length && !environments.length && !infrastructure.length) {
    throw new ValidationError("The network and infrastructure file has no perimeter services, environments, or infrastructure.");
  }
  return { perimeter: { services, wafCoverage: waf }, environments, infrastructure, connections, services: svcList, recoveryTests, targets };
}

/** Re-applies the supplier and internet-facing lists to components that already exist. */
function reapplyMeta(sbom, meta, recomputeExposure) {
  const exposed = new Set(meta.internetFacing);
  return {
    components: sbom.components.map((c) => ({
      ...c,
      supplier: meta.suppliers[c.name] ?? c.supplier,
      exposure: recomputeExposure ? (exposed.has(c.name) ? "internet" : "internal") : c.exposure,
    })),
  };
}

const empty = () => ({ sbom: { components: [] }, cbom: { cryptoAssets: [] }, vulns: {}, controls: null });

/**
 * Applies an update body to an existing record (or a blank one) and returns the new record.
 * Body fields, all optional: meta, packageLock, sbom, tlsScan, vulns, controls.
 */
export function applyUpdate(body, existing = null) {
  if (!isObj(body)) throw new ValidationError("Send a JSON object.");
  const known = ["meta", "packageLock", "sbom", "tlsScan", "vulns", "controls"];
  if (!known.some((k) => body[k] !== undefined)) throw new ValidationError("Nothing to update. Send meta, a lockfile or SBOM, a TLS scan, vulnerability data, or a network and infrastructure inventory.");
  if (body.packageLock !== undefined && body.sbom !== undefined) throw new ValidationError("Send a lockfile or an SBOM, not both.");

  const base = existing ?? empty();
  const meta = parseMeta(body.meta, existing?.meta);
  if (!meta) throw new ValidationError("Company name is required.");

  let sbom = base.sbom;
  if (body.packageLock !== undefined) sbom = parsePackageLock(body.packageLock, meta);
  else if (body.sbom !== undefined) sbom = parseSbom(body.sbom, meta);
  else if (body.meta !== undefined && sbom.components.length) sbom = reapplyMeta(sbom, meta, body.meta.internetFacing !== undefined);

  return {
    meta,
    sbom,
    cbom: body.tlsScan !== undefined ? parseTlsScan(body.tlsScan) : base.cbom,
    vulns: body.vulns !== undefined ? parseVulns(body.vulns) : base.vulns,
    controls: body.controls !== undefined ? parseControls(body.controls) : base.controls ?? null,
    updatedAt: new Date().toISOString(),
  };
}
