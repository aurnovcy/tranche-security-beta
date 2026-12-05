// Layer 2 of the self-updating landing page. After a product push to main, Claude reads what changed and edits the
// landing copy so the page keeps telling the truth about the product, small changes included. The workflow
// (.github/workflows/landing-update.yml) then commits the edits to the "landing-update" branch and opens or updates
// one "Landing page update" pull request. Nothing here merges: June's merge of that PR is the approval.
//
// The chain of judgment, as run here:
//   1 Detect     the push's commit messages and diff (lockfiles, built output and demo data left out), the page's
//                current copy, the facts the page reads from the product, and the drift check's inventory.
//   2 Classify   a cheap model (Haiku) sorts the change into the 14 change types.
//   3 Visible?   if no buyer would see, do, get or believe anything different, stop here. No page change.
//   4-6 Map, decide, prioritize   a stronger model (Sonnet) decides what the page should say, false claims first.
//   7 Verify     its edits are applied, the page is rendered, the tests and the drift check run. One repair round.
//   8 Approve    the workflow opens or updates the PR; June merges it with one click or comments to change it.
//
// Claude edits only two files: landing.template.html (the page's words and sections) and copy.mjs (tab notes,
// positioning, coverage). Figures always come from the product through {{placeholders}}, never typed in.
//
// Run:  node platform/landing/update/run.mjs <base-sha> <head-sha> <out-dir>
//   Needs ANTHROPIC_API_KEY. LANDING_UPDATE_FAKE=<dir> reads triage.json and write.json (and write-2.json for the
//   repair round) from that directory instead of calling the API, for tests.
//   Writes <out-dir>/result.json, plus commit-message.txt and pr-section.md when the page changed.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = fileURLToPath(new URL(".", import.meta.url));
const ROOT = resolve(HERE, "..", "..", "..");
const LANDING = resolve(HERE, "..");
export const EDITABLE = { "landing.template.html": join(LANDING, "landing.template.html"), "copy.mjs": join(LANDING, "copy.mjs") };

// Cheap where quality holds: Haiku only sorts the change; Sonnet writes the copy. Either can be overridden.
export const MODELS = {
  triage: process.env.LANDING_TRIAGE_MODEL || "claude-haiku-5-5",
  writer: process.env.LANDING_WRITER_MODEL || "claude-sonnet-5-5",
};
// Dollars per million tokens (input, output), for the cost line on the PR.
const PRICES = { "claude-haiku-5-5": [0.1, 0.5], "claude-sonnet-5-5": [2, 10], "claude-opus-5-5": [4, 20] };
// Input caps keep each run cheap: the diff is cut at this many characters (about 15,000 tokens) and the file list kept.
export const DIFF_CHARS = 60_000;
const TRIAGE_DIFF_CHARS = 24_000;
// Left out of the diff Claude reads (still listed in the file summary). Demo data reaches the page as facts.
const NOT_READ = [":(exclude)**/package-lock.json", ":(exclude)**/dist/**", ":(exclude)platform/landing/**", ":(exclude)risk-engine/out/**",
  ":(exclude)*.png", ":(exclude)*.jpg", ":(exclude)*.svg", ":(exclude)*.ico", ":(exclude)*.woff2", ":(exclude)*.generated.mjs",
  // The simulated buyers and agent definitions are team tooling, not the product.
  ":(exclude)buyer-sims/**", ":(exclude).claude/**"];

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

/** Step 1: what the push changed. */
export function gatherChange(base, head) {
  const range = base && !/^0+$/.test(base) ? `${base}..${head}` : `${head}~1..${head}`;
  const log = git("log", "--no-merges", "--format=- %s%n%b", range).replace(/\n{2,}/g, "\n").trim();
  const stat = git("diff", "--stat=120", range.replace("..", "..."), "--").trim();
  const full = git("diff", "--unified=2", range.replace("..", "..."), "--", ".", ...NOT_READ);
  return { range, log, stat, diff: full.slice(0, DIFF_CHARS), truncated: full.length > DIFF_CHARS, diffChars: full.length };
}

export function readEditable() {
  return Object.fromEntries(Object.entries(EDITABLE).map(([name, path]) => [name, readFileSync(path, "utf8")]));
}

/** Applies Claude's find-and-replace edits. Each find must occur exactly once in its file, so an edit can't land twice. */
export function applyEdits(files, edits) {
  const out = { ...files };
  const errors = [];
  for (const [i, e] of edits.entries()) {
    if (!(e.file in out)) { errors.push(`Edit ${i + 1}: ${e.file} is not a file you may edit.`); continue; }
    const n = out[e.file].split(e.find).length - 1;
    if (!e.find || n !== 1) { errors.push(`Edit ${i + 1} (${e.file}): the text to find occurs ${n} times; it must occur exactly once. Quote more of the surrounding text.`); continue; }
    out[e.file] = out[e.file].replace(e.find, () => e.replace);
  }
  return { files: out, errors };
}

