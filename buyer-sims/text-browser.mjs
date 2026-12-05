// A text browser that simulated buyers drive one step at a time.
//
// It loads the real pages and runs the real app scripts in jsdom (a DOM without layout or CSS),
// so a persona sees what the app actually renders, as text, and clicks real buttons.
// It never touches the live site: point it at the local servers.
//
//   node buyer-sims/text-browser.mjs                      listens on 127.0.0.1:9333
//   node buyer-sims/browse.mjs <persona> <command> [args] drive it (see browse.mjs)
//
// Apps (override with env vars):
//   APP_URL   the platform app   default http://localhost:8787   (node platform/dev-server.mjs)
//   FUND_URL  Lewis's fund view  default http://127.0.0.1:5174   (built by buyer-sims/serve-fund.mjs)
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { JSDOM, ResourceLoader, CookieJar, VirtualConsole } from "jsdom";

const PORT = Number(process.env.SIM_BROWSER_PORT || 9333);
const APP_URL = process.env.APP_URL || "http://localhost:8787";
const FUND_URL = process.env.FUND_URL || "http://127.0.0.1:5174";
const LOG_DIR = process.env.SIM_LOG_DIR || path.resolve("buyer-sims/out/traces");
fs.mkdirSync(LOG_DIR, { recursive: true });

// Demo logins are public on the sign-in page (school project, invented data).
const LOGINS = {
  company: { email: "info@contoso.com", password: process.env.DEMO_PASSWORD || "demo2026" },
  pe: { email: "demo-pe@demo.tranche.example", password: process.env.DEMO_PASSWORD || "tranche-demo-2026" },
};

// Rewrites full-page navigations in the app scripts so the driver can follow them.
class Loader extends ResourceLoader {
  fetch(url, options) {
    const p = super.fetch(url, options);
    if (!/\.js(\?|$)/.test(url)) return p;
    return p.then((buf) => Buffer.from(buf.toString("utf8").replace(/\blocation\.assign\(/g, "window.__simNavigate(")));
  }
}

const sessions = new Map(); // persona -> { jar, dom, events, history, items }

function stubs(window, s) {
  window.__simNavigate = (to) => { s.pending = new URL(to, window.location.href).href; };
  window.print = () => s.events.push("Opened the print dialog (board packet export).");
  window.scrollTo = () => {};
  window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  window.URL.createObjectURL = () => { s.events.push("Started a file download."); return "blob:sim"; };
  window.URL.revokeObjectURL = () => {};
  Object.defineProperty(window.navigator, "clipboard", { value: { writeText: async () => s.events.push("Copied text to the clipboard.") } });
  // jsdom has no fetch: use Node's, sharing this persona's cookies.
  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === "string" ? input : input.url, window.location.href);
    const headers = { ...(init.headers || {}) };
    const cookie = await s.jar.getCookieString(url.href);
    if (cookie) headers.cookie = cookie;
    if ((init.method || "GET") !== "GET") headers.origin = url.origin;
    const res = await fetch(url, { ...init, headers, redirect: "manual" });
    for (const c of res.headers.getSetCookie?.() || []) await s.jar.setCookie(c, url.href);
    return res;
  };
}

async function settle(window, ms = 3000) {
  // Wait until the page text stops changing (the app renders after its API calls return).
  let last = "", stable = 0;
  const start = Date.now();
  while (Date.now() - start < ms) {
    await new Promise((r) => setTimeout(r, 100));
    const t = window.document.body?.textContent || "";
    stable = t === last ? stable + 1 : 0;
    last = t;
    if (stable >= 4 && t.trim()) return;
  }
}

async function open(s, url) {
  if (s.dom) s.dom.window.close();
  s.pending = null;
  const vc = new VirtualConsole();
  vc.on("jsdomError", (e) => { if (!/Not implemented|Could not parse CSS/.test(e.message)) s.events.push(`Page error: ${e.message.split("\n")[0]}`); });
  s.dom = await JSDOM.fromURL(url, {
    runScripts: "dangerously",
    resources: new Loader(),
    pretendToBeVisual: true,
    cookieJar: s.jar,
    virtualConsole: vc,
    beforeParse: (w) => stubs(w, s),
  });
  await new Promise((r) => (s.dom.window.document.readyState === "complete" ? r() : s.dom.window.addEventListener("load", r)));
  await settle(s.dom.window);
  s.history.push(url);
  await follow(s);
}

