// Tranche Security: Quantum. A Quantum Cryptographic Bill of Materials (QBOM) built from the SBOM and the TLS scan,
// and a Quantum Readiness Index (QRI) that is measured from it.
//
// The QBOM is a CycloneDX 1.6 document. The SBOM says which libraries a company ships. A catalog says which
// cryptographic algorithms each library implements or delegates, so the SBOM yields "derived" crypto assets
// even where no scan can see them. The TLS scan adds "observed" assets: protocols, certificates, key exchange.
//
// The QRI is 0 to 100, higher is better, a weighted arithmetic mean of six components. Each component is a
// ratio of counted things, and the formula is stored beside the number. A component with no data is "not measured"
// and is left out, never guessed. Every migration step carries the exact QRI change, found by applying it to a
// copy of the inputs and recomputing.
//
// Pure functions, so this runs in Node, a browser, or a Worker.

import { quantumReadiness, QUANTUM_PLANNING_YEAR } from "./quantum.mjs";

export const QRI_TARGET = 75;
export const QRI_BANDS = [
  { id: "ready", label: "Ready", min: QRI_TARGET },
  { id: "progressing", label: "Progressing", min: 50 },
  { id: "exposed", label: "Exposed", min: 0 },
];
export const QRI_COMPONENTS = [
  { id: "keyEstablishment", label: "Key establishment", weight: 30, text: "Endpoints negotiating hybrid ML-KEM, out of all endpoints." },
  { id: "harvest", label: "Harvest-now exposure", weight: 25, text: "Endpoints whose data outlives the planning year over classical key exchange, subtracted from all endpoints." },
  { id: "libraries", label: "Library readiness", weight: 15, text: "Libraries that implement public-key cryptography themselves, with none quantum-vulnerable." },
  { id: "authentication", label: "Authentication", weight: 10, text: "Certificates and signatures already on ML-DSA or SLH-DSA." },
  { id: "agility", label: "Crypto-agility", weight: 10, text: "Endpoints on TLS 1.3, which hybrid key exchange needs." },
  { id: "discovery", label: "Inventory completeness", weight: 10, text: "How much of the inventory is recorded rather than assumed." },
];

const norm = (s) => String(s ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const round = (x) => Math.round(x);
const round1 = (x) => Math.round(x * 10) / 10;
const clamp = (x, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, x));
const pct = (n, d) => (d ? (100 * n) / d : null);
const clone = (x) => (x === undefined ? undefined : structuredClone(x));
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const EFFORT = { low: 1, medium: 2, high: 3 };

// ---- Algorithm catalog --------------------------------------------------------------
// nistQuantumSecurityLevel follows CycloneDX's field: 0 means no quantum security (broken by Shor's algorithm),
// 1 to 5 map to NIST's PQC security categories. Levels for symmetric and hash functions are indicative.

export const ALGORITHMS = {
  "RSA": { name: "RSA", primitive: "pke", functions: ["encrypt", "sign"], classical: 112, level: 0, vulnerable: true, replacement: "ML-KEM-768 for key establishment, ML-DSA-65 for signatures" },
  "ECDSA": { name: "ECDSA", primitive: "signature", functions: ["sign", "verify"], classical: 128, level: 0, vulnerable: true, replacement: "ML-DSA-65 (FIPS 204)" },
  "ED25519": { name: "Ed25519", primitive: "signature", functions: ["sign", "verify"], classical: 128, level: 0, vulnerable: true, replacement: "ML-DSA-65 (FIPS 204)" },
  "ECDH": { name: "ECDH", primitive: "key-agree", functions: ["keygen"], classical: 128, level: 0, vulnerable: true, replacement: "X25519MLKEM768 hybrid, then ML-KEM-768" },
  "X25519": { name: "X25519", primitive: "key-agree", functions: ["keygen"], classical: 128, level: 0, vulnerable: true, replacement: "X25519MLKEM768 hybrid" },
  "DH": { name: "Finite-field DH", primitive: "key-agree", functions: ["keygen"], classical: 112, level: 0, vulnerable: true, replacement: "ML-KEM-768 (FIPS 203)" },
  "AES256": { name: "AES-256", primitive: "block-cipher", functions: ["encrypt", "decrypt"], classical: 256, level: 5, vulnerable: false },
  "AES128": { name: "AES-128", primitive: "block-cipher", functions: ["encrypt", "decrypt"], classical: 128, level: 1, vulnerable: false },
  "CHACHA20": { name: "ChaCha20-Poly1305", primitive: "stream-cipher", functions: ["encrypt", "decrypt"], classical: 256, level: 5, vulnerable: false },
  "SHA256": { name: "SHA-256", primitive: "hash", functions: ["digest"], classical: 128, level: 2, vulnerable: false },
  "SHA384": { name: "SHA-384", primitive: "hash", functions: ["digest"], classical: 192, level: 4, vulnerable: false },
  "HMACSHA256": { name: "HMAC-SHA-256", primitive: "mac", functions: ["tag"], classical: 128, level: 2, vulnerable: false },
  "SHA1": { name: "SHA-1", primitive: "hash", functions: ["digest"], classical: 0, level: 0, vulnerable: false, broken: true, replacement: "SHA-256 or SHA-384" },
  "MD5": { name: "MD5", primitive: "hash", functions: ["digest"], classical: 0, level: 0, vulnerable: false, broken: true, replacement: "SHA-256" },
  "3DES": { name: "3DES", primitive: "block-cipher", functions: ["encrypt", "decrypt"], classical: 80, level: 0, vulnerable: false, broken: true, replacement: "AES-256-GCM" },
  "RC4": { name: "RC4", primitive: "stream-cipher", functions: ["encrypt", "decrypt"], classical: 0, level: 0, vulnerable: false, broken: true, replacement: "AES-256-GCM or ChaCha20-Poly1305" },
  "MLKEM768": { name: "ML-KEM-768", primitive: "kem", functions: ["keygen", "encapsulate", "decapsulate"], classical: 192, level: 3, vulnerable: false, pq: true, param: "ML-KEM-768", standard: "FIPS 203" },
  "X25519MLKEM768": { name: "X25519MLKEM768", primitive: "kem", functions: ["keygen", "encapsulate", "decapsulate"], classical: 192, level: 3, vulnerable: false, pq: true, param: "X25519MLKEM768", standard: "FIPS 203 hybrid" },
  "MLDSA65": { name: "ML-DSA-65", primitive: "signature", functions: ["sign", "verify"], classical: 192, level: 3, vulnerable: false, pq: true, param: "ML-DSA-65", standard: "FIPS 204" },
  "SLHDSA": { name: "SLH-DSA", primitive: "signature", functions: ["sign", "verify"], classical: 128, level: 1, vulnerable: false, pq: true, param: "SLH-DSA-SHA2-128s", standard: "FIPS 205" },
};