/** Step 7: render the page, run the tests and the drift check. Returns the failures, empty if it all passes. */
export function verify() {
  const failures = [];
  const run = (label, cmd, args, cwd) => {
    try { execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: "pipe", maxBuffer: 64 * 1024 * 1024 }); }
    catch (err) { failures.push(`${label} failed:\n${String((err.stdout || "") + (err.stderr || "")).split("\n").filter((l) => /^\s*not ok|Error|✖|^\s*- |expected|actual|Drift/.test(l)).slice(0, 40).join("\n")}`); }
  };
  run("Rendering the page", process.execPath, [join(LANDING, "render.mjs")], ROOT);
  run("The tests", "npm", ["test", "--silent"], join(ROOT, "platform"));
  run("The drift check", process.execPath, [join(LANDING, "drift.mjs")], ROOT);
  return failures;
}

async function context() {
  // The facts read the product's generated demo data, so build the site first (the landing page and Worker data).
  const { build } = await import("../../build.mjs");
  build();
  const { landingFacts } = await import("../facts.mjs");
  const { driftReport } = await import("../drift.mjs");
  const facts = landingFacts();
  const drift = driftReport();
  return {
    facts,
    inventory: drift.rows.map((r) => `- ${r.where} "${r.label}" (${r.key}): ${r.section}`).join("\n"),
    driftProblems: drift.problems,
  };
}

// ---- Prompts. Stable text first, so a later run could cache it; the push's own material comes last. ----

const PRODUCT = `Tranche Security (tranchesecurity.com) sells cyber resilience and quantum readiness to software-focused private equity funds and their portfolio companies. A fund sees resilience across its companies; each company gets a dossier with a score, a plan and evidence. The public landing page must always tell the truth about the product and sell it well.`;

const TYPES = `1 Positioning or pivot. 2 New capability or view. 3 Removed or changed capability. 4 Workflow change (onboarding, sign-up). 5 Renamed terms. 6 Method or scoring model. 7 Integrations and data sources. 8 Audience views (fund vs company). 9 Access or availability. 10 Trust and security. 11 Look and brand. 12 Demo data and numbers. 13 Time passing (deadlines). 14 Internal only (refactors, tests, infra, docs for developers).`;

const TRIAGE_SYSTEM = `${PRODUCT}

You sort one push to the product's main branch. Classify it into the change types below, then apply the customer-visible test: does it change what a buyer sees, can do, gets or should believe? A small visible change counts (a renamed tab, a new field in a view, a changed step in onboarding). Pure refactors, tests, build and CI changes, and developer docs do not. Demo-data or number changes (type 12) reach the page automatically, so they alone are not customer-visible for this purpose.

Change types: ${TYPES}`;

const TRIAGE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["customer_visible", "change_types", "summary", "reason"],
  properties: {
    customer_visible: { type: "boolean" },
    change_types: { type: "array", items: { type: "integer" } },
    summary: { type: "string", description: "One sentence: what changed for a buyer, or that nothing did." },
    reason: { type: "string", description: "One sentence on why it is or isn't customer-visible." },
  },
};

const WRITER_SYSTEM = `${PRODUCT}

A push to the product just changed something a buyer would notice. Update the landing page so it stays current and true, then hand it to June, who approves the pull request with one click. Every customer-visible change gets a page update, small ones included.

How to decide:
- Map the change to the page: the hero (top), the risk-score-versus-resilience comparison (proof), the three outcome cards (outcomes), one feature section per product screen (fund-plan, deadlines, ic-page, company-view, quantum), the funds and companies lists (funds, companies), the four-step strip and what the product reads (how, trust), and the request form (access). Each is a <section id="..."> in landing.template.html.
- Keep the page a product page: short headlines, one line of copy per block, no long paragraphs. A new capability gets a card, a list line or a feature section, not prose. Screenshots (shot-*.jpg) are not yours to change; if one no longer matches the product, say so in flags_for_june.
- Decide the action: auto-update (already handled by placeholders), rewrite, add to a section, add a section for a substantial new capability, or remove a claim.
- A claim the product no longer backs comes off first. A false page is worse than a stale one.
- Positioning or a pivot (type 1): draft the change, and also put it in flags_for_june, because positioning is decided with the team.
- Every item in the inventory needs a decision in copy.mjs: a COVERAGE entry (a section id or "not marketed") for views, a TAB_NOTES line for company dossier tabs. Remove entries for things that are gone.
- Renamed terms: sweep the whole page so the wording matches the product.

How to write:
- Plain, precise, confident sentences in the house style: short, concrete, no hype, no exclamation marks, no dashes as punctuation. Say what the buyer can see or do.
- Figures come only from the product through placeholders. Use {{name}} for a fact from the facts JSON (dot paths, HTML-escaped) and never type a number the product provides. Only use placeholders whose path exists in the facts JSON or that the template already uses. {{{triple}}} blocks are built in code; keep them where they are.
- Never invent customers, results, certifications, integrations or dates. Claim only what the diff, the facts or the current page shows.
- Keep the page's structure, classes and ids. New markup copies the patterns already in the template.

How to answer: edits are exact find-and-replace pairs. "find" must be copied exactly from the current file and occur exactly once in it (quote enough surrounding text). Change only landing.template.html and copy.mjs. If nothing on the page needs to change after all, return action "none" with the reason in summary.`;

