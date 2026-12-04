# Simulated buyers

Five simulated buyers do real jobs in the running app, a separate grader scores them, and the findings become a ranked issue list. Every merge to main then replays deterministic checks, so a fix is proven on the screens buyers use.

This is a test of whether a buyer can get a job done in the product. The personas reflect the team's own view of the buyer (there are no customer calls on file), so they don't validate demand, pricing or who signs.

## How it works

1. **Personas** (`personas.json`): head of portfolio operations, deal team VP, portco CTO, fractional CISO, investment committee member. Each has constraints, what they compare us with, and 1 to 3 jobs. Answer keys sit next to the jobs; the personas never see them (they get `out/runs/<id>.card.json`).
2. **Text browser** (`text-browser.mjs`, `browse.mjs`): loads the local app and runs its real scripts in jsdom, then shows each screen as text with numbered controls. Lewis's fund view is built as one classic script by `serve-fund.mjs` so it runs too. Limit: no layout, colour or visuals, so layout problems are out of reach.
3. **Runs**: each persona agent follows `persona-brief.md` and writes `out/runs/<id>.json`; every step it took is in `out/traces/<id>.jsonl`.
4. **Grader**: a separate agent checks each answer against the answer key and the traces, drops claims the traces don't support, and clusters the findings into `out/issues.md`.
5. **Call notes** (`call-notes/`): notes from buyer calls feed the same issue list. All current notes are SIMULATED samples; `ingest-notes.mjs` is where real notes, or an API, would come in.
6. **Re-test** (`retest.mjs`, `checks.json`, `.github/workflows/buyer-retest.yml`): on every merge to main, GitHub Actions starts the app and replays the checks. Regression checks must always pass. Each proposed fix has acceptance checks that fail today; they show as pending until the PR that ships the fix marks it `shipped` in `checks.json`, and from then on a failing check turns the run red. The scorecard names what failed, and the fix goes back for rework, or is reverted if it broke a regression. No model or API key is involved. Re-running the persona agents themselves still happens from Claude, not CI.

## Run it locally

```
bash buyer-sims/up.sh                       # app :8787, fund view :5174, text browser :9333
node buyer-sims/browse.mjs me login company # look around as a buyer would
node buyer-sims/retest.mjs                  # replay the checks; writes out/scorecard.md
```
Full mode for the sign-up job: `FULL_MODE=1 PORT=8788 node platform/dev-server.mjs` (prints an invite code).