/** Resolves an algorithm name from a scan or a catalog to a catalog entry. Returns null when unknown. */
export function algorithmFor(name, bits) {
  const n = norm(name);
  if (!n) return null;
  if (n.includes("MLDSA")) return { key: "MLDSA65", ...ALGORITHMS.MLDSA65 };
  if (n.includes("SLHDSA")) return { key: "SLHDSA", ...ALGORITHMS.SLHDSA };
  if (n.includes("X25519MLKEM768") || n.includes("MLKEM768")) return { key: n.startsWith("X25519") ? "X25519MLKEM768" : "MLKEM768", ...ALGORITHMS[n.startsWith("X25519") ? "X25519MLKEM768" : "MLKEM768"] };
  if (n.startsWith("RSA")) return { key: "RSA", ...ALGORITHMS.RSA, bits, param: bits ? `RSA-${bits}` : "RSA" };
  if (n.startsWith("ECDSA") || n === "EC") return { key: "ECDSA", ...ALGORITHMS.ECDSA, bits, param: bits ? `ECDSA-P${bits}` : "ECDSA" };
  if (n === "ED25519" || n === "EDDSA") return { key: "ED25519", ...ALGORITHMS.ED25519, param: "Ed25519" };
  if (n === "X25519" || n === "X448") return { key: "X25519", ...ALGORITHMS.X25519, param: n === "X448" ? "X448" : "X25519" };
  if (n.startsWith("ECDH") || n.includes("SECP") || n.startsWith("P256") || n.startsWith("P384")) return { key: "ECDH", ...ALGORITHMS.ECDH, param: name };
  if (n.startsWith("DH") || n.startsWith("FFDHE")) return { key: "DH", ...ALGORITHMS.DH };
  if (n.includes("AES256") || (n.includes("AES") && n.includes("256"))) return { key: "AES256", ...ALGORITHMS.AES256, param: "AES-256-GCM" };
  if (n.includes("AES128") || (n.includes("AES") && n.includes("128"))) return { key: "AES128", ...ALGORITHMS.AES128, param: "AES-128-GCM" };
  if (n.includes("CHACHA")) return { key: "CHACHA20", ...ALGORITHMS.CHACHA20 };
  if (n === "SHA256") return { key: "SHA256", ...ALGORITHMS.SHA256 };
  if (n === "SHA384") return { key: "SHA384", ...ALGORITHMS.SHA384 };
  if (n.startsWith("HMACSHA256")) return { key: "HMACSHA256", ...ALGORITHMS.HMACSHA256 };
  for (const k of ["SHA1", "MD5", "3DES", "RC4"]) if (n === k || n === norm(k)) return { key: k, ...ALGORITHMS[k] };
  if (n === "DES") return { key: "3DES", ...ALGORITHMS["3DES"], name: "DES" };
  return null;
}

// ---- Library catalog ----------------------------------------------------------------
// role "implements": the library ships its own cryptography, so its public-key algorithms are the library's to migrate.
// role "delegates": it uses the platform's TLS, so it follows the runtime (hybrid ML-KEM needs OpenSSL 3.5 or later).