const WRITER_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["action", "summary", "change_types", "edits", "flags_for_june", "claims_checked"],
  properties: {
    action: { type: "string", enum: ["update", "none"] },
    summary: { type: "string", description: "One or two sentences for June: what the page now says differently and why." },
    change_types: { type: "array", items: { type: "integer" } },
    edits: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["file", "find", "replace", "why"],
        properties: {
          file: { type: "string", enum: Object.keys(EDITABLE) },
          find: { type: "string" },
          replace: { type: "string" },
          why: { type: "string", description: "A few words: which product change this edit reflects." },
        },
      },
    },
    flags_for_june: { type: "array", items: { type: "string" }, description: "Only decisions she or the team must make (positioning, a claim you could not verify). Empty if none." },
    claims_checked: { type: "array", items: { type: "string" }, description: "Each new or changed claim, with the file or fact that backs it." },
  },
};

function triagePrompt(change, ctx) {
  return `Commit messages:\n${change.log || "(none)"}\n\nFiles changed:\n${change.stat}\n\nDiff${change.truncated || change.diff.length > TRIAGE_DIFF_CHARS ? " (cut short)" : ""}:\n${change.diff.slice(0, TRIAGE_DIFF_CHARS)}\n\nWhat the live site shows now (drift inventory):\n${ctx.inventory}`;
}

function writerPrompt(change, ctx, files, triage) {
  return [
    `<current_file name="landing.template.html">\n${files["landing.template.html"]}\n</current_file>`,
    `<current_file name="copy.mjs">\n${files["copy.mjs"]}\n</current_file>`,
    `<facts>\n${JSON.stringify(ctx.facts, null, 1)}\n</facts>`,
    `<inventory>\nEverything the live site shows, from the code, and the page section that covers it:\n${ctx.inventory}\n</inventory>`,
    ctx.driftProblems.length ? `<drift>\nThe drift check flags these, and must pass after your edits:\n${ctx.driftProblems.map((p) => `- ${p}`).join("\n")}\n</drift>` : "",
    `<push>\nFirst read: ${triage.summary} (types ${triage.change_types.join(", ") || "?"})\n\nCommit messages:\n${change.log || "(none)"}\n\nFiles changed:\n${change.stat}\n\nDiff${change.truncated ? ` (cut at ${DIFF_CHARS} of ${change.diffChars} characters)` : ""}:\n${change.diff}\n</push>`,
    "Update the landing page for this push.",
  ].filter(Boolean).join("\n\n");
}

// ---- Calling Claude ----

let client;
const usage = [];