async function follow(s) {
  for (let i = 0; i < 3 && s.pending; i++) {
    const to = s.pending;
    s.pending = null;
    await open(s, to);
  }
}

// Readable text with numbered controls, like a screen reader's view of the page.
const BLOCK = new Set(["div", "section", "article", "header", "footer", "main", "nav", "aside", "p", "ul", "ol", "li", "table", "tr", "form", "details", "summary", "figure", "figcaption", "fieldset", "dl", "dt", "dd", "blockquote", "pre", "br", "hr", "h1", "h2", "h3", "h4", "h5", "h6", "label"]);
function render(s) {
  const { document } = s.dom.window;
  const items = [];
  let out = "";
  const hidden = (el) => el.hidden || el.getAttribute("aria-hidden") === "true" || /display:\s*none/.test(el.getAttribute("style") || "");
  const walk = (node) => {
    if (node.nodeType === 3) { out += node.data.replace(/\s+/g, " "); return; }
    if (node.nodeType !== 1) return;
    const el = node;
    const tag = el.tagName.toLowerCase();
    if (["script", "style", "noscript", "template", "head"].includes(tag) || hidden(el)) return;
    if (tag === "details" && !el.open) {
      const sum = el.querySelector("summary");
      if (sum) walk(sum);
      return;
    }
    const interactive = ["a", "button", "input", "select", "textarea", "summary"].includes(tag) || el.getAttribute("role") === "tab";
    if (/^h[1-6]$/.test(tag)) out += `\n\n${"#".repeat(Number(tag[1]))} `;
    else if (BLOCK.has(tag)) out += "\n";
    if (tag === "td" || tag === "th") out += " | ";
    if (interactive) {
      items.push(el);
      const n = items.length;
      if (tag === "input" || tag === "textarea") {
        const label = el.getAttribute("aria-label") || el.getAttribute("placeholder") || el.name || el.type;
        out += ` [${n}: ${el.type || "text"} box "${label}"${el.value ? ` = "${el.value}"` : ""}] `;
        return;
      }
      if (tag === "select") {
        const opts = [...el.options].map((o) => o.textContent.trim()).join(" / ");
        out += ` [${n}: dropdown, now "${el.options[el.selectedIndex]?.textContent.trim() || ""}", options: ${opts}] `;
        return;
      }
      const pressed = el.getAttribute("aria-pressed") === "true" || el.getAttribute("aria-selected") === "true" || el.getAttribute("aria-current") === "page";
      out += ` [${n}${pressed ? ", selected" : ""}: `;
      for (const c of el.childNodes) walk(c);
      out += "] ";
      return;
    }
    if (tag === "img") out += el.alt ? ` (image: ${el.alt}) ` : "";
    for (const c of el.childNodes) walk(c);
    if (BLOCK.has(tag)) out += "\n";
  };
  walk(document.body);
  s.items = items;
  const text = out.replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  s.fullText = text;
  const events = s.events.splice(0);
  return { text, events };
}

function screen(s, from = 0) {
  const { text, events } = render(s);
  const max = 10000;
  const shown = text.slice(from, from + max);
  const rest = text.length - (from + max);
  return [
    `URL: ${s.dom.window.location.href}`,
    events.length ? `EVENTS: ${events.join(" ")}` : "",
    "",
    shown,
    rest > 0 ? `\n…[${rest} more characters: run "more ${from + max}"]` : "",
  ].filter((x) => x !== "").join("\n");
}

function log(persona, cmd, args, result) {
  const line = JSON.stringify({ at: new Date().toISOString(), persona, cmd, args, url: sessions.get(persona)?.dom?.window.location.href, chars: result.length, screen: result });
  fs.appendFileSync(path.join(LOG_DIR, `${persona}.jsonl`), line + "\n");
}