const RUNTIME_NOTE = "Follows the runtime. Hybrid ML-KEM needs a runtime built on OpenSSL 3.5 or later.";
export const CRYPTO_LIBRARIES = {
  "node-forge": { role: "implements", algorithms: ["RSA", "ED25519", "AES256", "SHA256"], use: "X.509 certificates, RSA keys and signatures", guidance: "Move key generation and signing to the platform crypto module or a library with ML-DSA. Pin forge until then." },
  "jsonwebtoken": { role: "implements", algorithms: ["HMACSHA256", "RSA", "ECDSA"], use: "JWT signing with HS256, RS256, and ES256", guidance: "Keep HS256 for internal tokens. Plan ML-DSA token signing for RS256 and ES256 when your JOSE library ships it." },
  "jose": { role: "implements", algorithms: ["HMACSHA256", "RSA", "ECDSA", "ED25519"], use: "JOSE signing and encryption", guidance: "Track the vendor's ML-DSA and ML-KEM support. Centralize token signing behind one interface." },
  "jws": { role: "implements", algorithms: ["HMACSHA256", "RSA", "ECDSA"], use: "JSON web signatures", guidance: "Replace with a library that supports ML-DSA when available." },
  "jsrsasign": { role: "implements", algorithms: ["RSA", "ECDSA", "SHA256"], use: "RSA and ECDSA signatures, certificates", guidance: "Move signing to a library with ML-DSA." },
  "elliptic": { role: "implements", algorithms: ["ECDSA", "ECDH", "ED25519"], use: "Elliptic-curve signatures and key agreement", guidance: "Retire in favor of platform crypto and a post-quantum provider." },
  "tweetnacl": { role: "implements", algorithms: ["ED25519", "X25519", "CHACHA20"], use: "Ed25519 and X25519", guidance: "Plan the move to ML-DSA and hybrid ML-KEM." },
  "node-rsa": { role: "implements", algorithms: ["RSA"], use: "RSA encryption and signing", guidance: "Replace RSA key transport now. Plan ML-KEM." },
  "openpgp": { role: "implements", algorithms: ["RSA", "ECDSA", "ECDH", "AES256"], use: "OpenPGP messages and keys", guidance: "Track the OpenPGP post-quantum profile and plan new key types." },
  "crypto-js": { role: "implements", algorithms: ["AES256", "SHA256", "MD5"], use: "Symmetric encryption and hashing in JavaScript", guidance: "Symmetric and hash use is not a quantum issue. Replace MD5 use." },
  "nodemailer": { role: "delegates", algorithms: ["ECDH"], use: "SMTP over TLS, DKIM signing with RSA keys", guidance: `${RUNTIME_NOTE} Plan DKIM keys on a post-quantum signature when mail receivers support it.` },
  "pg": { role: "delegates", algorithms: ["ECDH"], use: "TLS to PostgreSQL", guidance: RUNTIME_NOTE },
  "mssql": { role: "delegates", algorithms: ["ECDH"], use: "TLS to SQL Server", guidance: RUNTIME_NOTE },
  "tedious": { role: "delegates", algorithms: ["ECDH"], use: "TLS to SQL Server", guidance: RUNTIME_NOTE },
  "axios": { role: "delegates", algorithms: ["ECDH"], use: "HTTPS client", guidance: RUNTIME_NOTE },
  "request": { role: "delegates", algorithms: ["ECDH"], use: "HTTPS client (end-of-life)", guidance: `${RUNTIME_NOTE} Replace this end-of-life client.` },
  "ws": { role: "delegates", algorithms: ["ECDH"], use: "Secure WebSocket", guidance: RUNTIME_NOTE },
  "stripe": { role: "delegates", algorithms: ["ECDH", "HMACSHA256"], use: "HTTPS to the payments API, webhook HMAC", guidance: RUNTIME_NOTE },
  "@noble/post-quantum": { role: "implements", pq: true, algorithms: ["MLKEM768", "MLDSA65", "SLHDSA"], use: "ML-KEM, ML-DSA, SLH-DSA", guidance: "Post-quantum capable. Confirm it is audited for your use." },
  "mlkem": { role: "implements", pq: true, algorithms: ["MLKEM768"], use: "ML-KEM", guidance: "Post-quantum capable." },
  "crystals-kyber": { role: "implements", pq: true, algorithms: ["MLKEM768"], use: "Kyber, the draft that became ML-KEM", guidance: "Pre-standard. Move to the FIPS 203 ML-KEM implementation." },
  "liboqs-node": { role: "implements", pq: true, algorithms: ["MLKEM768", "MLDSA65"], use: "Bindings to Open Quantum Safe", guidance: "Post-quantum capable. Research-grade, so test before production." },
};

/** What the SBOM says about cryptography: each component with a known role, resolved against the algorithm catalog. */
export function librariesFromSbom(sbom) {
  const rows = [];
  for (const c of sbom?.components ?? []) {
    const lib = CRYPTO_LIBRARIES[c.name];
    if (!lib) continue;
    const algos = lib.algorithms.map((k) => ({ key: k, ...ALGORITHMS[k] }));
    const vulnerable = algos.some((a) => a.vulnerable);
    const pq = Boolean(lib.pq) || algos.some((a) => a.pq);
    const status = lib.role === "delegates" ? "runtime" : pq ? "pqc" : vulnerable ? "vulnerable" : "unaffected";
    rows.push({
      name: c.name, version: c.version, purl: c.purl, supplier: c.supplier ?? null, role: lib.role, use: lib.use, exposure: c.exposure,
      algorithms: algos.map((a) => a.name), quantumVulnerableAlgorithms: algos.filter((a) => a.vulnerable).map((a) => a.name),
      status, guidance: lib.guidance,
    });
  }
  const order = { vulnerable: 0, runtime: 1, unaffected: 2, pqc: 3 };
  return rows.sort((a, b) => order[a.status] - order[b.status] || a.name.localeCompare(b.name));
}

// ---- QBOM document (CycloneDX 1.6) --------------------------------------------------

/**
 * Builds the QBOM. Library components come from the SBOM. Algorithm components are shared: one per algorithm,
 * with every place it was seen under evidence.occurrences. Endpoint protocols and certificates come from the scan.
 */
