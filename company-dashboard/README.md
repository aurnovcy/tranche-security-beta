# Company dashboard

Owned by a teammate. The single-portco view for company management. Reads the format in `../docs/data-contract.md`.

## Customer view (added)
`index.html` shows one company: its resilience score against a target, with four pillars (Velocity, Exposure, Recoverability, Durability), Services, a Runway calendar, a Breach drill on a network map, and a plan whose moves show exact score gains. The evidence sits one level down: Third Party Risk (suppliers and the SBOM), Quantum Safe (post-quantum readiness, migration timeline, and the CBOM), Compensating Controls (perimeter, micro-segmentation, isolation, and end-of-support infrastructure), and Connectors. It reads `data.js`, which the risk engine generates from `risk-engine/demo-company/contoso` (Contoso, a fictional wealth manager). It shows that one company, with no portfolio.

To regenerate and open:
```
node risk-engine/src/assess.mjs
```
Then open `company-dashboard/index.html` in a browser. No server is needed.
