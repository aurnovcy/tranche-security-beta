// Quantum Safe: where each endpoint stands against a cryptographically relevant quantum computer,
// and the order to migrate them in. Pure functions over the CBOM, so it runs in Node, a browser, or a Worker.
//
// It is a planning view, not a certification. It does not change the risk score.

const DAY_MS = 86_400_000;
const YEAR_MS = 365.25 * DAY_MS;

/** NIST IR 8547 (final, October 2026) deprecates RSA and elliptic-curve cryptography after 2030. */
export const QUANTUM_PLANNING_YEAR = 2030;
/** Used when an endpoint does not say how long its data must stay confidential. */
export const DEFAULT_SHELF_LIFE_YEARS = 5;
/** Rough years to move one endpoint, by where TLS terminates. Edge services ship hybrid key exchange first. */
export const MIGRATION_YEARS = { cdn: 0.5, "load-balancer": 1, server: 1.5, appliance: 2, mainframe: 3, partner: 3 };
export const DEFAULT_MIGRATION_YEARS = 1.5;

const norm = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
// Hybrid and pure ML-KEM groups (FIPS 203). Kyber drafts still protect today's traffic but are pre-standard.
const PQ_GROUPS = new Map([
  ["X25519MLKEM768", "X25519MLKEM768"],
  ["SECP256R1MLKEM768", "SecP256r1MLKEM768"],
  ["SECP384R1MLKEM1024", "SecP384r1MLKEM1024"],
  ["MLKEM768", "ML-KEM-768"],
  ["MLKEM1024", "ML-KEM-1024"],
]);
const DRAFT_GROUPS = new Map([["X25519KYBER768DRAFT00", "X25519Kyber768 (draft)"]]);
const CLASSICAL_LABELS = new Map([
  ["X25519", "X25519"], ["X448", "X448"], ["ECDHEP256", "ECDHE P-256"], ["P256", "ECDHE P-256"], ["SECP256R1", "ECDHE P-256"],
  ["ECDHEP384", "ECDHE P-384"], ["P384", "ECDHE P-384"], ["SECP384R1", "ECDHE P-384"], ["ECDHE", "ECDHE"],
  ["DHE", "Finite-field DHE"], ["FFDHE2048", "Finite-field DHE"], ["RSA", "RSA key transport"],
]);

/** Classifies a key exchange name into a label and a family: "pq", "draft", "classical", or "rsa". */
export function keyExchangeInfo(name, tls) {
  const n = norm(name);
  if (!n) {
    return tls === "1.3"
      ? { label: "ECDHE (not recorded)", family: "classical", recorded: false }
      : { label: "ECDHE or RSA (not recorded)", family: "classical", recorded: false };
  }
  if (PQ_GROUPS.has(n)) return { label: PQ_GROUPS.get(n), family: "pq", recorded: true };
  if (DRAFT_GROUPS.has(n)) return { label: DRAFT_GROUPS.get(n), family: "draft", recorded: true };
  if (n === "RSA") return { label: "RSA key transport", family: "rsa", recorded: true };
  return { label: CLASSICAL_LABELS.get(n) ?? name, family: "classical", recorded: true };
}

const STATUS_ORDER = ["exposed", "blocked", "classical", "protected"];
export const WAVES = [
  { wave: 1, label: "Wave 1", window: "Now to end of 2027", from: 2026.9, to: 2028 },
  { wave: 2, label: "Wave 2", window: "2028", from: 2028, to: 2029 },
  { wave: 3, label: "Wave 3", window: "2029 to 2030", from: 2029, to: 2031 },
];

/**
 * Milestones that set the pace. Dates are as published; each one names its source.
 * `year` is a decimal used to place the marker on a timeline.
 */
