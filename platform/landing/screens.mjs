// Screenshots for the landing page, taken from the real app running locally with its demo data.
//
//   node platform/dev-server.mjs &                    (the app on :8787)
//   node platform/landing/screens.mjs product <dir>   the product screens the landing page shows (signed in to the demo)
//   node platform/landing/screens.mjs landing <dir>   the landing page itself: every section at phone width, and the
//                                                     desktop hero, for review before a landing change merges
//
// Needs Playwright with Chromium (npx playwright install chromium). CI runs both modes on every landing pull request
// (.github/workflows/landing-screens.yml) and keeps the pictures as a build artifact.
import { mkdirSync } from "node:fs";
import { join } from "node:path";

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
const BASE = process.env.APP_URL || "http://localhost:8787";
const [mode, out = "screens"] = process.argv.slice(2);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const settle = (page, ms = 1200) => page.waitForLoadState("networkidle").then(() => page.waitForTimeout(ms));

async function signIn(email, password, viewport = { width: 1440, height: 900 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/login`);
  await page.fill("input[name=email]", email);
  await page.fill("input[name=password]", password);
  await page.locator("form button[type=submit]").first().click();
  await settle(page, 2000);
  // Close the first-run guide if it opens.
  for (const label of ["Skip", "Close", "Got it", "Dismiss", "Skip the guide"]) {
    const b = page.getByRole("button", { name: label, exact: true });
    if (await b.count()) { await b.first().click().catch(() => {}); await page.waitForTimeout(300); }
  }
  return page;
}

const shot = (page, name, fullPage = false) => page.screenshot({ path: join(out, `${name}.jpg`), type: "jpeg", quality: 82, fullPage });

if (mode === "product") {
  const fund = await signIn("demo-pe@demo.tranche.example", "tranche-demo-2026");
  await shot(fund, "app-portfolio");
  for (const view of ["overview", "plan", "deadlines", "ic", "breach"]) {
    await fund.goto(`${BASE}/fund/#/${view}`);
    await settle(fund);
    await shot(fund, `fund-${view}`);
    await shot(fund, `fund-${view}-full`, true);
  }
  const co = await signIn("info@contoso.com", "demo2026");
  await shot(co, "company-home");
  for (const tab of ["Resilience brief", "Plan and targets", "Runway", "Breach drill", "Quantum Readiness"]) {
    const t = co.getByRole("tab", { name: tab }).or(co.getByRole("button", { name: tab, exact: true }));
    if (!(await t.count())) { console.warn(`No tab named ${tab}`); continue; }
    await t.first().click();
    await settle(co);
    const name = `company-${tab.toLowerCase().replace(/\W+/g, "-")}`;
    await shot(co, name);
    await shot(co, `${name}-full`, true);
  }
} else if (mode === "landing") {
  const phone = await (await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })).newPage();
  await phone.goto(`${BASE}/`);
  await settle(phone);
  const wide = await phone.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  if (wide) console.warn("The landing page scrolls sideways at 390px.");
  await phone.screenshot({ path: join(out, "phone-full.jpg"), type: "jpeg", quality: 80, fullPage: true });
  const parts = await phone.$$eval("body > header, main > header, section, footer", (els) => els.map((e, i) => e.id || `${e.tagName.toLowerCase()}-${i}`));
  const els = await phone.$$("body > header, main > header, section, footer");
  for (let i = 0; i < els.length; i++) await els[i].screenshot({ path: join(out, `phone-${String(i + 1).padStart(2, "0")}-${parts[i]}.jpg`), type: "jpeg", quality: 82 });
  const desk = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 })).newPage();
  await desk.goto(`${BASE}/`);
  await settle(desk);
  await desk.screenshot({ path: join(out, "desktop-hero.jpg"), type: "jpeg", quality: 82 });
  await desk.screenshot({ path: join(out, "desktop-full.jpg"), type: "jpeg", quality: 70, fullPage: true });
  if (wide) process.exitCode = 1;
} else {
  console.error("Usage: node platform/landing/screens.mjs product|landing <dir>");
  process.exitCode = 2;
}
await browser.close();
