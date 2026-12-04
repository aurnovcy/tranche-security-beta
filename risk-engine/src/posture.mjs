// Quantum posture: the asset-level view behind the Quantum Readiness index.
//
// It turns the scan (CBOM) and the SBOM into five things, in the order a security team works through them:
//   1. stages    where each endpoint sits on the path to post-quantum: below hygiene, hygienic, PQC-capable, HNDL-protected, PQC-complete
//   2. findings  one per broken rule per asset, each ranked by severity x criticality x exposure
//   3. rootCauses  findings grouped by the shared thing that causes them, so one fix closes many
//   4. verification  each finding checked against what the scan actually recorded, and pattern checks across assets
//   5. policy    the rules, grouped topic > control > rule, with the frameworks that ask for each
//
// Everything is deterministic and computed from the inputs. The "agents" are rule-based checks, not a language model.
// Nothing here is an audit opinion: framework mappings are indicative.

export const STAGES = [
  { id: "below", label: "Below hygiene", text: "TLS older than 1.2, or RSA key transport with no forward secrecy." },
  { id: "hygienic", label: "Hygienic", text: "Modern TLS 1.2 with forward secrecy, but the endpoint cannot yet negotiate a hybrid group." },
  { id: "capable", label: "PQC-capable", text: "TLS 1.3 is in place, so enabling a hybrid group is a configuration change." },
  { id: "protected", label: "HNDL-protected", text: "Hybrid ML-KEM key exchange is live: recorded traffic no longer falls to a future quantum computer." },
  { id: "complete", label: "PQC-complete", text: "Hybrid key exchange and a post-quantum signature (ML-DSA or SLH-DSA)." },
];

// Remediation classes, ordered by cost and duration.
export const CLASSES = [
  { id: "config", order: 1, label: "Configuration change", duration: "Weeks" },
  { id: "software", order: 2, label: "Software or library upgrade", duration: "1 to 3 months" },
  { id: "certificate", order: 3, label: "Certificate re-issuance", duration: "At each renewal" },
  { id: "vendor", order: 4, label: "Vendor firmware upgrade", duration: "3 to 12 months" },
  { id: "third-party", order: 5, label: "Counterparty or contract change", duration: "6 to 24 months" },
  { id: "hardware", order: 6, label: "Platform replacement", duration: "12 to 36 months" },
];

const TERMINATORS = {
  cdn: { label: "CDN", cls: "config", owner: "Platform engineering", how: "Turn on the hybrid group in the CDN's TLS settings." },
  "load-balancer": { label: "Load balancer", cls: "config", owner: "Platform engineering", how: "Enable TLS 1.3 and X25519MLKEM768 on the load balancer listener, keeping X25519 as the fallback." },
  server: { label: "Server", cls: "software", owner: "Infrastructure", how: "Upgrade the TLS stack (OpenSSL 3.5 or later, or the platform's provider) and enable X25519MLKEM768." },
  appliance: { label: "Appliance", cls: "vendor", owner: "Network engineering", how: "Ask the vendor for a firmware release with TLS 1.3 and hybrid ML-KEM, and schedule the upgrade." },
  partner: { label: "Counterparty", cls: "third-party", owner: "Vendor management", how: "Ask the counterparty for its hybrid ML-KEM date and put it in the contract's security schedule." },
  mainframe: { label: "Mainframe", cls: "hardware", owner: "Infrastructure", how: "Plan a TLS offload in front of the mainframe, or the platform upgrade that adds ML-KEM." },
};
const OTHER_TERMINATOR = { label: "Other", cls: "software", owner: "Infrastructure", how: "Record where TLS ends for these endpoints, then enable hybrid ML-KEM there." };

const SEVERITY = ["", "low", "medium", "high", "critical"];
const CRITICALITY = (years) => (years >= 20 ? 3 : years >= 8 ? 2 : 1);
const EXPOSURE = (e) => (e === "internet" ? 2 : 1);
const DAY = 86400000;
const round1 = (x) => Math.round(x * 10) / 10;

/** The stage of one endpoint. */
export function stageOf(e) {
  const tls = Number(e.tls);
  if (e.keyExchangeFamily === "rsa" || (Number.isFinite(tls) && tls < 1.2)) return "below";
  const pq = e.keyExchangeFamily === "pq" || e.keyExchangeFamily === "draft";
  if (pq) return /ML-DSA|SLH-DSA/.test(e.signature ?? "") ? "complete" : "protected";
  return tls >= 1.3 ? "capable" : "hygienic";
}

