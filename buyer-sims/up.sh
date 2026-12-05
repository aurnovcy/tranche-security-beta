#!/usr/bin/env bash
# Starts everything the buyer sims and the re-test need, locally, in the background:
# the platform app (demo mode) on 8787, the app in full mode on 8788 (sign-up job), Lewis's fund view
# on 5174, the text browser on 9333.
# Run from the repo root: bash buyer-sims/up.sh   (logs in buyer-sims/out/*.log)
set -euo pipefail
mkdir -p buyer-sims/out
APP_PORT=${APP_PORT:-8787}; FULL_PORT=${FULL_PORT:-8788}; FUND_PORT=${FUND_PORT:-5174}; export SIM_BROWSER_PORT=${SIM_BROWSER_PORT:-9333}
export APP_URL="http://localhost:$APP_PORT" FUND_URL="http://127.0.0.1:$FUND_PORT" FUND_PORT
[ -d pe-dashboard/node_modules ] || (cd pe-dashboard && npm ci --no-audit --no-fund)
[ -d buyer-sims/node_modules/jsdom ] || (cd buyer-sims && npm install --no-audit --no-fund)
PORT=$APP_PORT node platform/dev-server.mjs > buyer-sims/out/app.log 2>&1 &
# Full mode with a throwaway local invite code (local only; nothing is deployed).
FULL_MODE=1 SIGNUP_CODE=${SIGNUP_CODE:-sim-invite-local} PORT=$FULL_PORT node platform/dev-server.mjs > buyer-sims/out/app-full.log 2>&1 &
node buyer-sims/serve-fund.mjs > buyer-sims/out/fund.log 2>&1 &
node buyer-sims/text-browser.mjs > buyer-sims/out/browser.log 2>&1 &
for url in "$APP_URL/" "http://localhost:$FULL_PORT/" "$FUND_URL/"; do
  for i in $(seq 1 60); do curl -s -o /dev/null "$url" && break; sleep 1; done
done
for i in $(seq 1 30); do curl -s -o /dev/null -X POST "http://127.0.0.1:$SIM_BROWSER_PORT/" -d '{"session":"_probe"}' && break; sleep 1; done
echo "app $APP_URL, full mode :$FULL_PORT, fund $FUND_URL, text browser :$SIM_BROWSER_PORT are up"
