# Platform

The web app: a login, two demo accounts, the company dossier, and the portfolio view. It runs on Cloudflare Workers. It also contains onboarding for new companies and new private equity firms, which is switched off by default (see "Two modes"). See `DEPLOY.md` to put it on the web.

## Demo login (school project)
The two demo accounts have public passwords on purpose. All data is invented. The two demos show different data: the company demo is one company on its own, and the private equity demo is a four-company fund that does not include it.

| Demo | Email | Password |
|---|---|---|
| Company view: Contoso, a fictional wealth manager | `info@contoso.com` | `demo2026` |
| Private equity view: Fund III, four fictional portcos | `demo-pe@demo.tranche.example` | `tranche-demo-2026` |

The sign-in page shows the same details with a "Fill in this account" button. The passwords are set in `worker/demo.mjs`. Changing them there also changes what the sign-in page shows. Because they are in the repository, never reuse them for anything real. In full mode, a `DEMO_PASSWORD` secret replaces both.

## Two modes
- **Demo-only (default).** No storage, no secrets, no password hashing. Only the two demo accounts work, and they are read-only. This runs on Cloudflare's Free plan.
- **Full.** Turned on by binding a KV namespace named `DATA`. Adds workspace creation, stored data, and password hashing (PBKDF2), which needs the Workers Paid plan. See "Full mode" in `DEPLOY.md`.

## Try it locally
No install and no Cloudflare account. From the repo root, in PowerShell:
```powershell
node platform\dev-server.mjs
```
Open http://localhost:8787 for the landing page, or http://localhost:8787/login to sign in with a demo account from the table above. This matches the deployed site: demo-only mode.

To try workspace creation locally too, run full mode. It generates an invite code and prints it. Data lives in memory and is lost when you stop it.
```powershell
$env:FULL_MODE = "1"; node platform\dev-server.mjs
```

## What each account sees
| Account | Sees |
|---|---|
| `info@contoso.com` | Contoso's dossier on its own, with no portfolio and no company picker: Resilience brief, Services, Runway, Breach drill, Plan and targets, and the evidence tabs (Third Party Risk, Quantum Safe, Compensating Controls, Connectors). A guide on sign-in. Read-only. |
| `demo-pe@demo.tranche.example` | A four-company fund: ledger, supplier concentration, shared components, breach scenario, Quantum Safe and network exposure across the fund, and shared end-of-support platforms. A guide on sign-in. Read-only. |
| A new company workspace | A Get started checklist, an upload form, and the connector setup guides. Then the dossier. |
| A new private equity workspace | The same checklist, an Add a company form, and the portfolio view once companies are added. |

In demo-only mode only the first two rows exist. In full mode, a `DEMO_PASSWORD` secret replaces the fixed demo passwords, and creating a workspace needs the `SIGNUP_CODE` invite code.

## How a new customer gets data in
- **Software:** upload an npm `package-lock.json` (lockfile version 2 or 3) or an SBOM with a `components` list.
- **Crypto:** run the scan helper, then upload its output.
  ```powershell
  node platform\tools\scan-tls.mjs api.example.com portal.example.com internal:batch.example.com > tls-scan.json
  ```
  It records the protocol, key, certificate expiry, and cipher each host chose with your machine. It cannot list every protocol a host would accept.
- **Vulnerabilities (optional):** a JSON file keyed by package URL, in the format used by `risk-engine/fixtures/*/vulns.json`. Without it the dashboard says so, and the software score understates risk.

## Guided onboarding (full mode)

A new company workspace opens a three-step wizard: choose sources (AWS, Azure, Google Cloud, ServiceNow), connect each with a read-only agent and a one-time sync token, then review the CBOM and quantum readiness plan. "Use sample data" loads a clearly marked fictional sample. Needs Workers KV bound as `DATA`, plus `SESSION_SECRET` and `SIGNUP_CODE`. The live demo-only site cannot create workspaces. Run it locally with `$env:FULL_MODE = "1"; node platform\dev-server.mjs`. Manual file upload remains under "Advanced".

## Layout
- `worker/`: the Cloudflare Worker. `index.mjs` routes and handles the API, `auth.mjs` has password hashing and sessions, `validate.mjs` checks uploads, `demo.mjs` defines the demo accounts and guidance.
- `public/`: the pages and scripts. `build.mjs` copies them, with the shared design files, into `dist/`.
- `dev-server.mjs` and `dev/`: the local server and an in-memory stand-in for Workers KV.
- `tools/scan-tls.mjs`: the TLS scan helper.
- `test/`: tests for the Worker, for the browser scripts under a fake DOM, and for the scan helper.

