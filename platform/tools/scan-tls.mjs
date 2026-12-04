// TLS scan helper: connects to each host, records what it presents, and prints a tls-scan.json
// that the platform accepts as the crypto input.
//
//   node platform/tools/scan-tls.mjs api.example.com portal.example.com:8443 internal:batch.example.com > tls-scan.json
//
// A host with the prefix "internal:" is marked as not internet-facing. All others are marked internet-facing.
// Node 18+, no install needed. Run it from a machine that can reach the hosts.
//
// Limit: one connection records the protocol and cipher this host chose with this machine. It does not
// list every protocol or cipher the host would accept, so an old protocol that is enabled but not
// chosen will not appear. Use a full scanner for that, and edit the file if you know more.

import tls from "node:tls";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

/** Maps an OpenSSL or TLS 1.3 cipher suite name to the labels the risk engine scores. */
export function cipherLabel(name = "") {
  const n = name.toUpperCase();
  if (n.includes("3DES") || n.includes("DES-CBC3") || n.includes("DES_EDE")) return "3DES";
  if (n.includes("RC4")) return "RC4";
  if (n.includes("CHACHA20")) return "CHACHA20-POLY1305";
  const bits = /AES[_-]?(128|256)/.exec(n)?.[1];
  if (bits && n.includes("GCM")) return `AES-${bits}-GCM`;
  if (bits && n.includes("CBC")) return `AES-${bits}-CBC`;
  if (bits && n.includes("CCM")) return `AES-${bits}-CCM`;
  return name;
}

export function scanHost(spec, { timeoutMs = 8000 } = {}) {
  let internet = true;
  let target = spec;
  if (target.startsWith("internal:")) {
    internet = false;
    target = target.slice("internal:".length);
  }
  const [host, portText] = target.split(":");
  const port = portText ? Number(portText) : 443;

  return new Promise((resolveScan) => {
    const socket = tls.connect({ host, port, servername: host, rejectUnauthorized: false, timeout: timeoutMs }, () => {
      try {
        const cert = socket.getPeerCertificate();
        const protocol = socket.getProtocol() ?? "";
        const cipher = socket.getCipher();
        const isEc = Boolean(cert.asn1Curve || cert.nistCurve);
        const kx = socket.getEphemeralKeyInfo?.();
        const endpoint = {
          host,
          internetFacing: internet,
          version: protocol.replace(/^TLSv/, ""),
          keyAlgorithm: isEc ? "ECDSA" : cert.bits ? "RSA" : undefined,
          keyBits: cert.bits || undefined,
          notAfter: cert.valid_to ? new Date(cert.valid_to).toISOString() : undefined,
          cipherAlgorithms: cipher?.name ? [cipherLabel(cipher.name)] : [],
          // The key exchange group this connection negotiated, where Node reports it.
          keyExchange: kx?.name || undefined,
        };
        socket.end();
        resolveScan({ ok: true, endpoint });
      } catch (err) {
        socket.destroy();
        resolveScan({ ok: false, host, error: err.message });
      }
    });
    socket.on("timeout", () => { socket.destroy(); resolveScan({ ok: false, host, error: "timed out" }); });
    socket.on("error", (err) => resolveScan({ ok: false, host, error: err.message }));
  });
}

async function main() {
  const specs = process.argv.slice(2);
  if (!specs.length) {
    console.error("Usage: node platform/tools/scan-tls.mjs host[:port] [internal:host[:port]] ... > tls-scan.json");
    process.exit(1);
  }
  const results = await Promise.all(specs.map((s) => scanHost(s)));
  for (const r of results.filter((x) => !x.ok)) console.error(`Could not scan ${r.host}: ${r.error}`);
  const endpoints = results.filter((x) => x.ok).map((x) => x.endpoint);
  console.error("Note: this records the protocol and cipher each host chose with this machine, not everything it would accept.");
  process.stdout.write(JSON.stringify({ endpoints }, null, 2) + "\n");
  if (!endpoints.length) process.exit(2);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