async function ask(step, { model, system, messages, schema, effort, maxTokens }) {
  const fake = process.env.LANDING_UPDATE_FAKE;
  if (fake) {
    const n = usage.filter((u) => u.step === step).length;
    const file = join(fake, n ? `${step}-${n + 1}.json` : `${step}.json`);
    usage.push({ step, model, input: 0, output: 0 });
    return { parsed: JSON.parse(readFileSync(file, "utf8")), content: [{ type: "text", text: readFileSync(file, "utf8") }] };
  }
  if (!client) {
    const { default: Anthropic } = await import("@anthropic-ai/sdk");
    client = new Anthropic();
  }
  const params = {
    model,
    max_tokens: maxTokens,
    system,
    messages,
    output_config: { effort, format: { type: "json_schema", schema } },
  };
  // Sonnet 5.5 can decline a request on a safety classifier; "default" fallbacks re-run it on a suitable model.
  const response = model === "claude-sonnet-5-5"
    ? await client.beta.messages.create({ ...params, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" })
    : await client.messages.create(params);
  usage.push({ step, model: response.model, input: response.usage.input_tokens + (response.usage.cache_read_input_tokens ?? 0) + (response.usage.cache_creation_input_tokens ?? 0), output: response.usage.output_tokens });
  if (response.stop_reason === "refusal") throw new Error(`${step}: the model declined (${response.stop_details?.category ?? "no category"}).`);
  if (response.stop_reason === "max_tokens") throw new Error(`${step}: the answer hit the ${maxTokens}-token cap.`);
  const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
  return { parsed: JSON.parse(text), content: response.content };
}

export function cost(entries = usage) {
  let dollars = 0;
  for (const u of entries) {
    const [i, o] = PRICES[u.model] ?? PRICES["claude-opus-5-5"];
    dollars += (u.input * i + u.output * o) / 1e6;
  }
  return { dollars, input: entries.reduce((s, u) => s + u.input, 0), output: entries.reduce((s, u) => s + u.output, 0) };
}

// ---- The run ----

export async function run(base, head, outDir) {
  mkdirSync(outDir, { recursive: true });
  const done = (result) => {
    const c = cost();
    const full = { ...result, base, head, cost: `$${c.dollars.toFixed(3)} (${c.input} input and ${c.output} output tokens)`, models: [...new Set(usage.map((u) => u.model))] };
    writeFileSync(join(outDir, "result.json"), JSON.stringify(full, null, 2));
    return full;
  };

  const change = gatherChange(base, head);
  const ctx = await context();
  const original = readEditable();

  // Steps 2 and 3. A drift problem means the live site shows something the page has no decision on, so it always
  // goes to the writer.
  const triage = (await ask("triage", { model: MODELS.triage, system: TRIAGE_SYSTEM, messages: [{ role: "user", content: triagePrompt(change, ctx) }], schema: TRIAGE_SCHEMA, effort: "low", maxTokens: 4000 })).parsed;
  if (!triage.customer_visible && !ctx.driftProblems.length) return done({ changed: false, triage });

  // Steps 4 to 7, with one repair round if the edits don't apply or the checks fail.
  const messages = [{ role: "user", content: writerPrompt(change, ctx, original, triage) }];
  let answer, failures = [];
  for (let round = 1; round <= 2; round++) {
    const reply = await ask("write", { model: MODELS.writer, system: WRITER_SYSTEM, messages, schema: WRITER_SCHEMA, effort: "medium", maxTokens: 16000 });
    answer = reply.parsed;
    if (answer.action === "none" || !answer.edits.length) {
      for (const [name, text] of Object.entries(original)) writeFileSync(EDITABLE[name], text);
      return done({ changed: false, triage, writer: answer });
    }
    const { files, errors } = applyEdits(original, answer.edits);
    for (const [name, text] of Object.entries(files)) writeFileSync(EDITABLE[name], text);
    failures = errors.length ? errors : verify();
    if (!failures.length) break;
    messages.push({ role: "assistant", content: reply.content }, { role: "user", content: `Your edits were not applied, because:\n${failures.join("\n\n")}\n\nAnswer again with the complete set of edits against the original files.` });
  }
  if (failures.length) {
    for (const [name, text] of Object.entries(original)) writeFileSync(EDITABLE[name], text);
    return done({ changed: false, failed: true, failures, triage, writer: answer });
  }

  // The last good page becomes the deploy fallback.
  execFileSync(process.execPath, [join(LANDING, "render.mjs"), "--snapshot"], { cwd: ROOT, stdio: "ignore" });
  const short = head.slice(0, 7);
  writeFileSync(join(outDir, "commit-message.txt"), `Landing page: ${answer.summary.split(/(?<=\.)\s/)[0].replace(/\.$/, "")} (${short})\n\n${answer.summary}\n`);
  writeFileSync(join(outDir, "pr-section.md"), prSection(answer, triage, change, head));
  return done({ changed: true, triage, writer: answer });
}

function prSection(answer, triage, change, head) {
  const lines = [`### ${head.slice(0, 7)}: ${triage.summary}`, "", answer.summary, ""];
  if (answer.flags_for_june.length) lines.push("**For June to decide:**", ...answer.flags_for_june.map((f) => `- ${f}`), "");
  lines.push("<details><summary>Edits and the claims behind them</summary>", "", ...answer.edits.map((e) => `- \`${e.file}\`: ${e.why}`), "", ...answer.claims_checked.map((c) => `- ${c}`), "", "</details>", "");
  const c = cost();
  lines.push(`<sub>Change types ${answer.change_types.join(", ")}. Models: ${[...new Set(usage.map((u) => u.model))].join(", ")}. Cost of this run: about $${c.dollars.toFixed(2)}.${change.truncated ? " The diff was cut short for cost." : ""}</sub>`, "");
  return lines.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [base, head, out] = process.argv.slice(2);
  if (!head || !out) { console.error("Usage: node platform/landing/update/run.mjs <base-sha> <head-sha> <out-dir>"); process.exit(2); }
  const result = await run(base, head, resolve(out));
  console.log(JSON.stringify({ changed: result.changed, failed: result.failed ?? false, summary: result.writer?.summary ?? result.triage.summary, cost: result.cost }, null, 2));
  if (result.failed) process.exitCode = 1;
}