export function qbomFromSbom(sbom, cbom, { name = "Company", now = new Date(), planningYear = QUANTUM_PLANNING_YEAR } = {}) {
  const components = [];
  const dependencies = new Map();
  const algoRefs = new Map();
  const ref = (parts) => parts.join(":").toLowerCase().replace(/[^a-z0-9:@._/-]+/g, "-");
  const depend = (from, to) => { if (!dependencies.has(from)) dependencies.set(from, new Set()); dependencies.get(from).add(to); };

  function algorithmComponent(info, label, where) {
    const id = ref(["crypto", "algorithm", info.param ?? info.key]);
    let comp = algoRefs.get(id);
    if (!comp) {
      const props = [
        { name: "tranche:quantum-vulnerable", value: String(Boolean(info.vulnerable)) },
        ...(info.broken ? [{ name: "tranche:classically-broken", value: "true" }] : []),
        ...(info.replacement ? [{ name: "tranche:replacement", value: info.replacement }] : []),
      ];
      comp = {
        type: "cryptographic-asset", "bom-ref": id, name: info.param ?? info.name,
        cryptoProperties: {
          assetType: "algorithm",
          algorithmProperties: {
            primitive: info.primitive, ...(info.param ? { parameterSetIdentifier: info.param } : {}),
            cryptoFunctions: info.functions, classicalSecurityLevel: info.classical, nistQuantumSecurityLevel: info.level,
          },
        },
        evidence: { occurrences: [] }, properties: props,
      };
      algoRefs.set(id, comp);
      components.push(comp);
    }
    if (where && !comp.evidence.occurrences.some((o) => o.location === where.location && o.line === where.line)) comp.evidence.occurrences.push(where);
    return id;
  }

  // 1. From the SBOM: libraries and the algorithms each one implements or delegates.
  for (const lib of librariesFromSbom(sbom)) {
    const id = ref(["lib", lib.purl ?? `${lib.name}@${lib.version}`]);
    components.push({
      type: "library", "bom-ref": id, name: lib.name, version: lib.version, ...(lib.purl ? { purl: lib.purl } : {}),
      ...(lib.supplier ? { supplier: { name: lib.supplier } } : {}),
      properties: [
        { name: "tranche:crypto-role", value: lib.role },
        { name: "tranche:crypto-use", value: lib.use },
        { name: "tranche:quantum-status", value: lib.status },
        { name: "tranche:provenance", value: "derived-from-sbom" },
      ],
    });
    for (const key of CRYPTO_LIBRARIES[lib.name].algorithms) {
      const info = { key, ...ALGORITHMS[key] };
      const algoId = algorithmComponent(info, info.name, { location: `${lib.name}@${lib.version}`, additionalContext: lib.role === "implements" ? "implemented by library" : "used through the platform TLS stack" });
      depend(id, algoId);
    }
  }

  // 2. From the scan: protocols, key exchange, certificates, and the ciphers each endpoint offers.
  const byHost = new Map();
  for (const a of cbom?.cryptoAssets ?? []) {
    if (!byHost.has(a.location)) byHost.set(a.location, []);
    byHost.get(a.location).push(a);
  }
  for (const [host, assets] of byHost) {
    const proto = assets.find((a) => a.kind === "protocol");
    const refs = [];
    const kx = assets.find((a) => a.kind === "key-exchange");
    if (kx) {
      const info = algorithmFor(kx.algorithm) ?? { key: norm(kx.algorithm), name: kx.algorithm, primitive: "key-agree", functions: ["keygen"], classical: 128, level: 0, vulnerable: true, param: kx.algorithm };
      refs.push(algorithmComponent(info, info.name, { location: host, additionalContext: "TLS key exchange" }));
    } else if (proto) {
      const info = { key: "ECDH", ...ALGORITHMS.ECDH, param: "ECDHE (not recorded)" };
      refs.push(algorithmComponent(info, info.name, { location: host, additionalContext: "TLS key exchange, group not recorded" }));
    }
    for (const a of assets.filter((x) => x.kind === "cipher")) {
      const info = algorithmFor(a.algorithm);
      if (info) refs.push(algorithmComponent(info, info.name, { location: host, additionalContext: "TLS cipher" }));
    }
    const cert = assets.find((a) => a.kind === "certificate");
    let certAlgoRef = null;
    if (cert) {
      const info = algorithmFor(cert.algorithm, cert.keyBits);
      if (info) certAlgoRef = algorithmComponent(info, info.name, { location: host, additionalContext: "certificate public key" });
      const certId = ref(["crypto", "certificate", host]);
      components.push({
        type: "cryptographic-asset", "bom-ref": certId, name: `Certificate · ${host}`,
        cryptoProperties: { assetType: "certificate", certificateProperties: { subjectName: host, ...(cert.expiresAt ? { notValidAfter: cert.expiresAt } : {}), ...(certAlgoRef ? { subjectPublicKeyRef: certAlgoRef } : {}) } },
        properties: [{ name: "tranche:provenance", value: "observed-by-scan" }, { name: "tranche:exposure", value: cert.exposure ?? "internal" }],
      });
      if (certAlgoRef) depend(certId, certAlgoRef);
      refs.push(certId);
    }
    if (proto) {
      const protoId = ref(["crypto", "protocol", host]);
      components.push({
        type: "cryptographic-asset", "bom-ref": protoId, name: `${proto.algorithm ?? "TLS"} ${proto.version ?? ""} · ${host}`.replace("  ", " "),
        cryptoProperties: { assetType: "protocol", protocolProperties: { type: "tls", version: proto.version ?? "unknown", cryptoRefArray: refs } },
        properties: [
          { name: "tranche:provenance", value: "observed-by-scan" },
          { name: "tranche:exposure", value: proto.exposure ?? "internal" },
          ...(proto.system ? [{ name: "tranche:system", value: proto.system }] : []),
          ...(Number.isFinite(proto.dataShelfLifeYears) ? [{ name: "tranche:data-shelf-life-years", value: String(proto.dataShelfLifeYears) }] : []),
          ...(proto.terminator ? [{ name: "tranche:tls-terminator", value: proto.terminator }] : []),
        ],
      });
      for (const r of refs) depend(protoId, r);
    }
  }

  return {
    bomFormat: "CycloneDX", specVersion: "1.6", version: 1,
    serialNumber: `urn:uuid:${uuidFrom(`${name}|${now.toISOString().slice(0, 10)}|${components.length}`)}`,
    metadata: {
      timestamp: now.toISOString(),
      component: { type: "application", name },
      tools: { components: [{ type: "application", name: "Tranche Security: Quantum", version: "0.1" }] },
      properties: [{ name: "tranche:planning-year", value: String(planningYear) }, { name: "tranche:method", value: "Libraries derived from the SBOM, protocols and certificates observed by TLS scan" }],
    },
    components,
    dependencies: [...dependencies].map(([r, to]) => ({ ref: r, dependsOn: [...to] })),
  };
}

/** A stable UUID-shaped string from text. Not a random UUID: the same inputs give the same serial number. */
function uuidFrom(text) {
  let h1 = 0x811c9dc5, h2 = 0x01000193, out = "";
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < text.length; j++) { h1 = Math.imul(h1 ^ text.charCodeAt(j), 16777619) >>> 0; h2 = (Math.imul(h2 ^ (text.charCodeAt(j) + i), 2246822519) >>> 0); }
    out += (h1 ^ h2).toString(16).padStart(8, "0");
  }
  return `${out.slice(0, 8)}-${out.slice(8, 12)}-4${out.slice(13, 16)}-8${out.slice(17, 20)}-${out.slice(20, 32)}`;
}

