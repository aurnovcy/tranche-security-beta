// Mappers for the self-serve onboarding sources: AWS, Azure, Google Cloud, and ServiceNow.
// Pure functions with no network and no Node imports, so the Worker and the agent can both use them.
//
// Each cloud mapper turns what the provider's read-only API lists into "endpoints" in the platform's TLS scan format
// (host, internetFacing, version, keyAlgorithm, keyBits, notAfter, keyExchange, system, terminator). They are tested
// against stubbed provider responses, not live accounts.
//
// What a configuration can and cannot say: `version` is the highest TLS version the policy names, not what a client
// negotiated, and `keyExchange` is set only where a policy name states a hybrid group. The agent overrides both with
// a live handshake where it can reach the host (see customer-agents/tranche-agent.mjs).

const ECDSA_BITS = { prime256v1: 256, secp256r1: 256, "p-256": 256, secp384r1: 384, "p-384": 384, secp521r1: 521, "p-521": 521 };

/** "RSA_2048", "RSA-3072", "EC_prime256v1", or "EC-secp384r1" -> { keyAlgorithm, keyBits }. */
export function parseKeyAlgorithm(text) {
  const m = /^(RSA|EC|ECDSA)[_-](.+)$/i.exec(String(text ?? "").trim());
  if (!m) return {};
  if (m[1].toUpperCase() === "RSA") return { keyAlgorithm: "RSA", keyBits: Number(m[2]) || undefined };
  return { keyAlgorithm: "ECDSA", keyBits: ECDSA_BITS[m[2].toLowerCase()] };
}

const cleanHost = (h) => String(h ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/:].*$/, "");
const iso = (v) => (v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : undefined);

// ---- AWS ----------------------------------------------------------------------

/** Highest TLS version an Elastic Load Balancing security policy name states. */
export function elbPolicyVersion(name = "") {
  if (/TLS13/i.test(name)) return "1.3";
  return "1.2";
}
/** Names like ELBSecurityPolicy-TLS13-1-2-PQ-2025-09 state a post-quantum hybrid group. */
export const elbPolicyHybrid = (name = "") => /(^|-)PQ(-|$)/.test(name);

/** CloudFront viewer minimum protocol version -> the highest version the name states. */
export function cloudfrontVersion(min = "") {
  return /1\.3/.test(min) ? "1.3" : "1.2";
}

/**
 * input: {
 *   certificates:  ACM Certificate objects (aws acm describe-certificate .Certificate)
 *   loadBalancers: [{ arn, name, dnsName, scheme, listeners: [{ protocol, sslPolicy, certificateArn }] }]
 *   distributions: CloudFront DistributionList.Items
 * }
 */
export function mapAws({ certificates = [], loadBalancers = [], distributions = [] }) {
  const certs = new Map(certificates.map((c) => [c.CertificateArn, c]));
  const used = new Set();
  const endpoints = [];
  const certFields = (arn) => {
    const c = certs.get(arn);
    if (!c) return { host: null };
    used.add(arn);
    return { host: cleanHost(c.DomainName), ...parseKeyAlgorithm(c.KeyAlgorithm), notAfter: iso(c.NotAfter) };
  };
  for (const lb of loadBalancers) {
    for (const l of lb.listeners ?? []) {
      if (!/^(HTTPS|TLS)$/i.test(l.protocol ?? "")) continue;
      const c = certFields(l.certificateArn);
      const host = c.host || cleanHost(lb.dnsName);
      if (!host) continue;
      endpoints.push({
        host, internetFacing: lb.scheme === "internet-facing", version: elbPolicyVersion(l.sslPolicy),
        keyAlgorithm: c.keyAlgorithm, keyBits: c.keyBits, notAfter: c.notAfter,
        keyExchange: elbPolicyHybrid(l.sslPolicy) ? "X25519MLKEM768" : undefined,
        system: lb.name, terminator: "load-balancer",
      });
    }
  }
  for (const d of distributions) {
    const v = d.ViewerCertificate ?? {};
    const c = certFields(v.ACMCertificateArn);
    const host = cleanHost(d.Aliases?.Items?.[0] ?? c.host ?? d.DomainName);
    if (!host) continue;
    endpoints.push({
      host, internetFacing: true, version: cloudfrontVersion(v.MinimumProtocolVersion),
      keyAlgorithm: c.keyAlgorithm, keyBits: c.keyBits, notAfter: c.notAfter, system: `CloudFront ${d.Id ?? ""}`.trim(), terminator: "cdn",
    });
  }
  return { endpoints: dedupe(endpoints), notes: { certificates: certificates.length, unattached: certificates.filter((c) => !used.has(c.CertificateArn)).length } };
}