async function run(persona, cmd, args) {
  if (!sessions.has(persona)) sessions.set(persona, { jar: new CookieJar(), dom: null, events: [], history: [], items: [] });
  const s = sessions.get(persona);
  const need = () => { if (!s.dom) throw new Error('No page open yet. Start with "login company", "login pe" or "fund".'); };
  switch (cmd) {
    case "login": {
      const who = LOGINS[args[0]];
      if (!who) throw new Error('login takes "company" or "pe"');
      const res = await fetch(`${APP_URL}/api/login`, { method: "POST", headers: { "content-type": "application/json", origin: APP_URL }, body: JSON.stringify(who) });
      if (!res.ok) throw new Error(`login failed: ${res.status}`);
      for (const c of res.headers.getSetCookie()) await s.jar.setCookie(c, APP_URL);
      await open(s, `${APP_URL}/`);
      return screen(s);
    }
    case "fund":
      await open(s, `${FUND_URL}/${args[0] ? `#/${args[0]}` : ""}`);
      return screen(s);
    case "open":
      await open(s, new URL(args[0], s.dom?.window.location.href || APP_URL).href);
      return screen(s);
    case "look":
      need();
      return screen(s);
    case "more":
      need();
      return screen(s, Number(args[0] || 10000));
    case "click": {
      need();
      const el = s.items[Number(args[0]) - 1];
      if (!el) throw new Error(`No control numbered ${args[0]} on this screen.`);
      const href = el.tagName === "A" ? el.getAttribute("href") : null;
      if (href && !href.startsWith("#") && !href.startsWith("javascript")) {
        await open(s, new URL(href, s.dom.window.location.href).href);
        return screen(s);
      }
      if (el.tagName === "SUMMARY") el.parentElement.open = !el.parentElement.open;
      else el.click();
      await settle(s.dom.window, 2000);
      await follow(s);
      return screen(s);
    }
    case "type": {
      need();
      const el = s.items[Number(args[0]) - 1];
      if (!el) throw new Error(`No control numbered ${args[0]}.`);
      const { window } = s.dom;
      const proto = el.tagName === "TEXTAREA" ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype;
      Object.getOwnPropertyDescriptor(proto, "value").set.call(el, args.slice(1).join(" "));
      el.dispatchEvent(new window.Event("input", { bubbles: true }));
      el.dispatchEvent(new window.Event("change", { bubbles: true }));
      await settle(window, 1000);
      return screen(s);
    }
    case "select": {
      need();
      const el = s.items[Number(args[0]) - 1];
      const want = args.slice(1).join(" ").toLowerCase();
      const opt = [...(el?.options || [])].find((o) => o.textContent.trim().toLowerCase() === want);
      if (!opt) throw new Error(`No option "${args.slice(1).join(" ")}" in control ${args[0]}.`);
      const { window } = s.dom;
      Object.getOwnPropertyDescriptor(window.HTMLSelectElement.prototype, "value").set.call(el, opt.value);
      el.dispatchEvent(new window.Event("change", { bubbles: true }));
      await settle(window, 2000);
      return screen(s);
    }
    case "back": {
      need();
      s.history.pop();
      const prev = s.history.pop();
      if (!prev) throw new Error("Nothing to go back to.");
      await open(s, prev);
      return screen(s);
    }
    case "find": {
      need();
      const q = args.join(" ").toLowerCase();
      const lines = render(s).text.split("\n").filter((l) => l.toLowerCase().includes(q));
      return lines.length ? lines.slice(0, 30).join("\n") : `"${args.join(" ")}" is not on this screen.`;
    }
    default:
      throw new Error(`Unknown command "${cmd}".`);
  }
}

http
  .createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", async () => {
      let persona = "?", cmd = "?", args = [];
      try {
        ({ session: persona, cmd, args = [] } = JSON.parse(body || "{}"));
        if (cmd === "quit") { res.end("bye"); process.exit(0); }
        const out = await run(persona, cmd, args);
        log(persona, cmd, args, out);
        res.end(out);
      } catch (e) {
        res.statusCode = 500;
        const msg = `ERROR: ${String(e.message).split("\n")[0]}`;
        log(persona, cmd, args, msg);
        res.end(msg);
      }
    });
  })
  .listen(PORT, "127.0.0.1", () => console.log(`text browser on 127.0.0.1:${PORT} (app ${APP_URL}, fund ${FUND_URL})`));