The scoring code is shared with the rest of the repo: `risk-engine/src/core.mjs` and `risk-engine/src/portfolio.mjs`.

## Test it
From the repo root:
```powershell
node --test platform\test\worker.test.mjs platform\test\views.test.mjs platform\test\scan-tls.test.mjs risk-engine\test\assess.test.mjs risk-engine\test\readiness.test.mjs risk-engine\test\core.test.mjs
```
The fake DOM catches script errors, but it is not a browser. Open the app in a real browser at laptop and phone widths before you rely on the layout.

## Security notes
- Passwords are hashed with PBKDF2-SHA256 (100,000 iterations, random salt). Sessions are signed cookies (HttpOnly, SameSite Lax, Secure on https) that last 8 hours.
- Every page and script except the login page is served only to a signed-in user. The Worker runs first for every request.
- Writes must come from the same origin. Uploads are validated and size-limited (4 MB), and the browser code writes data with `textContent`, never as HTML.
- The Content Security Policy allows only same-site scripts and styles.
- One customer cannot read another's companies. This is tested.

Both demo accounts have a **Quantum Readiness** tab inside the signed-in app (the company tab is **Cyber Resiliency**). It is narrowed to quantum readiness: the index and its six components, the Quantum CBOM (downloadable as CycloneDX 1.6), migration guidance with the index after each step, and the quantum connectors. Four tabs are posture views adapted from cryptographic posture management: Asset discovery (stages and an asset graph), Root causes (fix once, close many, with red paths to affected assets), Agent verification (rule-based checks and recommendations a person approves), and Policy (rules mapped to NIST, CNSA 2.0, PCI DSS, and BSI). The PE view adds Shared root causes.

## Landing page (self-updating)

Signed-out visitors to `/` get the public landing page; signed-in users still get the app. The page is generated on every build by `platform/landing/render.mjs`, so it follows the product without hand edits:

- **Facts come from the product** (`platform/landing/facts.mjs`): the pillar names and questions, the view and tab names, the connector count, and every number in the figures, computed by the engine on the Contoso and Fund III demos.
- **Names live in one file**, `design/names.js`. The app (`app.js`, `dossier.js`) and the landing page both read it, so a rename shows up in both, and the app's code can be refactored without breaking the page.
- **Prose and positioning are hand-written** in `platform/landing/landing.template.html` and `platform/landing/copy.mjs` (the positioning line, and one line per tab). A new tab appears by name with a build warning until it gets a line; a removed tab drops off.
- **Drift check** (`node platform/landing/drift.mjs`): lists everything the live site shows (app views, dossier tabs, the fund dashboard's views at `/fund/`, onboarding sources, connectors) and the landing section that covers each, from `COVERAGE` in `copy.mjs`. Anything new without a decision, or a decision for something that is gone, is named in the build log, and the tests fail on it.
- **If the page cannot be regenerated**, the build ships the last good page, `platform/landing/fallback.html`, with a warning, so a product deploy is never blocked by the landing page. Refresh it after landing changes with `node platform/landing/render.mjs --snapshot`.
- **CI** (`.github/workflows/landing-page.yml`) runs on every pull request and push to main: a fresh-checkout deploy dry run, the tests, the drift check, and a summary of what the landing page will say differently (`platform/landing/changes.mjs`). It never deploys.
- **Claude's update PR** (`.github/workflows/landing-update.yml`, `platform/landing/update/run.mjs`): after every push to main, Claude reads what changed. Claude Haiku 5.5 sorts the change into the 14 change types; if a buyer would see, do, get or believe something different, Claude Sonnet 5.5 edits `landing.template.html` and `copy.mjs` to match, the page is rendered and the tests and drift check run (one repair round), and the edits go to the `landing-update` branch as one "Landing page update" pull request. Later pushes add commits to that PR until it is merged. It touches only `platform/landing/`, never merges, and does nothing until the repo has an `ANTHROPIC_API_KEY` secret and Actions may open pull requests (Settings > Actions > General). Typical cost: under a tenth of a cent for an internal-only push, about 5 to 15 cents for a visible one.
- **Request access** stores each request in a `WAITLIST` KV namespace if one is bound, otherwise in `DATA` under its own `access:` keys (rate limits under `rl:a:`), so it never touches accounts. With neither bound, the form says requests are not open yet.