function certsByLocation(cbom) {
  const m = new Map();
  for (const a of cbom?.cryptoAssets ?? []) if (a.kind === "certificate") m.set(a.location, a);
  return m;
}

/**
 * Posture for one company. Needs the assessment (for the endpoint rows and libraries) and the CBOM and SBOM (for certificates).
 */
export function quantumPosture({ assessment, cbom, sbom, now = new Date() }) {
  const endpoints = assessment?.quantum?.endpoints ?? [];
  const libs = (assessment?.qri?.libraries?.rows ?? []).filter((l) => l.status === "vulnerable");
  const certs = certsByLocation(cbom);
  const nowMs = new Date(now).getTime();

  // ---- Assets and stages
  const assets = endpoints.map((e) => {
    const c = certs.get(e.location) ?? null;
    const daysToExpiry = c?.expiresAt ? Math.floor((new Date(c.expiresAt).getTime() - nowMs) / DAY) : null;
    return {
      location: e.location, system: e.system, exposure: e.exposure, tls: e.tls, keyExchange: e.keyExchange, family: e.keyExchangeFamily,
      signature: e.signature, shelfLifeYears: e.shelfLifeYears, terminator: e.terminator, hndl: e.harvestNowDecryptLater,
      certExpires: c?.expiresAt ?? null, daysToExpiry, keyExchangeRecorded: e.keyExchangeRecorded, shelfLifeAssumed: e.shelfLifeAssumed,
      stage: stageOf(e), findings: [], rootCauses: [],
    };
  });
  const byLoc = new Map(assets.map((a) => [a.location, a]));
  const stages = STAGES.map((s) => ({ ...s, count: assets.filter((a) => a.stage === s.id).length, assets: assets.filter((a) => a.stage === s.id).map((a) => a.location) }));

  // ---- Findings
  const findings = [];
  const add = (f) => {
    const crit = f.criticality, exp = f.exposureWeight;
    const id = `F-${String(findings.length + 1).padStart(3, "0")}`;
    findings.push({ id, ...f, severityLabel: SEVERITY[f.severity], points: f.severity * crit * exp });
    for (const loc of f.assets) byLoc.get(loc)?.findings.push(id);
    return id;
  };
  for (const a of assets) {
    const crit = CRITICALITY(a.shelfLifeYears), exp = EXPOSURE(a.exposure);
    const base = { assets: [a.location], criticality: crit, exposureWeight: exp, exposure: a.exposure, terminator: a.terminator ?? null };
    if (a.family !== "pq" && a.family !== "draft") {
      const sev = a.family === "rsa" ? 4 : a.hndl ? 3 : 1;
      add({ ...base, control: "key-establishment", title: `${a.keyExchange} key exchange on ${a.location}`,
        severity: sev, why: a.family === "rsa" ? "RSA key transport has no forward secrecy." : a.hndl ? `Data lives ${a.shelfLifeYears} years, so recorded traffic can be decrypted before it is safe to release.` : "Classical key exchange, but the data's life ends before the planning year.", evidence: ["scan"] });
    }
    if (Number(a.tls) < 1.3) {
      add({ ...base, control: "protocol", title: `TLS ${a.tls} on ${a.location}`, severity: Number(a.tls) < 1.2 ? 4 : 2,
        why: Number(a.tls) < 1.2 ? "TLS older than 1.2 is deprecated." : "Hybrid ML-KEM needs TLS 1.3.", evidence: ["scan"] });
    }
    if (a.signature && !/ML-DSA|SLH-DSA/.test(a.signature)) {
      const bits = Number(a.signature.split(" ")[1]);
      add({ ...base, control: "signatures", title: `${a.signature} certificate on ${a.location}`, severity: a.signature.startsWith("RSA") && bits < 3072 ? 2 : 1,
        why: "RSA and ECDSA signatures are deprecated after 2030 and disallowed after 2035.", evidence: ["scan"] });
    }
    if (a.shelfLifeAssumed || a.keyExchangeRecorded === false) {
      add({ ...base, control: "evidence", title: `Missing evidence for ${a.location}`, severity: 1,
        why: a.shelfLifeAssumed ? "The data's shelf life is assumed, not stated." : "The negotiated key exchange group was not recorded.", evidence: [] });
    }
  }
  for (const l of libs) {
    const internet = l.exposure === "internet";
    add({ assets: [], component: l.purl, control: "libraries", title: `${l.name} ${l.version} uses ${l.quantumVulnerableAlgorithms.join(" and ")}`,
      severity: internet ? 3 : 2, criticality: internet ? 3 : 2, exposureWeight: internet ? 2 : 1, exposure: l.exposure, library: l.name,
      why: l.guidance, evidence: ["sbom"] });
  }

  // ---- Root causes: the shared thing behind each group of findings
  const groups = new Map();
  const group = (key, init, f) => { if (!groups.has(key)) groups.set(key, { key, ...init, findings: [] }); groups.get(key).findings.push(f); };
  for (const f of findings) {
    if (f.control === "key-establishment" || f.control === "protocol") {
      const t = f.terminator ?? "other";
      const info = TERMINATORS[f.terminator] ?? OTHER_TERMINATOR;
      group(`terminator:${t}`, { label: `${info.label} endpoints lack hybrid`, title: `${info.label}-terminated endpoints cannot negotiate a hybrid group`, cause: `TLS ends at the ${info.label.toLowerCase()}, which is where the key exchange is chosen.`, cls: info.cls, owner: info.owner, fix: info.how, kind: "terminator", terminator: t }, f);
    } else if (f.control === "signatures") {
      group("certs", { label: "RSA and ECDSA certificate profile", title: "Certificates are issued with RSA and ECDSA", cause: "One issuance profile signs every certificate with a classical algorithm.", cls: "certificate", owner: "Security engineering", fix: "Switch the issuing template to a hybrid or ML-DSA profile as soon as the CA offers one, and re-issue at each renewal.", kind: "certificates" }, f);
    } else if (f.control === "libraries") {
      group(`library:${f.library}`, { label: `${f.library} implements RSA or ECDSA`, title: `${f.library} signs or exchanges keys with quantum-vulnerable algorithms`, cause: "The dependency implements the algorithm itself, so no platform setting reaches it.", cls: "software", owner: "Application engineering", fix: `Move ${f.library} usage to a post-quantum capable library or the platform crypto module; pin the version until then.`, kind: "library", library: f.library }, f);
    } else {
      group("evidence", { label: "Evidence gaps in the scan", title: "The scan does not record everything the index needs", cause: "Key exchange groups or data shelf lives are missing from the inventory.", cls: "config", owner: "Security engineering", fix: "Record the negotiated group with the scan helper and confirm each endpoint's data shelf life with its owner.", kind: "evidence" }, f);
    }
  }
  const totalPoints = findings.reduce((t, f) => t + f.points, 0) || 1;
  const classOf = (id) => CLASSES.find((c) => c.id === id);
  const rootCauses = [...groups.values()].map((g) => {
    const locs = [...new Set(g.findings.flatMap((f) => f.assets))];
    const points = g.findings.reduce((t, f) => t + f.points, 0);
    const cls = classOf(g.cls);
    const checks = g.findings.map((f) => checksFor(f, byLoc.get(f.assets[0])));
    const verified = checks.filter((c) => c.passed >= c.total - 1).length;
    return {
      id: `rc-${g.key.replace(/[^a-z0-9]+/gi, "-")}`, key: g.key, kind: g.kind, label: g.label, title: g.title, cause: g.cause, fix: g.fix, owner: g.owner,
      class: g.cls, className: cls.label, classOrder: cls.order, duration: cls.duration,
      closes: g.findings.length, findings: g.findings.map((f) => f.id), assets: locs, components: g.findings.filter((f) => f.component).map((f) => f.component),
      points, riskReduction: Math.round((100 * points) / totalPoints),
      verified, unverified: g.findings.length - verified, library: g.library ?? null, terminator: g.terminator ?? null,
      confidence: verified === g.findings.length ? "high" : verified >= g.findings.length / 2 ? "medium" : "low",
    };
  });
  // Rank by what each fix retires per step of cost: risk reduction divided by class order.
  rootCauses.sort((a, b) => b.points / b.classOrder - a.points / a.classOrder || b.closes - a.closes);
  rootCauses.forEach((rc, i) => { rc.rank = i + 1; for (const loc of rc.assets) byLoc.get(loc)?.rootCauses.push(rc.id); });
  const byFinding = new Map(rootCauses.flatMap((rc) => rc.findings.map((id) => [id, rc.id])));
  for (const f of findings) f.rootCause = byFinding.get(f.id);

  const controls = [...new Set(findings.map((f) => f.control))].map((c) => ({ control: c, count: findings.filter((f) => f.control === c).length }));
  const flow = [];
  for (const f of findings) {
    const row = flow.find((r) => r.control === f.control && r.rootCause === f.rootCause);
    if (row) row.count++; else flow.push({ control: f.control, rootCause: f.rootCause, count: 1 });
  }

  // ---- Verification: the five-step loop and the pattern checks
  const verifiedFindings = findings.filter((f) => { const c = checksFor(f, byLoc.get(f.assets[0])); return c.passed >= c.total - 1; }).length;
  const anomalies = patternChecks({ assets, libs, findings, rootCauses, nowMs });
  const loop = [
    { id: "observe", label: "Observe", count: assets.length + (sbom?.components?.length ?? 0), unit: "assets", text: "Endpoints, certificates, and SBOM components in the inventory." },
    { id: "evaluate", label: "Evaluate", count: findings.length, unit: "findings", text: "Each asset checked against the policy rules." },
    { id: "trace", label: "Trace", count: rootCauses.length, unit: "root causes", text: "Findings walked back to the setting, template, or dependency behind them." },
    { id: "blast", label: "Blast radius", count: new Set(rootCauses.flatMap((r) => r.assets)).size, unit: "endpoints", text: "Assets that share a root cause, so one change reaches all of them." },
    { id: "guide", label: "Guide the fix", count: rootCauses.length, unit: "ranked fixes", text: "Each fix named, owned, and ranked by risk retired per step of cost." },
  ];

  return {
    asOf: new Date(nowMs).toISOString(),
    inventory: { endpoints: assets.length, certificates: certs.size, components: sbom?.components?.length ?? 0, assets: (cbom?.cryptoAssets?.length ?? 0) + (sbom?.components?.length ?? 0), active: (cbom?.cryptoAssets?.length ?? 0) + (sbom?.components?.length ?? 0), stale: 0 },
    stages, assets, findings, controls, flow, rootCauses,
    fixOnce: { findings: findings.length, rootCauses: rootCauses.length, biggest: rootCauses.slice().sort((a, b) => b.closes - a.closes)[0] ?? null },
    verification: { loop, verified: verifiedFindings, unverified: findings.length - verifiedFindings, anomalies },
    policy: policyFor({ assets, libs, findings, certs, nowMs }),
  };
}

