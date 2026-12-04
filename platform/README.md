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
Open http://localhost:8787 and sign in with a demo account from the table above. This matches the deployed site: demo-only mode.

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

- **Facts come from the product** (`platform/landing/facts.mjs`): the positioning line from the sign-in page's headline, the pillar names and questions, the company tab names, the connector count, and every number in the figures, computed by the engine on the Contoso and Fund III demos.
- **Prose lives in** `platform/landing/landing.template.html`, and the one-line description of each tab in `platform/landing/copy.mjs`. A new tab appears by name with a build warning until it gets a line; a removed tab drops off.
- **If a fact can no longer be read**, the build fails and Cloudflare keeps the previous page live. `npm test` covers this in `test/landing.test.mjs`.
- **Request access** writes to a separate KV namespace bound as `WAITLIST`, so the app stays in demo-only mode. Until it is bound, the form answers that requests are not open yet. To bind it: `npx wrangler kv namespace create WAITLIST`, then add a `[[kv_namespaces]]` block with `binding = "WAITLIST"` and that id to `wrangler.toml`.
