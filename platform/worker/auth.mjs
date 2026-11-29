// Authentication primitives. Web Crypto only, so this runs in Cloudflare Workers and in Node 18+.
//
// Passwords: PBKDF2-SHA256, random 16-byte salt, 100,000 iterations.
// Sessions: stateless, HMAC-SHA256-signed token in an HttpOnly cookie, 8-hour lifetime.

const te = new TextEncoder();
const td = new TextDecoder();

export const PBKDF2_ITERATIONS = 100_000;
export const SESSION_COOKIE = "tr_session";
export const SESSION_SECONDS = 8 * 60 * 60;

export function toB64u(bytes) {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export function fromB64u(str) {
  const b = atob(str.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat((4 - (str.length % 4)) % 4));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

export function timingSafeEqualBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
  return diff === 0;
}

/** Compares two strings without leaking where they differ, by comparing their SHA-256 digests. */
export async function safeEqualStrings(a, b) {
  const [da, db] = await Promise.all([
    crypto.subtle.digest("SHA-256", te.encode(String(a))),
    crypto.subtle.digest("SHA-256", te.encode(String(b))),
  ]);
  return timingSafeEqualBytes(new Uint8Array(da), new Uint8Array(db));
}

async function derive(password, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", te.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
  return new Uint8Array(bits);
}

export async function hashPassword(password, iterations = PBKDF2_ITERATIONS) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const hash = await derive(password, salt, iterations);
  return `pbkdf2-sha256$${iterations}$${toB64u(salt)}$${toB64u(hash)}`;
}

export async function verifyPassword(stored, password) {
  const parts = String(stored).split("$");
  if (parts.length !== 4 || parts[0] !== "pbkdf2-sha256") return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > 1_000_000) return false;
  try {
    const expected = fromB64u(parts[3]);
    const actual = await derive(password, fromB64u(parts[2]), iterations);
    return timingSafeEqualBytes(actual, expected);
  } catch {
    return false;
  }
}

function hmacKey(secret) {
  return crypto.subtle.importKey("raw", te.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signToken(payload, secret) {
  const body = toB64u(te.encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign("HMAC", await hmacKey(secret), te.encode(body));
  return `${body}.${toB64u(new Uint8Array(sig))}`;
}

/** Returns the payload when the signature is valid and the token has not expired, otherwise null. */
export async function verifyToken(token, secret, nowSeconds = Math.floor(Date.now() / 1000)) {
  if (typeof token !== "string" || !secret) return null;
  const dot = token.indexOf(".");
  if (dot < 1) return null;
  const body = token.slice(0, dot);
  try {
    const ok = await crypto.subtle.verify("HMAC", await hmacKey(secret), fromB64u(token.slice(dot + 1)), te.encode(body));
    if (!ok) return null;
    const payload = JSON.parse(td.decode(fromB64u(body)));
    if (typeof payload.exp !== "number" || payload.exp <= nowSeconds) return null;
    return payload;
  } catch {
    return null;
  }
}

export function readCookie(request, name) {
  const header = request.headers.get("Cookie") ?? "";
  for (const part of header.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return part.slice(i + 1).trim();
  }
  return null;
}

export function sessionCookie(token, secure) {
  return `${SESSION_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_SECONDS}${secure ? "; Secure" : ""}`;
}
export function clearCookie(secure) {
  return `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
}
