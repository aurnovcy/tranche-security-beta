# Deploy to Cloudflare

**This project is a school prototype that shows invented companies only.** The default setup needs no paid plan, no storage, and no secrets. The two demo accounts share a fixed password that is public in this repository (see `README.md`). Do not put real customer data in it.

## School demo on the Free plan (about 5 minutes)

**What you get:** a website with a sign-in page and the two demo accounts. No sign-ups, no stored data, no password hashing, so it fits the Free plan's 10 ms CPU limit.

**Steps (all in a browser, nothing to install)**
1. Get the code onto `main`: merge branch `feature/platform-auth-onboarding` into `main` on GitHub (open a pull request and merge it).
2. Sign in at dash.cloudflare.com. Go to **Workers & Pages**, then **Create application**, then **Import a repository** (on some screens: Create, Workers, Import a repository).
3. Authorize the Cloudflare GitHub app. Choose only `aurnovcy/tranche-security-beta`.
4. Settings on the setup screen:
   - **Project name:** `tranche-security-beta` (must match `name` in `platform/wrangler.toml`)
   - **Production branch:** `main`
   - **Root directory:** `platform`
   - **Build command:** leave empty. `wrangler.toml` already runs `node build.mjs`.
   - **Deploy command:** `npx wrangler deploy` (the default)
5. Click **Save and Deploy**. When it finishes, open the `https://tranche-security-beta.<your-subdomain>.workers.dev` link.
6. Sign in with the demo password from the README.

Every push to `main` redeploys. Other branches get a preview build only.

**Custom domain (already configured for tranchesecurity.com).** `wrangler.toml` lists `tranchesecurity.com` and `www.tranchesecurity.com`, so each deploy attaches them. Before the first deploy with them, make sure the domain is not held by another Pages or Workers project and has no DNS record for those two names. To use a different domain, change the `[[routes]]` patterns. The notes below apply to adding one by hand.

**Custom domain (manual).** Your domain's DNS must be on Cloudflare (a free plan is enough). In the Worker: **Settings, Domains & Routes, Add, Custom domain**, enter for example `app.yourdomain.com`. Without a domain, the `workers.dev` address is fine for a class demo.

**If the build fails.** Open the Worker, **Deployments** (or **Builds**), and read the log. The usual causes: the project name does not match `wrangler.toml`, or the root directory is not `platform`.

**Free plan limits.** The Free plan allows 100,000 Worker requests per day, which is plenty for a class. Pages and scripts are served through the Worker, so each page view counts as a few requests.

## Full mode (not needed for the class project)
Everything below turns on real workspaces: sign-up, stored data, password hashing. It needs the **Workers Paid plan** and is only for people extending the project.

### Before you start
- A Cloudflare account, and a domain whose DNS is active on Cloudflare.
- Node 18 or later. Git.
- **Workers Paid plan.** Cloudflare's Free plan allows 10 ms of CPU per request, and hashing a password takes longer than that. On the Free plan, sign-in is likely to fail with an error 1102 ("exceeded CPU"). The Paid plan allows 30 seconds by default.

## 1. Install and sign in
```powershell
cd $HOME\Documents\tranche-security-beta\platform
npm.cmd install
npx.cmd wrangler login
```

## 2. Create the storage
```powershell
npx.cmd wrangler kv namespace create DATA
```
Copy the `id` it prints into `wrangler.toml`, replacing `REPLACE_WITH_KV_NAMESPACE_ID`. Newer versions of wrangler may offer to add the binding for you. If so, accept, and check that the binding is named `DATA`.

## 3. Set the secrets
Secrets are not stored in the repository. Generate a session secret first:
```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"
```
Then set each secret. Wrangler asks you to paste the value:
```powershell
npx.cmd wrangler secret put SESSION_SECRET   # paste the generated value
npx.cmd wrangler secret put DEMO_PASSWORD    # the password you will share with demo viewers
npx.cmd wrangler secret put SIGNUP_CODE      # the invite code for creating workspaces
```
- Leave `DEMO_PASSWORD` unset to turn demo login off.
- Leave `SIGNUP_CODE` unset to close workspace creation.
- With no `SESSION_SECRET` (or one shorter than 32 characters), the app refuses every login. That is deliberate.

## 4. Deploy
```powershell
npm.cmd run deploy
```
This builds the app into `dist/` and publishes it. Wrangler prints a `*.workers.dev` address. Open it: you should land on the sign-in page.

## 5. Attach your domain
Either use the dashboard, or the config file.

**Dashboard.** Workers & Pages, select `tranche-security-beta`, Settings, Domains & Routes, Add, Custom Domain. Enter a hostname such as `app.example.com`. Cloudflare creates the DNS record.

**Config file.** In `wrangler.toml`, uncomment the `[[routes]]` block, set your hostname, and run `npm.cmd run deploy` again.