/** Counts of a QBOM document, for the inventory strip. */
export function qbomInventory(doc) {
  const comps = doc.components ?? [];
  const asset = (t) => comps.filter((c) => c.cryptoProperties?.assetType === t);
  const algos = asset("algorithm");
  const vulnerable = algos.filter((c) => c.properties?.some((p) => p.name === "tranche:quantum-vulnerable" && p.value === "true"));
  const prov = (v) => comps.filter((c) => c.properties?.some((p) => p.name === "tranche:provenance" && p.value === v)).length;
  return {
    components: comps.length,
    libraries: comps.filter((c) => c.type === "library").length,
    algorithms: algos.length, certificates: asset("certificate").length, protocols: asset("protocol").length,
    quantumVulnerableAlgorithms: vulnerable.length,
    derivedFromSbom: prov("derived-from-sbom") + algos.filter((c) => c.evidence?.occurrences?.some((o) => /@\d/.test(o.location))).length,
    observedByScan: prov("observed-by-scan"),
    dependencies: (doc.dependencies ?? []).length,
  };
}

// ---- Readiness index ----------------------------------------------------------------

function evaluate(st) {
  const q = quantumReadiness(st.cbom, st.now, st.planningYear);
  const libs = librariesFromSbom(st.sbom);
  const eps = q.endpoints;
  const n = eps.length;
  const comp = {};
  const mk = (id, score, measured, formula, detail, extra = {}) => { comp[id] = { id, score: score === null ? null : round(clamp(score)), measured, formula, detail, ...extra }; };

  mk("keyEstablishment", pct(q.protected, n), n > 0, "100 × endpoints on hybrid ML-KEM ÷ all endpoints", n ? `${q.protected} of ${n} endpoints use hybrid ML-KEM.` : "No endpoints scanned.", { numerator: q.protected, denominator: n });
  mk("harvest", n ? 100 - pct(q.harvestNowDecryptLater, n) : null, n > 0, "100 − 100 × endpoints exposed to harvest-now-decrypt-later ÷ all endpoints", n ? `${q.harvestNowDecryptLater} of ${n} endpoints carry data that outlives ${q.planningYear} over classical key exchange.` : "No endpoints scanned.", { numerator: q.harvestNowDecryptLater, denominator: n });

  const impl = libs.filter((l) => l.role === "implements");
  const okLibs = impl.filter((l) => l.status === "pqc" || l.status === "unaffected");
  mk("libraries", pct(okLibs.length, impl.length), impl.length > 0, "100 × implementing libraries with no quantum-vulnerable algorithm ÷ implementing libraries",
    impl.length ? `${okLibs.length} of ${impl.length} libraries that implement cryptography are ready. ${libs.filter((l) => l.role === "delegates").length} more follow the runtime and are not scored.` : "No library in the SBOM implements public-key cryptography, so this is not scored.",
    { numerator: okLibs.length, denominator: impl.length });

  const certs = (st.cbom.cryptoAssets ?? []).filter((a) => a.kind === "certificate");
  const pqCerts = certs.filter((a) => algorithmFor(a.algorithm)?.pq);
  mk("authentication", pct(pqCerts.length, certs.length), certs.length > 0, "100 × certificates on ML-DSA or SLH-DSA ÷ all certificates",
    certs.length ? `${pqCerts.length} of ${certs.length} certificates use a post-quantum signature. Public CAs are expected to start issuing them after 2027.` : "No certificates scanned.", { numerator: pqCerts.length, denominator: certs.length });

  const t13 = eps.filter((e) => e.tls === "1.3").length;
  mk("agility", pct(t13, n), n > 0, "100 × endpoints on TLS 1.3 ÷ all endpoints", n ? `${t13} of ${n} endpoints run TLS 1.3. ${q.blocked} cannot negotiate hybrid key exchange until they upgrade.` : "No endpoints scanned.", { numerator: t13, denominator: n });

  const recorded = eps.filter((e) => e.keyExchangeRecorded).length;
  const shelf = eps.filter((e) => !e.shelfLifeAssumed).length;
  const named = eps.filter((e) => e.system).length;
  const sbomOk = (st.sbom?.components ?? []).length > 0;
  const parts = [pct(recorded, n), pct(shelf, n), pct(named, n), sbomOk ? 100 : 0].filter((x) => x !== null);
  mk("discovery", n || sbomOk ? parts.reduce((t, x) => t + x, 0) / parts.length : null, n > 0 || sbomOk,
    "Mean of: endpoints with a recorded key exchange, with a stated data shelf life, with a named system, and an SBOM present",
    n ? `${recorded} of ${n} record the key exchange group, ${shelf} state a data shelf life, ${named} name their system. SBOM ${sbomOk ? "present" : "missing"}.` : "Nothing inventoried yet.",
    { recorded, shelf, named, endpoints: n, sbom: sbomOk });

  let wSum = 0, acc = 0;
  for (const c of QRI_COMPONENTS) {
    const x = comp[c.id];
    x.weight = c.weight; x.label = c.label; x.text = c.text;
    if (x.score === null) continue;
    wSum += c.weight; acc += c.weight * x.score;
  }
  const score = wSum ? round(acc / wSum) : null;
  return { q, libs, comp, score, measuredWeight: wSum };
}

const bandOf = (score, target) => (score === null ? { id: "not-measured", label: "Not measured" } : score >= target ? QRI_BANDS[0] : score >= 50 ? QRI_BANDS[1] : QRI_BANDS[2]);

// ---- Migration steps with exact gains ----------------------------------------------