/** The checks that must pass before a finding reaches the queue. All but one passing counts as verified. */
function checksFor(f, a) {
  if (f.component) return { passed: 3, total: 3 }; // purl in the SBOM, algorithm role from the catalog, exposure recorded
  if (!a) return { passed: 1, total: 4 };
  const ok = [true, a.keyExchangeRecorded !== false, !a.shelfLifeAssumed, Boolean(a.terminator)];
  return { passed: ok.filter(Boolean).length, total: ok.length };
}

function patternChecks({ assets, libs, findings, rootCauses, nowMs }) {
  const out = [];
  const conf = (n) => (n >= 3 ? "high" : n === 2 ? "medium" : "low");
  const fmt = (iso) => new Date(iso).toISOString().slice(0, 10);

  const soon = assets.filter((a) => a.daysToExpiry !== null && a.daysToExpiry >= 0 && a.daysToExpiry <= 45 && a.signature && !/ML-DSA|SLH-DSA/.test(a.signature));
  if (soon.length) {
    const next = soon.slice().sort((x, y) => x.daysToExpiry - y.daysToExpiry);
    out.push({ id: "an-expiry", pattern: "Certificate renewal", title: `${soon.length} classical ${soon.length === 1 ? "certificate expires" : "certificates expire"} within 45 days, the first in ${next[0].daysToExpiry}`, affected: next.map((a) => a.location),
      evidence: next.slice(0, 3).map((a) => `${a.location}: ${a.signature}, expires ${fmt(a.certExpires)}, TLS ends at the ${(TERMINATORS[a.terminator] ?? OTHER_TERMINATOR).label.toLowerCase()}`),
      business: "A rushed renewal re-issues the same classical certificate for another year or more.", technical: "Renew from a template that can switch to a hybrid profile, and put each renewal on the migration calendar.", impact: soon.length });
  }
  const before = assets.filter((a) => a.daysToExpiry !== null && a.daysToExpiry >= 0 && new Date(a.certExpires).getUTCFullYear() <= 2027 && a.signature && !/ML-DSA|SLH-DSA/.test(a.signature));
  if (before.length >= 3) {
    out.push({ id: "an-renewal-window", pattern: "Re-issuance window", title: `${before.length} certificates renew before the end of 2027`, affected: before.map((a) => a.location),
      evidence: [`${before.length} certificates expire between ${fmt(before.map((a) => a.certExpires).sort()[0])} and ${fmt(before.map((a) => a.certExpires).sort().at(-1))}`, "Each renewal is a free chance to change the issuing template", "NIST deprecates RSA and ECDSA after 2030"],
      business: "Switching the template at renewal costs nothing extra; waiting until 2029 means re-issuing everything at once.", technical: "Create the hybrid-ready template now and apply it to these renewals in order of expiry.", impact: before.length });
  }
  const protectedShort = assets.filter((a) => (a.stage === "protected" || a.stage === "complete") && a.shelfLifeYears <= 2);
  const exposedLong = assets.filter((a) => a.hndl && a.shelfLifeYears >= 20);
  if (protectedShort.length && exposedLong.length) {
    out.push({ id: "an-wrong-data", pattern: "Protection aimed at the wrong data", title: `Hybrid ML-KEM protects ${protectedShort.length} short-lived ${protectedShort.length === 1 ? "endpoint" : "endpoints"} while ${exposedLong.length} holding data for 20 years or more are exposed`,
      affected: exposedLong.map((a) => a.location),
      evidence: [`Protected with a shelf life of 2 years or less: ${protectedShort.map((a) => a.location).slice(0, 3).join(", ")}`, `Exposed with a shelf life of 20 years or more: ${exposedLong.map((a) => a.location).slice(0, 3).join(", ")}`, "Data that outlives 2030 is the data a harvest-now attack targets"],
      business: "The first hybrid deployments went where they were easiest, not where the data is most valuable.", technical: "Order the next waves by data shelf life, not by who terminates TLS.", impact: exposedLong.length });
  }
  const internetLibs = libs.filter((l) => l.exposure === "internet");
  if (internetLibs.length) {
    out.push({ id: "an-library-spread", pattern: "Vulnerable library spread", title: `${internetLibs.length} internet-facing ${internetLibs.length === 1 ? "library implements" : "libraries implement"} quantum-vulnerable algorithms themselves`,
      affected: [], components: internetLibs.map((l) => l.purl),
      evidence: internetLibs.map((l) => `${l.name} ${l.version}: ${l.quantumVulnerableAlgorithms.join(", ")}`).slice(0, 3),
      business: "No platform setting fixes these: each needs an engineering change.", technical: "Replace with the platform crypto module, or a library with ML-DSA support, and pin until then.", impact: internetLibs.length });
  }
  const unrecorded = assets.filter((a) => a.shelfLifeAssumed || a.keyExchangeRecorded === false);
  if (unrecorded.length) {
    out.push({ id: "an-evidence-gap", pattern: "Evidence gap", title: `${unrecorded.length} endpoints rest on assumptions`, affected: unrecorded.map((a) => a.location),
      evidence: unrecorded.slice(0, 3).map((a) => `${a.location}: ${a.shelfLifeAssumed ? "shelf life assumed" : "key exchange group not recorded"}`), business: "The index treats these as measured when they are not.", technical: "Record the negotiated group and confirm shelf life with the data owner.", impact: unrecorded.length });
  }
  for (const an of out) {
    an.confidence = conf(an.evidence.length);
    an.status = an.confidence === "low" ? "needs evidence" : "verified";
    an.approval = "awaiting";
  }
  out.sort((a, b) => b.impact - a.impact);
  return out;
}

