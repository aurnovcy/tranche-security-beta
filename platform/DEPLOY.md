# Deploy to Cloudflare

This puts the platform on a Cloudflare Worker, behind a login, on your own domain. Commands are for Windows PowerShell.

**Status.** The Worker code is tested locally (see `README.md`). I could not run `wrangler` or deploy from the environment where this was built, so the steps below follow Cloudflare's documentation and have not been run end to end. Expect to fix small things on the first deploy.

## Before you start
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

**Dashboard.** Workers & Pages, select `tranche-security`, Settings, Domains & Routes, Add, Custom Domain. Enter a hostname such as `app.example.com`. Cloudflare creates the DNS record.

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

## Deploy from GitHub (automatic on every push)
Cloudflare's Workers Builds connects this repository to the Worker, so a push to `main` builds and deploys it. This app is a Worker with static assets, not a Cloudflare Pages project: it needs the Worker to run first so every page checks the session. Pages cannot do that.

**One-time changes in the repo (already made on this branch)**
- `wrangler.toml` has a `[build]` command (`node build.mjs`). `dist/` and `worker/demo-data.generated.mjs` are gitignored, so Cloudflare must generate them. Without this, the deploy fails with "directory dist not found".
- The `deploy` script is now just `wrangler deploy`. Wrangler runs the build itself.

**You must still do these in the repo**
1. Do steps 1 and 2 above once on your laptop, then replace `REPLACE_WITH_KV_NAMESPACE_ID` in `wrangler.toml` with the real id and commit it. The id is not a secret. Cloudflare's build fails while the placeholder is there.
2. Run `npm.cmd install` in `platform\` and commit the new `package-lock.json`, so Cloudflare installs the same wrangler version you do.
3. Optional: in `wrangler.toml`, uncomment `[[routes]]` with your hostname, and later set `workers_dev = false`. Keeping the domain in the file means every deploy re-asserts it.
4. Merge `feature/platform-auth-onboarding` into `main` (or deploy from the branch first to try it).

**In the Cloudflare dashboard**
1. Workers & Pages, Create application, Import a repository (or, if the Worker `tranche-security` already exists from step 4 above, open it, Settings, Builds, Connect).
2. Authorize the Cloudflare GitHub app for `aurnovcy/tranche-security-beta`. Choose only that repository.
3. Project name: `tranche-security`. It must match `name` in `wrangler.toml`, or the build fails.
4. Production branch: `main`.
5. Root directory: `platform`. Cloudflare clones the whole repo, so `../risk-engine` and `../design` are still available to the build.
6. Build command: leave empty. Deploy command: `npx wrangler deploy` (the default).
7. Settings, Variables and Secrets: add `SESSION_SECRET`, `DEMO_PASSWORD`, `SIGNUP_CODE` as **Secrets**. These are runtime secrets. Do not put them under Build variables. Secrets set earlier with `wrangler secret put` carry over.
8. Settings, Domains & Routes: add the custom domain, unless `[[routes]]` in the file already does.
9. Push a commit. Watch Settings, Builds, or the Deployments tab. Branches other than `main` get a preview build and are not live.

**Things to know**
- You need the Workers Paid plan (see "Before you start").
- A push that fails the build leaves the previous version live.
- Cloudflare reads `wrangler.toml` as the source of truth for bindings. Edit them in the file, not the dashboard, or the next deploy overwrites the dashboard change.