export const STEPS = [
  { id: "inventory", label: "Complete the inventory", window: "Now", text: "Record what the scan could not see, so the score stops resting on assumptions." },
  { id: "wave1", label: "Wave 1 · Hybrid key exchange on exposed endpoints", window: "Now to end of 2027", text: "Turn on X25519MLKEM768 where TLS 1.3 already runs and the data outlives the planning year." },
  { id: "wave2", label: "Wave 2 · TLS 1.3, then hybrid key exchange", window: "2028", text: "Endpoints on TLS 1.2 or older cannot negotiate ML-KEM until the TLS stack is upgraded." },
  { id: "wave3", label: "Wave 3 · Remaining classical key exchange", window: "2029 to 2030", text: "Internal and short-lived data. Finish before NIST deprecates classical key exchange after 2030." },
  { id: "libraries", label: "Libraries · Public-key code moves to post-quantum", window: "2027 to 2029", text: "Replace or wrap each library that implements RSA, ECDSA, or Ed25519 itself." },
  { id: "signatures", label: "Certificates · ML-DSA signatures", window: "2028 to 2030", text: "Move certificate signatures to ML-DSA (FIPS 204) as CAs and clients support it." },
];
const OWNER = { inventory: "Security architecture", wave1: "Platform engineering", wave2: "Infrastructure owner", wave3: "Infrastructure owner", libraries: "Engineering lead", signatures: "PKI owner" };

const HYBRID = "X25519MLKEM768";
function setHybrid(cbom, locations, tls13) {
  const set = new Set(locations);
  for (const a of cbom.cryptoAssets) {
    if (!set.has(a.location)) continue;
    if (a.kind === "key-exchange") a.algorithm = HYBRID;
    if (tls13 && a.kind === "protocol") a.version = "1.3";
  }
  for (const l of set) {
    if (!cbom.cryptoAssets.some((a) => a.kind === "key-exchange" && a.location === l)) {
      const proto = cbom.cryptoAssets.find((a) => a.kind === "protocol" && a.location === l);
      cbom.cryptoAssets.push({ kind: "key-exchange", algorithm: HYBRID, location: l, exposure: proto?.exposure ?? "internal" });
    }
  }
}

/** Candidate moves, each as a function that edits a copy of the inputs. */
function candidateMoves(st, ev) {
  const moves = [];
  const eps = ev.q.endpoints;
  const add = (m) => moves.push({ effort: "medium", owner: OWNER[m.step], ...m });

  const missing = eps.filter((e) => !e.keyExchangeRecorded || e.shelfLifeAssumed || !e.system);
  if (missing.length) {
    add({ id: "inventory:record", step: "inventory", text: `Record the key exchange group, data shelf life, and system for ${plural(missing.length, "endpoint", "endpoints")}`, buys: "Replaces assumptions with recorded facts. The gain assumes the recorded values match today's assumptions.", effort: "low", endpoints: missing.map((e) => e.location),
      apply: (s) => {
        // Recording a value does not change its meaning, so the simulation fills in what is assumed today.
        const locs = new Set(missing.map((e) => e.location));
        for (const a of s.cbom.cryptoAssets) {
          if (!locs.has(a.location)) continue;
          if (a.kind === "protocol") { a.system ??= "Recorded system"; if (!Number.isFinite(a.dataShelfLifeYears)) a.dataShelfLifeYears = missing.find((e) => e.location === a.location)?.shelfLifeYears ?? 5; }
        }
        s.recordedKx = [...(s.recordedKx ?? []), ...missing.filter((e) => !e.keyExchangeRecorded).map((e) => e.location)];
      } });
  }
  for (const [wave, step] of [[1, "wave1"], [2, "wave2"], [3, "wave3"]]) {
    const list = eps.filter((e) => e.wave === wave);
    if (!list.length) continue;
    const blocked = list.filter((e) => e.status === "blocked").length;
    add({ id: `${step}:hybrid`, step, text: wave === 2 || blocked ? `Upgrade ${plural(blocked || list.length, "endpoint", "endpoints")} to TLS 1.3 where needed, then enable hybrid ML-KEM on ${plural(list.length, "endpoint", "endpoints")}` : `Enable hybrid ML-KEM on ${plural(list.length, "endpoint", "endpoints")}`,
      buys: wave === 1 ? "Protects recorded traffic whose data outlives the planning year" : wave === 2 ? `Unblocks hybrid key exchange (${blocked} need TLS 1.3 first)` : "Finishes the key exchange migration before the 2030 deprecation",
      effort: wave === 2 ? "high" : wave === 1 ? "low" : "medium", endpoints: list.map((e) => e.location),
      apply: (s) => setHybrid(s.cbom, list.map((e) => e.location), true) });
  }
  for (const l of ev.libs.filter((x) => x.role === "implements" && x.status === "vulnerable")) {
    add({ id: `libraries:${l.name}`, step: "libraries", text: `Move ${l.name}'s public-key use (${l.quantumVulnerableAlgorithms.join(", ")}) to a post-quantum path`, buys: `${l.guidance} The gain assumes the replacement is post-quantum capable.`, effort: "medium", library: l.name,
      apply: (s) => { s.sbom = { ...s.sbom, components: s.sbom.components.filter((c) => c.name !== l.name) }; } });
  }
  const certs = (st.cbom.cryptoAssets ?? []).filter((a) => a.kind === "certificate" && !algorithmFor(a.algorithm)?.pq);
  if (certs.length) {
    add({ id: "signatures:mldsa", step: "signatures", text: `Move ${plural(certs.length, "certificate", "certificates")} to ML-DSA signatures`, buys: "Retires RSA and ECDSA signatures. Needs CA and client support, so most of this lands after 2027.", effort: "high", endpoints: certs.map((c) => c.location),
      apply: (s) => { for (const a of s.cbom.cryptoAssets) if (a.kind === "certificate") a.algorithm = "ML-DSA-65"; } });
  }
  return moves;
}

function freshState(st) {
  return { ...st, cbom: clone(st.cbom), sbom: clone(st.sbom), recordedKx: [] };
}

/** After "record the key exchange": endpoints whose group was not recorded now count as recorded, with the same meaning. */
function applyAndEvaluate(s, moves) {
  for (const m of moves) m.apply(s);
  // Recording a group that was assumed to be classical ECDHE writes it into the scan, so the discovery ratio sees it.
  for (const l of s.recordedKx ?? []) {
    if (!s.cbom.cryptoAssets.some((a) => a.kind === "key-exchange" && a.location === l)) {
      const proto = s.cbom.cryptoAssets.find((a) => a.kind === "protocol" && a.location === l);
      s.cbom.cryptoAssets.push({ kind: "key-exchange", algorithm: proto?.version === "1.3" ? "X25519" : "ECDHE", location: l, exposure: proto?.exposure ?? "internal" });
    }
  }
  return evaluate(s);
}