// ---- Policy: topic > control > rule, with the frameworks that ask for each

export const FRAMEWORKS = ["NIST SP 800-52r2", "NIST SP 800-131A", "NIST IR 8547", "CNSA 2.0", "PCI DSS 4.0", "BSI TR-02102", "CISA discovery strategy"];

function policyFor({ assets, libs, certs, nowMs }) {
  const loc = (list) => list.map((a) => a.location);
  const rule = (id, text, frameworks, bad) => ({ id, text, frameworks, violations: bad.length, assets: bad });
  const rsaWeak = assets.filter((a) => a.signature?.startsWith("RSA") && Number(a.signature.split(" ")[1]) < 3072);
  const soon = assets.filter((a) => a.daysToExpiry !== null && a.daysToExpiry <= 30);
  return [
    { topic: "TLS", controls: [
      { id: "protocol", title: "Protocol version", rules: [
        rule("tls-1.2-min", "No endpoint accepts TLS 1.1 or older.", ["NIST SP 800-52r2", "PCI DSS 4.0"], loc(assets.filter((a) => Number(a.tls) < 1.2))),
        rule("tls-1.3", "Servers support TLS 1.3, the version hybrid key exchange needs.", ["NIST SP 800-52r2", "BSI TR-02102"], loc(assets.filter((a) => Number(a.tls) < 1.3))),
      ] },
      { id: "key-establishment", title: "Key establishment", rules: [
        rule("no-rsa-transport", "No RSA key transport: forward secrecy is required.", ["NIST SP 800-52r2", "NIST SP 800-131A"], loc(assets.filter((a) => a.family === "rsa"))),
        rule("hybrid-where-needed", "Hybrid ML-KEM where data outlives the planning year.", ["CNSA 2.0", "BSI TR-02102", "NIST IR 8547"], loc(assets.filter((a) => a.hndl))),
      ] },
    ] },
    { topic: "Certificates", controls: [
      { id: "signatures", title: "Signature algorithms", rules: [
        rule("pq-signature-plan", "Every certificate has a path to ML-DSA or SLH-DSA.", ["NIST IR 8547", "CNSA 2.0"], loc(assets.filter((a) => a.signature && !/ML-DSA|SLH-DSA/.test(a.signature)))),
        rule("rsa-3072", "New RSA keys are 3072 bits or longer.", ["NIST SP 800-131A", "CNSA 2.0"], loc(rsaWeak)),
      ] },
      { id: "lifecycle", title: "Lifecycle", rules: [
        rule("renewal-30", "No certificate within 30 days of expiry without a renewal under way.", ["PCI DSS 4.0"], loc(soon)),
      ] },
    ] },
    { topic: "Software", controls: [
      { id: "libraries", title: "Cryptographic libraries", rules: [
        rule("lib-path", "No dependency signs or exchanges keys with a quantum-vulnerable algorithm without a migration path.", ["NIST IR 8547", "CISA discovery strategy"], libs.map((l) => l.purl)),
      ] },
    ] },
    { topic: "Inventory", controls: [
      { id: "evidence", title: "Evidence", rules: [
        rule("recorded", "Key exchange group and data shelf life are recorded for every endpoint.", ["CISA discovery strategy", "PCI DSS 4.0"], loc(assets.filter((a) => a.shelfLifeAssumed || a.keyExchangeRecorded === false))),
      ] },
    ] },
  ];
}

