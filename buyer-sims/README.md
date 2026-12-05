# Simulated buyers

Five simulated buyers do real jobs in the running app, a separate grader scores them, and the findings become a ranked issue list. Every merge to main then replays deterministic checks, so a fix is proven on the screens buyers use.

This is a test of whether a buyer can get a job done in the product. The personas reflect the team's own view of the buyer (there are no customer calls on file), so they don't validate demand, pricing or who signs.

## How it works

1. **Personas** (`personas.json`): head of portfolio operations, deal team VP, portco CTO, fractional CISO, investment committee member. Each has constraints, what they compare us with, and 1 to 3 jobs. Answer keys sit next to the jobs; the personas never see them (they get `out/runs/<id>.card.json`).
2. **Text browser** (`text-browser.mjs`, `browse.mjs`): loads the local app and runs its real scripts in jsdom, then shows each screen as text with numbered controls. Lewis's fund view is built as one classic script by `serve-fund.mjs` so it runs too. Limit: no layout, colour or visuals, so layout problems are out of reach.
3. **Runs**: each persona agent gets its card from `make-cards.mjs`, follows `persona-brief.md` and writes `out/runs/<id>.json`; every step it took, with the screen text, is in `out/traces/<id>.jsonl`.
4. **Grader** (`grader-brief.md`): a separate agent checks each answer against the answer key and the traces, drops claims the traces don't support, and ranks the findings in `out/issues.md`.
5. **Fixes**: Claude takes the top issues and opens one pull request per fix, each with checks that fail on main and pass on the branch, and names the code owner (Lewis for `pe-dashboard/`, Aurnov for the rest). A person reviews and merges.
6. **Call notes** (`call-notes/`): notes from buyer calls feed the same issue list. All current notes are SIMULATED samples; `ingest-notes.mjs` is where real notes, or an API, would come in.
7. **Re-test** (`retest.mjs`, `checks.json`, `.github/workflows/buyer-retest.yml`): on every merge to main, GitHub Actions starts the app and replays the checks. Regression checks must always pass. Each fix PR adds its acceptance checks marked `shipped` in `checks.json`, so from the merge on a failing check turns the run red (a fix listed as `proposed` only shows as pending). The scorecard names what failed, and the fix goes back for rework, or is reverted if it broke a regression. No model or API key is involved in the re-test.

## Run it with one click

GitHub > Actions > **Buyer simulation** > Run workflow. The default is the low-cost demo mode: three buyers with one job each on Haiku (`.claude/agents/sim-buyer.md`), the grader and one fix on Sonnet (`sim-grader.md`). Choose `full` for all five buyers and twelve jobs on Opus, and up to 3 fixes. The workflow (`.github/workflows/buyer-sim-run.yml`) starts the app, runs `run-prompt.md` through Claude Code, uploads the answers, traces and issue list, and the fix pull requests appear under Pull requests. Merging one starts **Buyer re-test**.

It needs an `ANTHROPIC_API_KEY` repository secret and the repo setting "Allow GitHub Actions to create and approve pull requests". Each run is billed to that key.

## Run it locally

```
bash buyer-sims/up.sh                       # app :8787, full mode :8788, fund view :5174, text browser :9333
node buyer-sims/browse.mjs me login company # look around as a buyer would
node buyer-sims/retest.mjs                  # replay the checks; writes out/scorecard.md
```
Full mode (sign-up job) runs on :8788 with the local invite code `sim-invite-local`.