function plan(st, ev) {
  const candidates = candidateMoves(st, ev);
  const moves = [];
  for (const m of candidates) {
    const after = applyAndEvaluate(freshState(st), [m]);
    const gain = (after.score ?? 0) - (ev.score ?? 0);
    if (ev.score === null || gain <= 0) continue;
    const { apply, ...rest } = m;
    moves.push({ ...rest, gain: round1(gain), priority: round1(gain / EFFORT[m.effort]) });
  }
  moves.sort((a, b) => b.priority - a.priority || b.gain - a.gain);

  // The program in order, step by step. Each step's gain is the change after the step's own moves are applied.
  let prev = ev.score;
  const trajectory = [{ id: "now", label: "Today", score: ev.score, gain: 0, window: "Now" }];
  const applied = [];
  for (const step of STEPS) {
    const inStep = candidates.filter((m) => m.step === step.id);
    if (!inStep.length) continue;
    applied.push(...inStep);
    const after = applyAndEvaluate(freshState(st), applied);
    trajectory.push({ id: step.id, label: step.label, window: step.window, score: after.score, gain: round1((after.score ?? 0) - (prev ?? 0)), moves: inStep.length });
    prev = after.score;
  }
  // The top three by priority, applied together.
  const top = moves.slice(0, 3).map((m) => candidates.find((c) => c.id === m.id));
  const projectedTop3 = top.length ? applyAndEvaluate(freshState(st), top).score : ev.score;
  return { moves: moves.slice(0, 12), trajectory, projectedTop3 };
}

// ---- Entry point -------------------------------------------------------------------

export function qbomAssessment({ meta, sbom, cbom, now = new Date(), planningYear = QUANTUM_PLANNING_YEAR, target = QRI_TARGET }) {
  const st = { sbom: sbom ?? { components: [] }, cbom: cbom ?? { cryptoAssets: [] }, now, planningYear };
  const ev = evaluate(st);
  const p = plan(st, ev);
  const doc = qbomFromSbom(st.sbom, st.cbom, { name: meta?.name ?? "Company", now, planningYear });
  const inv = qbomInventory(doc);
  const eps = ev.q.endpoints;
  const vulnEndpoints = eps.filter((e) => e.keyExchangeFamily === "classical" || e.keyExchangeFamily === "rsa" || (e.signature && !/ML-DSA|SLH-DSA/.test(e.signature))).length;
  const band = bandOf(ev.score, target);
  const gap = ev.score === null ? null : Math.max(0, target - ev.score);
  const closed = gap && p.projectedTop3 !== null && ev.score !== null ? round(clamp((100 * (p.projectedTop3 - ev.score)) / gap)) : null;

  const measured = QRI_COMPONENTS.filter((c) => ev.comp[c.id].score !== null);
  const weakest = measured.map((c) => ev.comp[c.id]).sort((a, b) => a.score - b.score)[0] ?? null;
  const top = p.moves[0];
  const verdict = ev.score === null
    ? `${meta?.name ?? "This company"} has no cryptographic inventory yet, so quantum readiness cannot be scored.`
    : `${meta?.name ?? "This company"} is ${band.label.toLowerCase()} for quantum: ${ev.score} of 100 against a target of ${target}. ${weakest ? `The weakest component is ${weakest.label.toLowerCase()} at ${weakest.score}. ` : ""}${top ? `The best single move is to ${top.text.charAt(0).toLowerCase()}${top.text.slice(1)}, worth +${top.gain}.` : ""}`;

  const cisa = [
    { id: "automated", source: "CISA ACDI strategy", label: "Cryptographic characteristics collected by automated tools",
      status: eps.length && inv.derivedFromSbom ? "met" : eps.length || inv.derivedFromSbom ? "partial" : "gap",
      evidence: `${inv.observedByScan} assets observed by TLS scan and ${inv.libraries} libraries derived from the SBOM. Both feed one CycloneDX document.` },
    { id: "inventory", source: "CISA ACDI strategy", label: "Inventory of systems and assets with quantum-vulnerable cryptography",
      status: eps.length ? "met" : "gap",
      evidence: `${eps.length} endpoints inventoried, ${vulnEndpoints} with quantum-vulnerable key exchange or signatures. ${inv.quantumVulnerableAlgorithms} quantum-vulnerable algorithms and ${ev.libs.filter((l) => l.status === "vulnerable").length} libraries that implement them.` },
    { id: "export", source: "CISA ACDI strategy", label: "Inventory in a standard format, ready for annual reporting",
      status: "met", evidence: "The QBOM exports as CycloneDX 1.6 JSON. Re-export it each year, or each time the scan runs." },
    { id: "priority", source: "Tranche practice", label: "Migration ordered by how long each dataset must stay confidential",
      status: ev.comp.discovery.measured && ev.q.assumedShelfLife === 0 ? "met" : eps.length ? "partial" : "gap",
      evidence: ev.q.assumedShelfLife ? `${plural(ev.q.assumedShelfLife, "endpoint assumes", "endpoints assume")} a 5-year shelf life. Waves use Mosca's inequality against ${planningYear}.` : `Every endpoint states its shelf life. Waves use Mosca's inequality against ${planningYear}.` },
  ];

  return {
    asOf: now.toISOString(), planningYear, target,
    score: ev.score, band: band.id, bandLabel: band.label, gap, verdict,
    measuredWeight: ev.measuredWeight,
    confidence: ev.measuredWeight === 100 && ev.q.assumedShelfLife === 0 ? "high" : ev.measuredWeight >= 75 ? "medium" : "low",
    components: QRI_COMPONENTS.map((c) => ev.comp[c.id]),
    weakest: weakest?.id ?? null,
    endpoints: { total: eps.length, protected: ev.q.protected, exposed: ev.q.exposed, blocked: ev.q.blocked, classical: ev.q.classical, harvestNowDecryptLater: ev.q.harvestNowDecryptLater, vulnerable: vulnEndpoints, assumedShelfLife: ev.q.assumedShelfLife },
    waves: ev.q.waves.map((w) => ({ wave: w.wave, label: w.label, window: w.window, count: w.count })),
    libraries: { rows: ev.libs, implementing: ev.libs.filter((l) => l.role === "implements").length, vulnerable: ev.libs.filter((l) => l.status === "vulnerable").length, runtime: ev.libs.filter((l) => l.role === "delegates").length, pqc: ev.libs.filter((l) => l.status === "pqc").length },
    inventory: inv,
    cisa,
    guidance: {
      moves: p.moves, trajectory: p.trajectory, projectedTop3: p.projectedTop3, gapClosedByTop3: closed,
      steps: STEPS.map((s) => ({ ...s, owner: OWNER[s.id], moves: p.moves.filter((m) => m.step === s.id).length })),
    },
    formula: `QRI = Σ (weight × component) ÷ Σ weight over the measured components. Weights: ${QRI_COMPONENTS.map((c) => `${c.label.toLowerCase()} ${c.weight}`).join(", ")}.`,
    endpointRows: eps.map((e) => ({ location: e.location, system: e.system, exposure: e.exposure, tls: e.tls, keyExchange: e.keyExchange, signature: e.signature, shelfLifeYears: e.shelfLifeYears, shelfLifeAssumed: e.shelfLifeAssumed, harvestNowDecryptLater: e.harvestNowDecryptLater, status: e.status, wave: e.wave, steps: e.steps })),
  };
}

