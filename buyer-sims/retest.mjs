// Deterministic re-test: replays each check's steps in the text browser and confirms the
// screen says what it should. No model, no API key, so it can run on every merge.
//
//   node buyer-sims/retest.mjs                 run every check in checks.json
//   node buyer-sims/retest.mjs --fix F1        run one fix's checks
//
// Needs the local servers up (see README). Writes out/scorecard.json and out/scorecard.md.
// Exit code 1 when any check fails, so CI marks the merge red.
//
// A step is a text-browser command, e.g. ["login","company"] or ["click","Plan and targets"].
// "click" with a label (not a number) picks the control whose label contains that text.
import fs from "node:fs";
import path from "node:path";

const HERE = path.dirname(new URL(import.meta.url).pathname);
const PORT = process.env.SIM_BROWSER_PORT || 9333;
const only = process.argv.includes("--fix") ? process.argv[process.argv.indexOf("--fix") + 1] : null;
const spec = JSON.parse(fs.readFileSync(path.join(HERE, "checks.json"), "utf8"));
const checks = spec.checks.filter((c) => !only || c.fix === only);
// A fix check only counts against the run once its fix is marked shipped.
const enforced = (c) => c.kind !== "fix" || spec.fixes?.[c.fix]?.status === "shipped";

async function send(session, cmd, args) {
  const res = await fetch(`http://127.0.0.1:${PORT}/`, { method: "POST", body: JSON.stringify({ session, cmd, args }) });
  return { ok: res.ok, text: await res.text() };
}

function pick(screen, label) {
  const items = [...screen.matchAll(/\[(\d+): ([^\]]*)\]/g)].map((m) => ({ n: m[1], label: m[2].trim().toLowerCase() }));
  const want = label.toLowerCase();
  const hit = items.find((i) => i.label === want) || items.find((i) => i.label.includes(want));
  if (!hit) throw new Error(`no control labeled "${label}"`);
  return hit.n;
}

async function fullText(session, first) {
  let text = first, m;
  while ((m = text.match(/more (\d+)\s*$/))) {
    const next = await send(session, "more", [m[1]]);
    text = text.replace(/more \d+\s*$/, "") + next.text;
    if (!next.ok) break;
  }
  return text;
}

const results = [];
for (const c of checks) {
  const session = `retest-${c.id}-${Date.now()}`;
  let screen = "", error = null;
  try {
    for (const [cmd, ...args] of c.steps) {
      const a = cmd === "click" && !/^\d+$/.test(args[0]) ? [pick(screen, args[0])] : args;
      const r = await send(session, cmd, a);
      if (!r.ok) throw new Error(r.text);
      screen = await fullText(session, r.text);
    }
  } catch (e) { error = String(e.message).split("\n")[0]; }
  const low = screen.toLowerCase();
  const missing = error ? [] : (c.expect || []).filter((t) => !low.includes(t.toLowerCase()));
  const present = error ? [] : (c.reject || []).filter((t) => low.includes(t.toLowerCase()));
  const pass = !error && !missing.length && !present.length;
  const status = pass ? "pass" : enforced(c) ? "FAIL" : "pending";
  results.push({ id: c.id, fix: c.fix || null, kind: c.kind, what: c.what, pass, status, error, missing, present });
  console.log(`${status.toUpperCase().padEnd(7)}  ${c.id}  ${c.what}${error ? `  (error: ${error})` : ""}${missing.length ? `  missing: ${missing.join(" | ")}` : ""}${present.length ? `  still shows: ${present.join(" | ")}` : ""}`);
}

const out = path.join(HERE, "out");
fs.mkdirSync(out, { recursive: true });
const failed = results.filter((r) => r.status === "FAIL");
const pending = results.filter((r) => r.status === "pending");
const when = new Date().toISOString();
fs.writeFileSync(path.join(out, "scorecard.json"), JSON.stringify({ when, results }, null, 2));
const md = [
  `# Buyer re-test scorecard (${when})`,
  "",
  (failed.length ? `${failed.length} of ${results.length} checks FAILED.` : `No failures.`) + (pending.length ? ` ${pending.length} checks wait on fixes not yet shipped.` : ""),
  "",
  "| Check | Fix | Kind | Result | Detail |",
  "|---|---|---|---|---|",
  ...results.map((r) => `| ${r.what} | ${r.fix || ""} | ${r.kind} | ${r.status} | ${r.error || [...r.missing.map((m) => `missing "${m}"`), ...r.present.map((p) => `still shows "${p}"`)].join("; ")} |`),
].join("\n");
fs.writeFileSync(path.join(out, "scorecard.md"), md + "\n");
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + "\n");
process.exit(failed.length ? 1 : 0);