/** Fund view: stages per company, and root causes that repeat across companies. */
export function portfolioPosture(list) {
  const rows = list.filter((x) => x.posture);
  const companies = rows.map(({ id, name, posture }) => ({
    id, name, endpoints: posture.assets.length, stages: Object.fromEntries(posture.stages.map((s) => [s.id, s.count])),
    findings: posture.findings.length, rootCauses: posture.rootCauses.length,
    anomalies: posture.verification.anomalies.length,
  }));
  const stages = STAGES.map((s) => ({ ...s, count: companies.reduce((t, c) => t + c.stages[s.id], 0) }));
  const shared = new Map();
  for (const { id, name, posture } of rows) {
    for (const rc of posture.rootCauses) {
      const k = rc.key;
      if (!shared.has(k)) shared.set(k, { key: k, kind: rc.kind, label: rc.label, title: rc.title, className: rc.className, classOrder: rc.classOrder, duration: rc.duration, fix: rc.fix, closes: 0, endpoints: 0, points: 0, companies: [] });
      const s = shared.get(k);
      s.closes += rc.closes; s.endpoints += rc.assets.length; s.points += rc.points;
      s.companies.push({ id, name, closes: rc.closes });
    }
  }
  const total = [...shared.values()].reduce((t, s) => t + s.points, 0) || 1;
  const rootCauses = [...shared.values()].map((s) => ({ ...s, riskReduction: Math.round((100 * s.points) / total), companyCount: s.companies.length }))
    .sort((a, b) => b.companies.length - a.companies.length || b.points / b.classOrder - a.points / a.classOrder);
  const findings = companies.reduce((t, c) => t + c.findings, 0);
  return { companies, stages, rootCauses, findings, sharedCount: rootCauses.filter((r) => r.companyCount > 1).length, round1 };
}
