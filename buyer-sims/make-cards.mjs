// Writes one persona card per buyer to out/runs/<id>.card.json: who they are and their jobs,
// without the answer keys (only the grader sees those), plus out/runs/roster.json listing the
// buyers and jobs in this run. Run from the repo root.
//   node buyer-sims/make-cards.mjs            demo run: the three buyers and jobs in personas.json "demo"
//   node buyer-sims/make-cards.mjs --full     all five buyers, all their jobs
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const spec = JSON.parse(readFileSync("buyer-sims/personas.json", "utf8"));
const full = process.argv.includes("--full");
const keep = (job) => full || spec.demo.jobs.includes(job.id);
mkdirSync("buyer-sims/out/runs", { recursive: true });
const roster = [];
for (const p of spec.personas) {
  const jobs = p.jobs.filter(keep).map(({ answer_key, success, ...job }) => job);
  if (!jobs.length) continue;
  writeFileSync(`buyer-sims/out/runs/${p.id}.card.json`, JSON.stringify({ shared_rules: spec.shared_rules, apps: spec.apps, persona: { ...p, jobs } }, null, 1));
  roster.push({ persona: p.id, jobs: jobs.map((j) => j.id) });
}
writeFileSync("buyer-sims/out/runs/roster.json", JSON.stringify({ mode: full ? "full" : "demo", roster }, null, 1));
console.log(`${full ? "full" : "demo"} run: ${roster.map((r) => `${r.persona} (${r.jobs.join(", ")})`).join("; ")}`);