// ---- Fund rollup --------------------------------------------------------------------

/** Fund view over per-company `quantumReadiness` assessments. The fund score weights each company by its endpoints. */
export function portfolioQuantum(assessments) {
  const rows = assessments.filter((a) => a.qri).map((a) => ({
    id: a.companyId ?? null, name: a.name, sector: a.sector ?? "", score: a.qri.score, band: a.qri.band, bandLabel: a.qri.bandLabel, endpoints: a.qri.endpoints.total,
    protected: a.qri.endpoints.protected, hndl: a.qri.endpoints.harvestNowDecryptLater, vulnerableLibraries: a.qri.libraries.vulnerable, projected: a.qri.guidance.projectedTop3,
    weakest: a.qri.weakest, top: a.qri.guidance.moves[0] ?? null, trajectory: a.qri.guidance.trajectory, components: a.qri.components,
  }));
  const scored = rows.filter((r) => r.score !== null);
  const weight = (r) => Math.max(1, r.endpoints);
  const wTotal = scored.reduce((t, r) => t + weight(r), 0);
  const score = wTotal ? round(scored.reduce((t, r) => t + weight(r) * r.score, 0) / wTotal) : null;
  const target = QRI_TARGET;
  const endpoints = rows.reduce((t, r) => t + r.endpoints, 0);

  // Libraries several companies ship, including those that follow the runtime: one upgrade program covers them all.
  const libs = new Map();
  for (const a of assessments) {
    for (const l of a.qri?.libraries.rows ?? []) {
      const k = `${l.name}@${l.version}`;
      if (!libs.has(k)) libs.set(k, { library: l.name, version: l.version, role: l.role, status: l.status, algorithms: l.algorithms, use: l.use, companies: [] });
      libs.get(k).companies.push(a.name);
    }
  }
  const sharedLibraries = [...libs.values()].filter((x) => x.companies.length >= 2).sort((a, b) => b.companies.length - a.companies.length || a.library.localeCompare(b.library));
  const vulnerableLibraries = [...libs.values()].filter((x) => x.status === "vulnerable").sort((a, b) => b.companies.length - a.companies.length || a.library.localeCompare(b.library));

  // The fund's trajectory: each step's score, weighted like the fund score. Companies without a step carry their last score forward.
  const stepIds = STEPS.map((s) => s.id);
  const order = (id) => stepIds.indexOf(id);
  const scoreAt = (r, id) => {
    let last = r.trajectory[0].score;
    for (const t of r.trajectory) if (t.id === "now" || order(t.id) <= order(id)) last = t.score;
    return last;
  };
  const trajectory = [{ id: "now", label: "Today", window: "Now", score }];
  for (const step of STEPS) {
    trajectory.push({ id: step.id, label: step.label, window: step.window, score: wTotal ? round(scored.reduce((t, r) => t + weight(r) * scoreAt(r, step.id), 0) / wTotal) : null });
  }

  const moves = assessments.flatMap((a) => (a.qri?.guidance.moves ?? []).slice(0, 3).map((m) => ({ company: a.name, companyId: a.companyId ?? null, ...m })))
    .sort((a, b) => b.priority - a.priority || b.gain - a.gain).slice(0, 8);
  const componentMeans = QRI_COMPONENTS.map((c) => {
    const have = scored.map((r) => ({ r, c: r.components.find((x) => x.id === c.id) })).filter((x) => x.c.score !== null);
    const w = have.reduce((t, x) => t + weight(x.r), 0);
    return { id: c.id, label: c.label, weight: c.weight, score: w ? round(have.reduce((t, x) => t + weight(x.r) * x.c.score, 0) / w) : null, companies: have.length };
  });

  return {
    asOf: assessments[0]?.qri?.asOf ?? null, target, score, band: bandOf(score, target).id, bandLabel: bandOf(score, target).label,
    companyCount: rows.length, endpoints, protected: rows.reduce((t, r) => t + r.protected, 0), hndl: rows.reduce((t, r) => t + r.hndl, 0),
    ledger: rows.sort((a, b) => (a.score ?? 101) - (b.score ?? 101) || a.name.localeCompare(b.name)),
    components: componentMeans, sharedLibraries, vulnerableLibraries, trajectory, moves,
    belowTarget: scored.filter((r) => r.score < target).length,
  };
}
