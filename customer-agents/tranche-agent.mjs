// Tranche agent: reads one source with read-only calls, maps it to the platform's inventory format, and sends it
// to your workspace with a sync token. Provider credentials stay on this machine: they are used by the provider's
// own CLI (aws, az, gcloud) or HTTPS call, and are never sent to the workspace.
//
//   export TRANCHE_TOKEN=trn_...                     # created under Get started in your workspace
//   node customer-agents/tranche-agent.mjs aws --url https://your-workspace.example
//   node customer-agents/tranche-agent.mjs azure --url https://... [--subscription <id>]
//   node customer-agents/tranche-agent.mjs gcp --url https://... --project <id>
//   node customer-agents/tranche-agent.mjs servicenow --url https://...        (needs SERVICENOW_INSTANCE, _USER, _PASSWORD)
//
// Options: --dry-run prints what would be sent and sends nothing. --no-probe skips the live TLS handshake.
// Node 18 or later. The agent installs nothing and writes no files.

import { execFileSync } from "node:child_process";
import { X509Certificate } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { mapAws, mapAzure, mapGcp, mapServiceNow } from "./connectors/cloud.mjs";

export const AGENT_VERSION = "0.1";

const cli = (cmd, args) => {
  const format = cmd === "gcloud" ? ["--format=json"] : ["--output", "json"];
  const out = execFileSync(cmd, [...args, ...format], { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "pipe"] });
  return out.trim() ? JSON.parse(out) : null;
};

// ---- Collectors: each returns what the matching mapper expects ---------------------------------

export function collectAws(run, opts = {}) {
  const regions = opts.region ? String(opts.region).split(",") : [undefined];
  const r = (region) => (region ? ["--region", region] : []);
  const certificates = [];
  const loadBalancers = [];
  for (const region of regions) {
    for (const c of run("aws", ["acm", "list-certificates", ...r(region)])?.CertificateSummaryList ?? []) {
      const arnRegion = /^arn:aws:acm:([^:]+):/.exec(c.CertificateArn)?.[1];
      const d = run("aws", ["acm", "describe-certificate", "--certificate-arn", c.CertificateArn, ...r(arnRegion ?? region)])?.Certificate;
      if (d) certificates.push(d);
    }
    for (const lb of run("aws", ["elbv2", "describe-load-balancers", ...r(region)])?.LoadBalancers ?? []) {
      const listeners = (run("aws", ["elbv2", "describe-listeners", "--load-balancer-arn", lb.LoadBalancerArn, ...r(region)])?.Listeners ?? [])
        .map((l) => ({ protocol: l.Protocol, sslPolicy: l.SslPolicy, certificateArn: l.Certificates?.[0]?.CertificateArn }));
      loadBalancers.push({ arn: lb.LoadBalancerArn, name: lb.LoadBalancerName, dnsName: lb.DNSName, scheme: lb.Scheme, listeners });
    }
  }
  const distributions = run("aws", ["cloudfront", "list-distributions"])?.DistributionList?.Items ?? [];
  return { certificates, loadBalancers, distributions };
}

export function collectAzure(run, opts = {}) {
  const sub = opts.subscription ? ["--subscription", opts.subscription] : [];
  const gateways = run("az", ["network", "application-gateway", "list", ...sub]) ?? [];
  const wanted = new Map();
  for (const gw of gateways) {
    for (const c of gw.sslCertificates ?? []) {
      const m = /^https:\/\/([^.]+)\.vault\.azure\.net\/secrets\/([^/]+)/i.exec(c.keyVaultSecretId ?? "");
      if (m) wanted.set(`${m[1]}/${m[2]}`, { vault: m[1], name: m[2] });
    }
  }
  const certificates = [];
  for (const { vault, name } of wanted.values()) {
    const c = run("az", ["keyvault", "certificate", "show", "--vault-name", vault, "--name", name]);
    const k = c?.policy?.keyProperties ?? {};
    certificates.push({ name, vault, keyType: /^RSA/i.test(k.keyType ?? "") ? "RSA" : "EC", keySize: k.keySize, curve: k.curve, expires: c?.attributes?.expires });
  }
  return { gateways, certificates };
}

const CURVE_BITS = { prime256v1: 256, secp384r1: 384, secp521r1: 521 };
/** Key type and size of a self-managed PEM certificate. Returns {} when it cannot be read. */
export function parsePem(pem) {
  try {
    const key = new X509Certificate(pem).publicKey;
    if (key.asymmetricKeyType === "rsa") return { keyAlgorithm: "RSA", keyBits: key.asymmetricKeyDetails?.modulusLength };
    if (key.asymmetricKeyType === "ec") return { keyAlgorithm: "ECDSA", keyBits: CURVE_BITS[key.asymmetricKeyDetails?.namedCurve] };
  } catch { /* leave the key type unrecorded */ }
  return {};
}

export function collectGcp(run, opts = {}) {
  const project = opts.project ? ["--project", opts.project] : [];
  const list = (...a) => run("gcloud", ["compute", ...a, ...project]) ?? [];
  const certificates = list("ssl-certificates", "list").map((c) => ({ ...c, ...(c.certificate ? parsePem(c.certificate) : {}), certificate: undefined }));
  return { certificates, proxies: list("target-https-proxies", "list"), policies: list("ssl-policies", "list"), forwardingRules: list("forwarding-rules", "list", "--global") };
}