export const QUANTUM_MILESTONES = [
  { year: 2024.62, date: "August 2024", label: "NIST publishes ML-KEM, ML-DSA, and SLH-DSA", source: "FIPS 203, 204, 205" },
  { year: 2025.48, date: "June 2025", label: "EU agrees a coordinated post-quantum roadmap", source: "EU PQC roadmap" },
  { year: 2026.82, date: "October 2026", label: "NIST sets the RSA and ECC retirement schedule", source: "NIST IR 8547" },
  { year: 2027.0, date: "End of 2026", label: "EU: national plans and cryptographic inventories in place", source: "EU PQC roadmap" },
  { year: 2031.0, date: "End of 2030", label: "EU: high-risk systems, finance included, migrated", source: "EU PQC roadmap" },
  { year: 2031.0, date: "After 2030", label: "NIST deprecates RSA, ECDSA, EdDSA, and ECDH", source: "NIST IR 8547" },
  { year: 2033.0, date: "2033", label: "NSA requires post-quantum only for web and cloud services", source: "CNSA 2.0" },
  { year: 2036.0, date: "After 2035", label: "NIST disallows quantum-vulnerable public-key algorithms", source: "NIST IR 8547, NSM-10" },
];

/** The migration program as phases on a calendar. Endpoint counts are filled in per company. */
const PHASES = [
  { id: "inventory", label: "Inventory and crypto-agility", from: 2026, to: 2027.5, text: "Keep the CBOM current, name an owner for each endpoint, and ask each vendor for its post-quantum date." },
  { id: "wave1", label: "Hybrid key exchange on exposed endpoints", from: 2026.9, to: 2028, text: "Turn on X25519MLKEM768 where TLS 1.3 is already running and the data outlives the planning year." },
  { id: "wave2", label: "TLS 1.3 upgrades, then hybrid key exchange", from: 2028, to: 2029, text: "Endpoints on TLS 1.2 or older cannot negotiate ML-KEM until the TLS stack is upgraded." },
  { id: "wave3", label: "Remaining classical key exchange", from: 2029, to: 2031, text: "Internal and short-lived data. Finish before NIST deprecates classical key exchange after 2030." },
  { id: "signatures", label: "Post-quantum certificates and retirement", from: 2030, to: 2036, text: "Move certificate signatures to ML-DSA (FIPS 204) as CAs and clients support it, then retire RSA and ECDSA." },
];

const yearOf = (d) => d.getUTCFullYear() + (d.getTime() - Date.UTC(d.getUTCFullYear(), 0, 1)) / YEAR_MS;
const round1 = (x) => Math.round(x * 10) / 10;

function groupEndpoints(cbom) {
  const byLoc = new Map();
  for (const a of cbom.cryptoAssets ?? []) {
    if (!byLoc.has(a.location)) byLoc.set(a.location, { location: a.location, exposure: a.exposure, tls: null, key: null, keyExchange: null, context: {} });
    const e = byLoc.get(a.location);
    if (a.kind === "protocol") {
      e.tls = a.version ?? null;
      e.context = { system: a.system, dataShelfLifeYears: a.dataShelfLifeYears, terminator: a.terminator };
    }
    if (a.kind === "certificate") e.key = { algorithm: a.algorithm, bits: a.keyBits };
    if (a.kind === "key-exchange") e.keyExchange = a.algorithm;
  }
  return [...byLoc.values()];
}

