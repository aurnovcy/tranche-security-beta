// What the landing page will say differently after this change: renders the page at a base commit and at the current
// checkout, and lists the sentences that were added or removed, as Markdown. CI writes it to the job summary, so the
// reviewer sees the page's changes next to the product's.
//
// Run:  node platform/landing/changes.mjs <base-commit>      (after node platform/build.mjs has built this checkout)

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT } from "../../risk-engine/src/assess.mjs";

const ENTITIES = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };

/** The page's visible text, one block (heading, paragraph, list item, figure) per line. */
export function pageLines(html) {
  const body = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, "");
  return body
    .replace(/<\/(p|li|h[1-6]|figcaption|div|title|label|option|button|a)>/g, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[#\w]+;/g, (e) => ENTITIES[e] ?? e)
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean);
}

export function changes(before, after) {
  const a = new Set(before), b = new Set(after);
  return { removed: before.filter((l) => !b.has(l)), added: after.filter((l) => !a.has(l)) };
}

function renderAt(commit) {
  const dir = mkdtempSync(join(tmpdir(), "landing-base-"));
  try {
    execFileSync("git", ["worktree", "add", "--detach", dir, commit], { cwd: ROOT, stdio: "ignore" });
    if (!existsSync(join(dir, "platform", "landing", "render.mjs"))) return null;
    execFileSync(process.execPath, ["--input-type=module", "-e", "const m = await import('./platform/build.mjs'); m.build();"], { cwd: dir, stdio: "ignore" });
    return readFileSync(join(dir, "platform", "dist", "landing.html"), "utf8");
  } finally {
    try { execFileSync("git", ["worktree", "remove", "--force", dir], { cwd: ROOT, stdio: "ignore" }); } catch { rmSync(dir, { recursive: true, force: true }); }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const base = process.argv[2];
  const out = ["### What the landing page will say differently", ""];
  const now = readFileSync(join(ROOT, "platform", "dist", "landing.html"), "utf8");
  let before = null;
  try {
    before = base && !/^0+$/.test(base) ? renderAt(base) : null;
  } catch (err) {
    out.push(`Could not render the page at the base commit (${String(err.message).split("\n")[0]}).`);
  }
  if (before === null) {
    out.push("No landing page at the base commit to compare with, so every line is new.");
  } else {
    const { removed, added } = changes(pageLines(before), pageLines(now));
    if (!removed.length && !added.length) out.push("No change to what the landing page says.");
    if (removed.length) out.push("**No longer on the page:**", ...removed.map((l) => `- ${l}`), "");
    if (added.length) out.push("**New on the page:**", ...added.map((l) => `- ${l}`));
  }
  console.log(out.join("\n"));
}
