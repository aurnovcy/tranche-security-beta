// Run from the repo root:  node --test platform/test/scan-tls.test.mjs
// Starts a local TLS server with a throwaway self-signed certificate and scans it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import tls from "node:tls";
import { cipherLabel, scanHost } from "../tools/scan-tls.mjs";
import { cbomFromTlsScan, cryptoReadiness } from "../../risk-engine/src/core.mjs";

let hasOpenssl = true;
try { execFileSync("openssl", ["version"]); } catch { hasOpenssl = false; }

function makeCert(dir, keyArgs) {
  execFileSync("openssl", ["req", "-x509", "-newkey", ...keyArgs, "-nodes", "-keyout", join(dir, "k.pem"), "-out", join(dir, "c.pem"), "-days", "10", "-subj", "/CN=localhost"], { stdio: "ignore" });
  return { key: readFileSync(join(dir, "k.pem")), cert: readFileSync(join(dir, "c.pem")) };
}

function listen(options) {
  return new Promise((res) => {
    const server = tls.createServer(options, (s) => s.end());
    server.listen(0, "127.0.0.1", () => res(server));
  });
}

test("cipher names map to the labels the engine scores", () => {
  assert.equal(cipherLabel("TLS_AES_256_GCM_SHA384"), "AES-256-GCM");
  assert.equal(cipherLabel("ECDHE-RSA-AES128-GCM-SHA256"), "AES-128-GCM");
  assert.equal(cipherLabel("AES128-SHA256-CBC"), "AES-128-CBC");
  assert.equal(cipherLabel("DES-CBC3-SHA"), "3DES");
  assert.equal(cipherLabel("ECDHE-RSA-RC4-SHA"), "RC4");
  assert.equal(cipherLabel("TLS_CHACHA20_POLY1305_SHA256"), "CHACHA20-POLY1305");
});

test("scanning an RSA host records protocol, key, expiry, and cipher", { skip: !hasOpenssl }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "tls-"));
  const server = await listen({ ...makeCert(dir, ["rsa:2048"]), minVersion: "TLSv1.2" });
  try {
    const r = await scanHost(`127.0.0.1:${server.address().port}`);
    assert.equal(r.ok, true, r.error);
    const e = r.endpoint;
    assert.equal(e.host, "127.0.0.1");
    assert.equal(e.internetFacing, true);
    assert.match(e.version, /^1\.[23]$/);
    assert.equal(e.keyAlgorithm, "RSA");
    assert.equal(e.keyBits, 2048);
    assert.ok(Date.parse(e.notAfter) > Date.now());
    assert.equal(e.cipherAlgorithms.length, 1);

    // The scan feeds straight into the engine.
    const readiness = cryptoReadiness(cbomFromTlsScan({ endpoints: [e] }));
    assert.equal(readiness.endpointCount, 1);
    assert.ok(["ready", "partial"].includes(readiness.endpoints[0].readiness));
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("scanning an elliptic-curve host and an internal host", { skip: !hasOpenssl }, async () => {
  const dir = mkdtempSync(join(tmpdir(), "tls-"));
  const server = await listen({ ...makeCert(dir, ["ec", "-pkeyopt", "ec_paramgen_curve:prime256v1"]) });
  try {
    const r = await scanHost(`internal:127.0.0.1:${server.address().port}`);
    assert.equal(r.ok, true, r.error);
    assert.equal(r.endpoint.keyAlgorithm, "ECDSA");
    assert.equal(r.endpoint.keyBits, 256);
    assert.equal(r.endpoint.internetFacing, false);
  } finally {
    server.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test("an unreachable host is reported, not thrown", async () => {
  const r = await scanHost("127.0.0.1:1", { timeoutMs: 1000 });
  assert.equal(r.ok, false);
  assert.ok(r.error);
});