Notes from Cloudflare's documentation:
- The zone must be active on Cloudflare, and the hostname must not already have a CNAME record. Delete one first if it does.
- A root domain (`example.com`) and a subdomain both work. `www.example.com` and `example.com` are separate hostnames.
- Once your domain works, set `workers_dev = false` in `wrangler.toml` and deploy again, so the app is reachable only on your domain.

## 6. Check it works
```powershell
curl.exe -I https://app.example.com/
```
You should see a `303` redirect to `/login`, and headers including `Content-Security-Policy` and `X-Frame-Options: DENY`. Then:
1. Sign in as `demo-pe@demo.tranche.example` with your demo password. The guide appears.
2. Sign out. Create a workspace with your invite code. You should land on the Get started page.

## Hardening to add
- **Rate limit sign-in at the edge.** The Worker locks an account for 15 minutes after five wrong passwords, but that count is stored in KV, which is eventually consistent, so a fast attacker can get a few extra tries. In the Cloudflare dashboard, add a WAF rate-limiting rule for `POST /api/login`.
- **Cloudflare Access.** For a closed pilot, put Cloudflare Access in front of the whole hostname as a second gate.
- **Rotating the session secret** signs everyone out. Sessions last 8 hours and cannot be revoked one by one.

## Known gaps
Not built yet: password reset, multi-factor sign-in or SSO, email verification, roles within a customer, an audit log, a way to disable a user, and data export or deletion. Customer inputs are stored in Workers KV, which Cloudflare encrypts at rest, but nothing here has had a security review. Do not load real customer data until it has.

## Deploy from GitHub in full mode (Paid plan)
The school demo steps above already use Cloudflare's Git connection (Workers Builds). These extra steps add storage and secrets for full mode. This app is a Worker with static assets, not a Cloudflare Pages project: it needs the Worker to run first so every page checks the session. Pages cannot do that.

**One-time changes in the repo (already made on this branch)**
- `wrangler.toml` has a `[build]` command (`node build.mjs`). `dist/` and `worker/demo-data.generated.mjs` are gitignored, so Cloudflare must generate them. Without this, the deploy fails with "directory dist not found".
- The `deploy` script is now just `wrangler deploy`. Wrangler runs the build itself.

**You must still do these in the repo**
1. Do steps 1 and 2 above once on your laptop, then uncomment the `[[kv_namespaces]]` block in `wrangler.toml`, replace `REPLACE_WITH_KV_NAMESPACE_ID` with the real id, and commit it. The id is not a secret. Cloudflare's build fails while the placeholder is there.
2. Run `npm.cmd install` in `platform\` and commit the new `package-lock.json`, so Cloudflare installs the same wrangler version you do.
3. Optional: in `wrangler.toml`, uncomment `[[routes]]` with your hostname, and later set `workers_dev = false`. Keeping the domain in the file means every deploy re-asserts it.
4. Merge `feature/platform-auth-onboarding` into `main` (or deploy from the branch first to try it).

**In the Cloudflare dashboard**
1. Workers & Pages, Create application, Import a repository (or, if the Worker `tranche-security-beta` already exists from step 4 above, open it, Settings, Builds, Connect).
2. Authorize the Cloudflare GitHub app for `aurnovcy/tranche-security-beta`. Choose only that repository.
3. Project name: `tranche-security-beta`. It must match `name` in `wrangler.toml`, or the build fails.
4. Production branch: `main`.
5. Root directory: `platform`. Cloudflare clones the whole repo, so `../risk-engine` and `../design` are still available to the build.
6. Build command: leave empty. Deploy command: `npx wrangler deploy` (the default).
7. Settings, Variables and Secrets: add `SESSION_SECRET`, `DEMO_PASSWORD`, `SIGNUP_CODE` as **Secrets**. These are runtime secrets. Do not put them under Build variables. Secrets set earlier with `wrangler secret put` carry over.
8. Settings, Domains & Routes: add the custom domain, unless `[[routes]]` in the file already does.
9. Push a commit. Watch Settings, Builds, or the Deployments tab. Branches other than `main` get a preview build and are not live.

**Things to know**
- Full mode needs the Workers Paid plan (see "Before you start").
- A push that fails the build leaves the previous version live.
- Cloudflare reads `wrangler.toml` as the source of truth for bindings. Edit them in the file, not the dashboard, or the next deploy overwrites the dashboard change.


## Status: storage bound

The KV namespace `tranche-security-beta-DATA` exists in the Cloudflare account and `wrangler.toml` binds it as `DATA`, so the deployed Worker runs in full mode. Set `SESSION_SECRET` and `SIGNUP_CODE` as Worker secrets **before** the deploy that includes the binding. With KV bound and no `SESSION_SECRET`, sign-in is refused for every account, demos included. The demo accounts keep their fixed passwords unless you set `DEMO_PASSWORD`.