// ---- Azure --------------------------------------------------------------------

/** Application Gateway SSL policy -> the highest TLS version it states. */
export function appGatewayVersion(policy = {}) {
  const name = policy.policyName ?? "";
  if (/20220101/.test(name) || /1_3|1\.3/.test(policy.minProtocolVersion ?? "")) return "1.3";
  return "1.2";
}

/**
 * input: {
 *   gateways: az network application-gateway list
 *   certificates: [{ name, vault, keyType: "RSA"|"EC", keySize, curve, expires }]   (az keyvault certificate show: policy.keyProperties)
 * }
 */
export function mapAzure({ gateways = [], certificates = [] }) {
  const byName = new Map(certificates.map((c) => [c.name, c]));
  const endpoints = [];
  for (const gw of gateways) {
    const certName = (sslId) => {
      const sc = (gw.sslCertificates ?? []).find((x) => x.id === sslId || x.name === String(sslId ?? "").split("/").pop());
      const secret = sc?.keyVaultSecretId ?? "";
      return /\/secrets\/([^/]+)/.exec(secret)?.[1] ?? sc?.name;
    };
    const publicFront = (gw.frontendIPConfigurations ?? []).some((f) => f.publicIPAddress);
    for (const l of gw.httpListeners ?? []) {
      if (!/https/i.test(l.protocol ?? "")) continue;
      const host = cleanHost(l.hostNames?.[0] ?? l.hostName ?? gw.name);
      const kv = byName.get(certName(l.sslCertificate?.id));
      const bits = kv?.keyType === "RSA" ? kv.keySize : ECDSA_BITS[String(kv?.curve ?? "").toLowerCase()];
      endpoints.push({
        host, internetFacing: publicFront, version: appGatewayVersion(gw.sslPolicy),
        keyAlgorithm: kv ? (kv.keyType === "RSA" ? "RSA" : "ECDSA") : undefined, keyBits: bits, notAfter: iso(kv?.expires),
        system: gw.name, terminator: "load-balancer",
      });
    }
  }
  return { endpoints: dedupe(endpoints), notes: { certificates: certificates.length, unattached: 0 } };
}

// ---- Google Cloud -------------------------------------------------------------

/**
 * input: {
 *   certificates:    gcloud compute ssl-certificates list (the agent adds keyAlgorithm and keyBits parsed from a self-managed PEM)
 *   proxies:         gcloud compute target-https-proxies list
 *   policies:        gcloud compute ssl-policies list
 *   forwardingRules: gcloud compute forwarding-rules list --global
 * }
 */
export function mapGcp({ certificates = [], proxies = [], policies = [], forwardingRules = [] }) {
  const tail = (u) => String(u ?? "").split("/").pop();
  const certByName = new Map(certificates.map((c) => [c.name, c]));
  const policyByName = new Map(policies.map((p) => [p.name, p]));
  const endpoints = [];
  for (const proxy of proxies) {
    const rules = forwardingRules.filter((r) => tail(r.target) === proxy.name);
    const external = rules.length ? rules.some((r) => /^EXTERNAL/.test(r.loadBalancingScheme ?? "")) : true;
    const policy = policyByName.get(tail(proxy.sslPolicy));
    const version = /1_3/.test(policy?.minTlsVersion ?? "") ? "1.3" : "1.2";
    for (const ref of proxy.sslCertificates ?? []) {
      const c = certByName.get(tail(ref));
      if (!c) continue;
      const host = cleanHost(c.managed?.domains?.[0] ?? c.subjectAlternativeNames?.[0] ?? proxy.name);
      endpoints.push({
        host, internetFacing: external, version, keyAlgorithm: c.keyAlgorithm, keyBits: c.keyBits, notAfter: iso(c.expireTime),
        system: proxy.name, terminator: "load-balancer",
      });
    }
  }
  return { endpoints: dedupe(endpoints), notes: { certificates: certificates.length, unattached: Math.max(0, certificates.length - new Set(proxies.flatMap((p) => (p.sslCertificates ?? []).map(tail))).size) } };
}