export async function collectServiceNow(env, fetchImpl = fetch) {
  const base = String(env.SERVICENOW_INSTANCE ?? "").replace(/\/+$/, "");
  if (!/^https:\/\//.test(base) || !env.SERVICENOW_USER || !env.SERVICENOW_PASSWORD) throw new Error("Set SERVICENOW_INSTANCE (https://...), SERVICENOW_USER, and SERVICENOW_PASSWORD.");
  const config = { hostField: env.SERVICENOW_HOST_FIELD || "url", classField: env.SERVICENOW_CLASS_FIELD || "data_classification" };
  const fields = ["name", "business_criticality", "owned_by", config.hostField, config.classField].join(",");
  const auth = `Basic ${Buffer.from(`${env.SERVICENOW_USER}:${env.SERVICENOW_PASSWORD}`).toString("base64")}`;
  const rows = [];
  for (let offset = 0; offset < 5000; offset += 500) {
    const res = await fetchImpl(`${base}/api/now/table/cmdb_ci_service?sysparm_display_value=true&sysparm_limit=500&sysparm_offset=${offset}&sysparm_fields=${fields}`, { headers: { Authorization: auth, Accept: "application/json" } });
    if (!res.ok) throw new Error(`ServiceNow answered ${res.status}. Check the instance URL and that the user can read cmdb_ci_service.`);
    const page = (await res.json()).result ?? [];
    rows.push(...page);
    if (page.length < 500) break;
  }
  return { rows, config };
}

// ---- Live probe: what a handshake actually negotiated beats what a policy name says -------------

export async function probe(endpoints, scan, { skipInternal = true } = {}) {
  let observed = 0;
  const out = [];
  for (const e of endpoints) {
    if (!e.internetFacing && skipInternal || e.host.startsWith("*")) { out.push(e); continue; }
    const r = await scan(e.host);
    if (!r?.ok) { out.push(e); continue; }
    observed++;
    const o = r.endpoint;
    out.push({ ...e, version: o.version || e.version, keyExchange: o.keyExchange ?? e.keyExchange, keyAlgorithm: o.keyAlgorithm ?? e.keyAlgorithm, keyBits: o.keyBits ?? e.keyBits, notAfter: o.notAfter ?? e.notAfter, cipherAlgorithms: o.cipherAlgorithms?.length ? o.cipherAlgorithms : e.cipherAlgorithms });
  }
  return { endpoints: out, observed };
}

// ---- Run ----------------------------------------------------------------------------------------

export function parseArgs(argv) {
  const [source, ...rest] = argv;
  const opts = { source, flags: {} };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (!a.startsWith("--")) continue;
    const key = a.slice(2);
    if (["dry-run", "no-probe"].includes(key)) opts.flags[key] = true;
    else opts.flags[key] = rest[++i];
  }
  return opts;
}

/** Collects, maps, and (unless --dry-run) sends. Dependencies are injectable so the whole run can be tested without a network. */
export async function run(argv, deps = {}) {
  const { source, flags } = parseArgs(argv);
  const env = deps.env ?? process.env;
  const log = deps.log ?? ((m) => console.error(m));
  const runCli = deps.runCli ?? cli;
  if (!["aws", "azure", "gcp", "servicenow"].includes(source)) throw new Error("Usage: tranche-agent.mjs <aws|azure|gcp|servicenow> --url <workspace url> [--dry-run]");
  if (!flags["dry-run"] && (!flags.url || !/^https?:\/\//.test(flags.url))) throw new Error("Pass --url with your workspace address, for example https://your-workspace.example");
  if (!flags["dry-run"] && !/^trn_[0-9a-f]{48}$/.test(env.TRANCHE_TOKEN ?? "")) throw new Error("Set TRANCHE_TOKEN to the sync token from your workspace.");

  let body;
  if (source === "servicenow") {
    const { rows, config } = await collectServiceNow(env, deps.fetch);
    const mapped = mapServiceNow(rows, config);
    log(`Read ${mapped.notes.rows} services, ${mapped.notes.withHosts} with a hostname.`);
    body = { services: mapped.services, notes: mapped.notes };
  } else {
    const collected = source === "aws" ? collectAws(runCli, flags) : source === "azure" ? collectAzure(runCli, flags) : collectGcp(runCli, flags);
    const mapped = { aws: mapAws, azure: mapAzure, gcp: mapGcp }[source](collected);
    log(`Found ${mapped.endpoints.length} HTTPS endpoints and ${mapped.notes.certificates} certificates.`);
    let endpoints = mapped.endpoints;
    let observed = 0;
    if (!flags["no-probe"] && deps.scan) {
      ({ endpoints, observed } = await probe(endpoints, deps.scan));
      log(`Probed ${observed} internet-facing hosts with a live handshake. The rest use their configuration.`);
    }
    body = { endpoints, notes: { ...mapped.notes, observed } };
  }
  body.agent = { version: AGENT_VERSION, scope: "read-only" };
  if (flags["dry-run"]) { log("Dry run: nothing was sent."); return { sent: false, body }; }
  const res = await (deps.fetch ?? fetch)(`${flags.url.replace(/\/+$/, "")}/api/ingest/${source}`, {
    method: "POST", headers: { Authorization: `Bearer ${env.TRANCHE_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const reply = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`The workspace answered ${res.status}: ${reply.error ?? "no message"}`);
  log(`Sent. The workspace now has ${reply.endpoints ?? "?"} endpoints${reply.matched !== undefined ? `, ${reply.matched} matched to a ServiceNow service` : ""}.`);
  return { sent: true, body, reply };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { scanHost } = await import("../platform/tools/scan-tls.mjs");
  run(process.argv.slice(2), { scan: (host) => scanHost(host, { timeoutMs: 6000 }) }).catch((err) => { console.error(err.message); process.exit(1); });
}
