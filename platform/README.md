# Platform

The web app: a login, two demo accounts, the company dossier, and the portfolio view. It runs on Cloudflare Workers. It also contains onboarding for new companies and new private equity firms, which is switched off by default (see "Two modes"). See `DEPLOY.md` to put it on the web.

## Demo login (school project)
Both demo accounts use the same password, which is public on purpose. All data is invented.

| Demo | Email | Password |
|---|---|---|
| Company (portco) view | `demo-company@demo.tranche.example` | `tranche-demo-2026` |
| Private equity (portfolio) view | `demo-pe@demo.tranche.example` | `tranche-demo-2026` |

The sign-in page shows the same details with a "Fill in this account" button. The password is set in `worker/demo.mjs` (`DEFAULT_DEMO_PASSWORD`). Changing it there also changes what the sign-in page shows. Because it is in the repository, never reuse it for anything real.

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
| `demo-company@demo.tranche.example` | A company dossier with two fictional companies, and a guide on sign-in. Read-only. |
| `demo-pe@demo.tranche.example` | A four-company fund: ledger, supplier concentration, shared components, breach scenario. A guide on sign-in. Read-only. |
| A new company workspace | A Get started checklist, an upload form, and the connector setup guides. Then the dossier. |
| A new private equity workspace | The same checklist, an Add a company form, and the portfolio view once companies are added. |

In demo-only mode only the first two rows exist. In full mode, a `DEMO_PASSWORD` secret replaces the fixed demo password, and creating a workspace needs the `SIGNUP_CODE` invite code.

## How a new customer gets data in
- **Software:** upload an npm `package-lock.json` (lockfile version 2 or 3) or an SBOM with a `components` list.
- **Crypto:** run the scan helper, then upload its output.
  ```powershell
  node platform\tools\scan-tls.mjs api.example.com portal.example.com internal:batch.example.com > tls-scan.json
  ```
  It records the protocol, key, certificate expiry, and cipher each host chose with your machine. It cannot list every protocol a host would accept.
- **Vulnerabilities (optional):** a JSON file keyed by package URL, in the format used by `risk-engine/fixtures/*/vulns.json`. Without it the dashboard says so, and the software score understates risk.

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
