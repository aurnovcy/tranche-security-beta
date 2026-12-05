// Writes one persona card per buyer to out/runs/<id>.card.json: who they are and their jobs,
// without the answer keys (only the grader sees those). Run from the repo root.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const spec = JSON.parse(readFileSync("buyer-sims/personas.json", "utf8"));
mkdirSync("buyer-sims/out/runs", { recursive: true });
for (const p of spec.personas) {
  const persona = { ...p, jobs: p.jobs.map(({ answer_key, success, ...job }) => job) };
  writeFileSync(`buyer-sims/out/runs/${p.id}.card.json`, JSON.stringify({ shared_rules: spec.shared_rules, apps: spec.apps, persona }, null, 1));
}
console.log(`cards: ${spec.personas.map((p) => p.id).join(", ")}`);