function dedupe(list) {
  const seen = new Map();
  for (const e of list) if (!seen.has(e.host)) seen.set(e.host, e);
  return [...seen.values()];
}

// ---- ServiceNow ---------------------------------------------------------------

const CLASS_YEARS = [[/restricted|highly|secret|regulated/i, 25], [/confidential|sensitive|pii|phi/i, 10], [/internal|private/i, 5], [/public/i, 1]];
const CRITICALITY = (v) => { const n = Number(String(v ?? "").trim()[0]); return n === 1 ? "high" : n === 2 || n === 3 ? "medium" : n === 4 ? "low" : undefined; };

/** Years the data must stay confidential, from a data classification label. Undefined when the label is unknown. */
export function shelfLifeFor(label) {
  const text = String(label ?? "").trim();
  if (!text) return undefined;
  for (const [pattern, years] of CLASS_YEARS) if (pattern.test(text)) return years;
  return undefined;
}

/**
 * rows: cmdb_ci_service records with display values. config names the fields that vary by instance:
 *   { hostField: "url", classField: "data_classification", ownerField: "owned_by" }
 */
export function mapServiceNow(rows = [], config = {}) {
  const hostField = config.hostField ?? "url";
  const classField = config.classField ?? "data_classification";
  const ownerField = config.ownerField ?? "owned_by";
  const services = [];
  for (const r of rows) {
    const name = String(r.name ?? "").trim();
    if (!name) continue;
    const hosts = String(r[hostField] ?? "").split(/[\s,;]+/).map(cleanHost).filter((h) => h && /[a-z0-9]\.[a-z]/.test(h));
    const owner = typeof r[ownerField] === "object" ? r[ownerField]?.display_value : r[ownerField];
    services.push({
      name, hosts, criticality: CRITICALITY(r.business_criticality), owner: owner ? String(owner).slice(0, 80) : undefined,
      dataClass: r[classField] ? String(r[classField]).slice(0, 40) : undefined, shelfLifeYears: shelfLifeFor(r[classField]),
    });
  }
  return { services, notes: { rows: rows.length, withHosts: services.filter((s) => s.hosts.length).length } };
}

// ---- Compose ------------------------------------------------------------------

const matches = (pattern, host) => pattern === host || (pattern.startsWith("*.") && host.endsWith(pattern.slice(1)));

/**
 * Merges the endpoints each cloud source reported, then adds business context from ServiceNow.
 * An endpoint seen by a live handshake keeps its observed facts; a configuration fills in what the handshake could not see.
 * sources: { aws: { endpoints }, azure: { endpoints }, gcp: { endpoints }, servicenow: { services } }
 */
export function composeEndpoints(sources) {
  const byHost = new Map();
  for (const id of ["aws", "azure", "gcp"]) {
    for (const e of sources?.[id]?.endpoints ?? []) {
      const prev = byHost.get(e.host);
      byHost.set(e.host, prev ? { ...e, ...Object.fromEntries(Object.entries(prev).filter(([, v]) => v !== undefined)) } : { ...e, source: id });
    }
  }
  const services = sources?.servicenow?.services ?? [];
  let matched = 0;
  const endpoints = [...byHost.values()].map((e) => {
    const svc = services.find((s) => s.hosts.some((p) => matches(p, e.host) || matches(e.host, p)));
    if (!svc) return e;
    matched++;
    return { ...e, system: svc.name, owner: svc.owner, dataShelfLifeYears: e.dataShelfLifeYears ?? svc.shelfLifeYears };
  });
  return { endpoints, matched, unmatched: endpoints.length - matched, services: services.length };
}
