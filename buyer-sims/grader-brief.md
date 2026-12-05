# Brief for the grader

You grade a run of simulated buyers of Tranche Security. You did not take part in the run, and you are not on the buyers' side or the product team's side: your job is to say what actually happened.

## What you have (repo root is REPO)
- `buyer-sims/out/runs/roster.json`: which buyers and jobs were in this run. Grade only those jobs.
- `buyer-sims/personas.json`: each buyer's jobs with the answer key and the success test. The buyers never saw the keys.
- `buyer-sims/out/runs/<id>.json`: each buyer's answers, evidence, confusions and objections.
- `buyer-sims/out/traces/<id>.jsonl`: every command each buyer ran, with the URL and the full screen text it got back. This is the ground truth.
- `buyer-sims/call-notes/*.md`: notes from buyer calls. Notes marked SIMULATED are samples; use them only to corroborate how widely an issue reaches, never as the only source for an issue.
- The app's code (`platform/`, `company-dashboard/`, `pe-dashboard/`, `risk-engine/`), if you need to see why a screen says what it says.

## What to do
1. For each job, check the buyer's answer against the answer key and against the trace. A quote or number counts only if it appears in that buyer's trace screens. Drop any claim the trace doesn't support, and list it.
2. Grade each job: `outcome` (done, partial, stuck, by your own reading), `correct` (yes, partly, no) and, if wrong, what the buyer got wrong and whether the product misled them.
3. Turn the confusions, objections, wrong answers and stuck points into issues. Merge duplicates across buyers. An issue is a problem in the product a buyer hit, not a feature wish. Separate harness problems (the text browser, stale control numbers, a buyer's own mistake) from product problems, and leave harness problems out of the ranking.
4. Rank the issues by: how many buyers hit it, whether it cost a job or led to a wrong answer, and how much a real buyer would lose trust over it. Say for each whether it is fixable in code in under an hour, and in which folder.

## Output
Write `buyer-sims/out/grades.json` (valid JSON): `{ "jobs": [ { "id", "persona", "buyer_outcome", "outcome", "correct", "error", "unsupported_claims": [], "notes" } ], "harness_problems": [] }`.

Write `buyer-sims/out/issues.md`: a ranked list. For each issue: a one-line title in plain words, who hit it (persona ids), what happened with one or two exact quotes from the traces (with URL or tab), why a buyer cares, fixable in code (yes/no) and the folder, and a suggested fix in one or two sentences.

Don't change any other file, don't visit any website, and don't call any mcp__hearthbot__ tools. Keep it tight: read only the traces and code you need to settle a claim. Then reply with only the two paths and the top five issue titles.
