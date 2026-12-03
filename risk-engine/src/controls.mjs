// Compensating Controls: how far an attacker could get once something breaks. Measures exposure across
// the network perimeter, micro-segmentation, isolation (air-gapping) of the systems that must survive an
// incident, and legacy or end-of-support infrastructure. Pure functions, so they run anywhere.
//
// Scores run 0 to 100, where higher means more exposed. They do not change the overall risk score.

const DAY_MS = 86_400_000;
export const ENDING_SOON_DAYS = 180;
export const CONTROL_WEIGHTS = { perimeter: 0.3, segmentation: 0.25, isolation: 0.2, legacy: 0.25 };

const saturate = (raw, k) => 100 * (1 - Math.exp(-raw / k));
const round = (x) => Math.round(x);
const days = (iso, now) => Math.floor((Date.parse(iso) - now.getTime()) / DAY_MS);
const addYears = (iso, years) => {
  const d = new Date(iso);
  d.setUTCFullYear(d.getUTCFullYear() + years);
  return d.toISOString().slice(0, 10);
};

function band(score) {
  if (score < 25) return "low";
  if (score < 50) return "moderate";
  if (score < 75) return "high";
  return "critical";
}

// ---- Lifecycle catalog --------------------------------------------------------
// End-of-support dates as published by each vendor. `esuThrough` is the last day of paid extended
// updates; `esuYears` is used where the vendor offers up to N years without a fixed end date yet.
export const LIFECYCLE = [
  { product: "Windows Server", version: "2012", endOfSupport: "2023-10-10", esuThrough: "2026-10-13", esuName: "Extended Security Updates" },
  { product: "Windows Server", version: "2012 R2", endOfSupport: "2023-10-10", esuThrough: "2026-10-13", esuName: "Extended Security Updates" },
  { product: "Windows Server", version: "2016", endOfSupport: "2027-01-12", esuYears: 3, esuName: "Extended Security Updates", esuNote: "Offered through Azure Arc" },
  { product: "Windows Server", version: "2019", endOfSupport: "2029-01-09" },
  { product: "Windows Server", version: "2022", endOfSupport: "2031-10-14" },
  { product: "Windows Server", version: "2025", endOfSupport: "2034-11-14" },
  { product: "SQL Server", version: "2012", endOfSupport: "2022-07-12", esuThrough: "2025-07-08", esuName: "Extended Security Updates" },
  { product: "SQL Server", version: "2014", endOfSupport: "2024-07-09", esuThrough: "2027-07-12", esuName: "Extended Security Updates" },
  { product: "SQL Server", version: "2016", endOfSupport: "2026-07-14", esuYears: 3, esuName: "Extended Security Updates" },
  { product: "SQL Server", version: "2017", endOfSupport: "2027-10-12" },
  { product: "SQL Server", version: "2019", endOfSupport: "2030-01-08" },
  { product: "Windows", version: "10", endOfSupport: "2025-10-14", esuThrough: "2028-10-10", esuName: "Extended Security Updates for organizations" },
  { product: "Exchange Server", version: "2016", endOfSupport: "2025-10-14" },
  { product: "Exchange Server", version: "2019", endOfSupport: "2025-10-14" },
  { product: "VMware vSphere", version: "6.7", endOfSupport: "2022-10-15" },
  { product: "VMware vSphere", version: "7.0", endOfSupport: "2025-10-02" },
  { product: "VMware vSphere", version: "8.0", endOfSupport: "2027-10-11" },
  { product: "Red Hat Enterprise Linux", version: "7", endOfSupport: "2024-06-30", esuThrough: "2028-06-30", esuName: "Extended Life Cycle Support" },
  { product: "CentOS Linux", version: "7", endOfSupport: "2024-06-30" },
];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
/** "2027-01-12" to "January 12, 2027", in UTC so the day never shifts with the viewer's time zone. */
export function longDate(iso) {
  const d = new Date(iso);
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}
const monthYear = (iso) => { const d = new Date(iso); return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`; };
/** How to say when extended updates end: exact when published, approximate when only "up to N years". */
const esuEnd = (life) => (life.esuEstimated ? `about ${monthYear(life.esuThrough)}` : longDate(life.esuThrough));

const key = (product, version) => `${String(product).trim().toLowerCase()}|${String(version).trim().toLowerCase()}`;
const CATALOG = new Map(LIFECYCLE.map((l) => [key(l.product, l.version), l]));

export function lifecycleFor(product, version) {
  const l = CATALOG.get(key(product, version));
  if (!l) return null;
  // Where the vendor gives only "up to N years", the end date is an estimate and is shown as a month.
  return { ...l, esuThrough: l.esuThrough ?? (l.esuYears ? addYears(l.endOfSupport, l.esuYears) : null), esuEstimated: !l.esuThrough && Boolean(l.esuYears) };
}

// ---- Perimeter ------------------------------------------------------------------

// Services that should never face the internet directly, and services that need MFA when they do.
const NEVER_EXPOSE = /^(rdp|smb|telnet|vnc|sql server|mssql|mysql|postgresql|oracle|mongodb|redis|vcenter|esxi|idrac|ilo|ipmi|winrm|ldap)$/i;
const REMOTE_ACCESS = /^(ssl vpn|vpn|remote access|citrix|rd gateway|ssh)$/i;

function classifyService(s) {
  const service = String(s.service ?? "").trim();
  if (NEVER_EXPOSE.test(service)) {
    return { severity: "critical", points: 40, action: `Remove ${service} on ${s.host}:${s.port} from the internet. Put it behind the VPN or a bastion with MFA` };
  }
  if (REMOTE_ACCESS.test(service)) {
    if (s.supported === false) return { severity: "critical", points: 40, action: `Upgrade or replace the ${service} gateway at ${s.host}. Unsupported remote access appliances are a common way in` };
    return s.mfa
      ? { severity: "low", points: 4, action: null }
      : { severity: "high", points: 25, action: `Require MFA on the ${service} at ${s.host}` };
  }
  if (/^https?$/i.test(service)) {
    return s.behindWaf
      ? { severity: "low", points: 1, action: null }
      : { severity: "medium", points: 8, action: `Put ${s.host} behind the WAF or the CDN` };
  }
  return { severity: "medium", points: 8, action: `Confirm ${service || "the service"} on ${s.host}:${s.port} needs to face the internet` };
}

function perimeter(input) {
  const services = (input?.services ?? []).map((s) => ({ host: s.host, port: s.port, service: s.service, product: s.product ?? null, mfa: s.mfa === true, behindWaf: s.behindWaf === true, environment: s.environment ?? null, ...classifyService(s) }));
  const waf = input?.wafCoverage;
  let raw = services.reduce((t, s) => t + s.points, 0);
  const wafPct = waf && waf.total ? Math.round((100 * waf.covered) / waf.total) : null;
  if (wafPct !== null) raw += (100 - wafPct) * 0.2;
  const order = { critical: 0, high: 1, medium: 2, low: 3 };
  services.sort((a, b) => order[a.severity] - order[b.severity] || String(a.host).localeCompare(String(b.host)));
  return {
    score: round(saturate(raw, 60)),
    services,
    exposedCount: services.length,
    criticalCount: services.filter((s) => s.severity === "critical").length,
    wafCoveragePct: wafPct,
  };
}

// ---- Segmentation and isolation ---------------------------------------------------

const CRIT_WEIGHT = { high: 3, medium: 2, low: 1 };
const ISOLATION_EXPOSURE = { "air-gapped": 0, "logically-isolated": 30, connected: 100 };

function environments(list) {
  const envs = (list ?? []).map((e) => {
    const workloads = Math.max(0, Number(e.workloads) || 0);
    const segmented = e.flat ? 0 : Math.min(workloads, Math.max(0, Number(e.segmented) || 0));
    const isolation = ISOLATION_EXPOSURE[e.isolation] !== undefined ? e.isolation : "connected";
    return {
      name: e.name,
      criticality: CRIT_WEIGHT[e.criticality] ? e.criticality : "medium",
      workloads,
      segmented,
      coveragePct: workloads ? Math.round((100 * segmented) / workloads) : 0,
      flat: e.flat === true,
      isolation,
      isolationRequired: e.isolationRequired === true,
    };
  });

  let gap = 0, weight = 0;
  for (const e of envs) {
    const w = CRIT_WEIGHT[e.criticality];
    weight += w;
    gap += w * (1 - e.coveragePct / 100);
  }
  const totalWorkloads = envs.reduce((t, e) => t + e.workloads, 0);
  const segmentedWorkloads = envs.reduce((t, e) => t + e.segmented, 0);

  const needs = envs.filter((e) => e.isolationRequired);
  const isoScore = needs.length ? needs.reduce((t, e) => t + ISOLATION_EXPOSURE[e.isolation], 0) / needs.length : 0;

  return {
    segmentation: {
      score: weight ? round((100 * gap) / weight) : 0,
      coveragePct: totalWorkloads ? Math.round((100 * segmentedWorkloads) / totalWorkloads) : 0,
      workloads: totalWorkloads,
      segmented: segmentedWorkloads,
      flatCount: envs.filter((e) => e.flat).length,
    },
    isolation: {
      score: round(isoScore),
      required: needs.length,
      airGapped: needs.filter((e) => e.isolation === "air-gapped").length,
      logical: needs.filter((e) => e.isolation === "logically-isolated").length,
      connected: needs.filter((e) => e.isolation === "connected").length,
    },
    environments: envs,
  };
}

// ---- Legacy and end-of-support infrastructure --------------------------------------

function legacy(list, now) {
  const assets = (list ?? []).map((a) => {
    const count = Math.max(1, Number(a.count) || 1);
    const life = lifecycleFor(a.product, a.version);
    const endOfSupport = a.endOfSupport ?? life?.endOfSupport ?? null;
    const esuThrough = life?.esuThrough ?? null;
    const daysToEos = endOfSupport ? days(endOfSupport, now) : null;
    const esuActive = a.esuEnrolled === true && esuThrough && days(esuThrough, now) >= 0;
    let status;
    if (daysToEos === null) status = "unknown";
    else if (daysToEos > ENDING_SOON_DAYS) status = "supported";
    else if (daysToEos >= 0) status = "ending-soon";
    else status = esuActive ? "esu" : "unsupported";

    const weight = a.internetFacing ? 2 : 1;
    const per = { unsupported: 12, "ending-soon": 4, esu: 3, unknown: 2, supported: 0 }[status];
    const label = `${a.product} ${a.version}`;
    const what = `${count} ${label} ${count === 1 ? "system" : "systems"}`;
    const it = count === 1 ? "it" : "them";
    let action = null;
    if (status === "unsupported") {
      if (esuThrough && days(esuThrough, now) >= 0) {
        action = `Enroll the ${what} in ${life.esuName} or migrate ${it}. ${count === 1 ? "It gets" : "They get"} no security updates today`;
      } else if (a.esuEnrolled && esuThrough) {
        action = `Migrate or isolate the ${what}. Extended updates ended on ${esuEnd(life)}`;
      } else {
        action = `Migrate or isolate the ${what}. No security updates are available`;
      }
    } else if (status === "ending-soon") {
      action = esuThrough
        ? `Decide by ${longDate(endOfSupport)} whether to migrate the ${what} or buy ${life.esuName}${life.esuYears ? ` for up to ${life.esuYears} years` : `, available through ${esuEnd(life)}`}`
        : `Migrate the ${what} before support ends on ${longDate(endOfSupport)}`;
    } else if (status === "esu") {
      action = `Plan the migration of ${label} before extended updates end${life.esuEstimated ? "," : " on"} ${esuEnd(life)}`;
    } else if (status === "unknown") {
      action = `Record the end-of-support date for ${label}`;
    }
    return {
      product: a.product, version: a.version, label, count,
      environment: a.environment ?? null,
      internetFacing: a.internetFacing === true,
      endOfSupport, esuThrough, esuEstimated: life?.esuEstimated ?? false, esuName: life?.esuName ?? null, esuNote: life?.esuNote ?? null, esuEnrolled: a.esuEnrolled === true,
      // log2(count + 1): a fleet of 250 counts more than one server, but not 250 times more.
      daysToEos, status, raw: per * weight * Math.log2(count + 1), action,
    };
  });
  const order = { unsupported: 0, "ending-soon": 1, esu: 2, unknown: 3, supported: 4 };
  assets.sort((a, b) => order[a.status] - order[b.status] || (a.daysToEos ?? 0) - (b.daysToEos ?? 0) || a.label.localeCompare(b.label));
  const sumBy = (s) => assets.filter((a) => a.status === s).reduce((t, a) => t + a.count, 0);
  const raw = assets.reduce((t, a) => t + a.raw, 0);
  return {
    score: round(saturate(raw, 80)),
    assets: assets.map(({ raw: _raw, ...a }) => a),
    systems: assets.reduce((t, a) => t + a.count, 0),
    unsupported: sumBy("unsupported"),
    endingSoon: sumBy("ending-soon"),
    esu: sumBy("esu"),
    supported: sumBy("supported"),
  };
}

// ---- Assessment --------------------------------------------------------------------

/** Returns null when no network and infrastructure inventory was supplied. */
export function controlsAssessment(controls, now = new Date()) {
  if (!controls || (!controls.perimeter && !controls.environments?.length && !controls.infrastructure?.length)) return null;
  const p = perimeter(controls.perimeter);
  const env = environments(controls.environments);
  const l = legacy(controls.infrastructure, now);
  const W = CONTROL_WEIGHTS;
  const exposure = round(W.perimeter * p.score + W.segmentation * env.segmentation.score + W.isolation * env.isolation.score + W.legacy * l.score);

  const findings = [];
  for (const s of p.services) if (s.action) findings.push({ area: "perimeter", severity: s.severity, action: s.action });
  if (p.wafCoveragePct !== null && p.wafCoveragePct < 100) findings.push({ area: "perimeter", severity: p.wafCoveragePct < 75 ? "high" : "medium", action: `Extend WAF coverage from ${p.wafCoveragePct}% of internet-facing web applications to all of them` });
  for (const e of env.environments) {
    if (e.flat) findings.push({ area: "segmentation", severity: e.criticality === "high" ? "critical" : "high", action: `Segment ${e.name}. It is a flat network, so one compromised workload can reach all ${e.workloads}` });
    else if (e.coveragePct < 80 && e.workloads) findings.push({ area: "segmentation", severity: e.criticality === "high" ? "high" : "medium", action: `Raise micro-segmentation in ${e.name} from ${e.coveragePct}% of workloads` });
    if (e.isolationRequired && e.isolation === "connected") findings.push({ area: "isolation", severity: "critical", action: `Isolate ${e.name}. It must survive ransomware but is reachable from the production network` });
    if (e.isolationRequired && e.isolation === "logically-isolated") findings.push({ area: "isolation", severity: "medium", action: `Test a restore from ${e.name}, and consider an offline copy for the systems you cannot rebuild` });
  }
  for (const a of l.assets) if (a.action) findings.push({ area: "legacy", severity: a.status === "unsupported" ? (a.internetFacing ? "critical" : "high") : a.status === "ending-soon" ? "high" : "medium", action: a.action });
  const sev = { critical: 0, high: 1, medium: 2, low: 3 };
  findings.sort((a, b) => sev[a.severity] - sev[b.severity]);

  return {
    exposureScore: exposure,
    band: band(exposure),
    perimeter: p,
    segmentation: env.segmentation,
    isolation: env.isolation,
    environments: env.environments,
    legacy: l,
    findings,
  };
}
