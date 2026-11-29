# Tranche Security (beta)

Cybersecurity risk monitoring for private equity portfolios. HBS LTV final project.

- `risk-engine/`: the algorithm that identifies risks for each portco
- `company-dashboard/`: the view for one portco's management team
- `pe-dashboard/`: the PE owner's view, including cross-portfolio concentration risk
- `docs/data-contract.md`: the shared data format all three pieces use

## Run the PE dashboard
```
cd pe-dashboard
npm install
npm run dev
```
Then open http://localhost:5173.

## Run the platform (login, demos, onboarding)
```
node platform/dev-server.mjs
```
Then open http://localhost:8787. See `platform/README.md`, and `platform/DEPLOY.md` to put it on a Cloudflare domain.