function assessEndpoint(e, nowYear, planningYear) {
  const kx = keyExchangeInfo(e.keyExchange, e.tls);
  const shelfGiven = Number.isFinite(e.context.dataShelfLifeYears);
  const shelfLifeYears = shelfGiven ? e.context.dataShelfLifeYears : DEFAULT_SHELF_LIFE_YEARS;
  const terminator = MIGRATION_YEARS[e.context.terminator] !== undefined ? e.context.terminator : null;
  const migrationYears = terminator ? MIGRATION_YEARS[terminator] : DEFAULT_MIGRATION_YEARS;
  const tls13 = e.tls === "1.3";
  const protectedNow = kx.family === "pq" || kx.family === "draft";
  // Mosca's inequality: data is at risk if shelf life + migration time runs past the planning year.
  const moscaMargin = round1(planningYear - nowYear - shelfLifeYears - migrationYears);
  const hndl = !protectedNow && moscaMargin < 0;

  let status;
  if (protectedNow) status = "protected";
  else if (!tls13) status = "blocked";
  else if (hndl) status = "exposed";
  else status = "classical";

  let wave = 0;
  if (status === "exposed") wave = 1;
  else if (status === "blocked" && (hndl || e.exposure === "internet")) wave = 2;
  else if (status !== "protected") wave = 3;

  const where = terminator === "cdn" ? "at the CDN" : terminator === "load-balancer" ? "on the load balancer" : terminator === "partner" ? "with the counterparty" : "on the server";
  const steps = [];
  if (kx.family === "draft") steps.push("Replace the draft Kyber group with X25519MLKEM768, the standardized hybrid");
  if (kx.family === "rsa") steps.push("Stop RSA key transport now: it has no forward secrecy, so recorded traffic falls to the server key alone");
  if (!protectedNow && !tls13) steps.push(`Upgrade to TLS 1.3 ${where}. Hybrid ML-KEM key exchange needs it`);
  if (!protectedNow) steps.push(`Enable hybrid key exchange (X25519MLKEM768) ${where}, keeping X25519 as the fallback`);
  if (!kx.recorded) steps.push("Record the negotiated key exchange group with the scan helper");
  if (e.key && ["RSA", "ECDSA", "EDDSA", "ED25519"].includes(norm(e.key.algorithm))) {
    steps.push(`Plan the move from ${e.key.algorithm} certificates to ML-DSA (FIPS 204). NIST deprecates ${e.key.algorithm} after 2030`);
  }
  if (!shelfGiven) steps.push(`Confirm how long this data must stay confidential. ${DEFAULT_SHELF_LIFE_YEARS} years is assumed`);

  return {
    location: e.location,
    system: e.context.system ?? null,
    exposure: e.exposure,
    tls: e.tls,
    keyExchange: kx.label,
    keyExchangeFamily: kx.family,
    keyExchangeRecorded: kx.recorded,
    signature: e.key ? `${e.key.algorithm}${e.key.bits ? ` ${e.key.bits}` : ""}` : null,
    shelfLifeYears,
    shelfLifeAssumed: !shelfGiven,
    terminator,
    migrationYears,
    confidentialUntil: Math.floor(nowYear + shelfLifeYears),
    moscaMargin,
    harvestNowDecryptLater: hndl,
    status,
    wave,
    steps,
  };
}

/** Fleet view of post-quantum readiness for one company. */
export function quantumReadiness(cbom, now = new Date(), planningYear = QUANTUM_PLANNING_YEAR) {
  const nowYear = yearOf(now);
  const endpoints = groupEndpoints(cbom)
    .map((e) => assessEndpoint(e, nowYear, planningYear))
    .sort((a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) || a.moscaMargin - b.moscaMargin || a.location.localeCompare(b.location));
  const total = endpoints.length;
  const count = (s) => endpoints.filter((e) => e.status === s).length;

  const tally = (key, safe) => {
    const m = new Map();
    for (const e of endpoints) {
      const k = e[key] ?? "Not recorded";
      const row = m.get(k) ?? { label: k, count: 0, safe: safe(e) };
      row.count++;
      m.set(k, row);
    }
    return [...m.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  };

  const waves = WAVES.map((w) => {
    const list = endpoints.filter((e) => e.wave === w.wave);
    return { ...w, count: list.length, endpoints: list.map((e) => e.location) };
  });
  const phases = PHASES.map((p) => {
    let n = total;
    if (p.id === "wave1") n = waves[0].count;
    if (p.id === "wave2") n = waves[1].count;
    if (p.id === "wave3") n = waves[2].count;
    if (p.id === "signatures") n = endpoints.filter((e) => e.signature).length;
    return { ...p, endpointCount: n };
  });

  return {
    asOf: now.toISOString(),
    asOfYear: round1(nowYear),
    planningYear,
    endpointCount: total,
    protected: count("protected"),
    exposed: count("exposed"),
    blocked: count("blocked"),
    classical: count("classical"),
    harvestNowDecryptLater: endpoints.filter((e) => e.harvestNowDecryptLater).length,
    assumedShelfLife: endpoints.filter((e) => e.shelfLifeAssumed).length,
    safePct: total ? Math.round((100 * count("protected")) / total) : 0,
    keyExchangeMix: tally("keyExchange", (e) => e.keyExchangeFamily === "pq" || e.keyExchangeFamily === "draft"),
    signatureMix: tally("signature", (e) => /ML-DSA|SLH-DSA/.test(e.signature ?? "")),
    waves,
    phases,
    milestones: QUANTUM_MILESTONES,
    endpoints,
  };
}
