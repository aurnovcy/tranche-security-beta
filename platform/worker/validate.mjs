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

export const LIMITS = { components: 10_000, endpoints: 500, vulns: 10_000, listed: 2_000, companies: 50 };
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

function parseTlsScan(scan) {
  if (!isObj(scan) || !Array.isArray(scan.endpoints)) throw new ValidationError("A TLS scan needs an endpoints list.");
  if (scan.endpoints.length > LIMITS.endpoints) throw new ValidationError(`That TLS scan has more than ${LIMITS.endpoints} endpoints.`);
  const endpoints = [];
  for (const e of scan.endpoints) {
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
    });
  }
  return cbomFromTlsScan({ endpoints });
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

const empty = () => ({ sbom: { components: [] }, cbom: { cryptoAssets: [] }, vulns: {} });

/**
 * Applies an update body to an existing record (or a blank one) and returns the new record.
 * Body fields, all optional: meta, packageLock, sbom, tlsScan, vulns.
 */
export function applyUpdate(body, existing = null) {
  if (!isObj(body)) throw new ValidationError("Send a JSON object.");
  const known = ["meta", "packageLock", "sbom", "tlsScan", "vulns"];
  if (!known.some((k) => body[k] !== undefined)) throw new ValidationError("Nothing to update. Send meta, a lockfile or SBOM, a TLS scan, or vulnerability data.");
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
    updatedAt: new Date().toISOString(),
  };
}
