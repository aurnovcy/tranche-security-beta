# Three proposed fixes (from the first simulated-buyer run, Dec 4)

All three are small, show in Monday's demo, and come from issues the grader verified in the code. Each has acceptance checks in `checks.json` that fail today.

## F1. Make the score explain itself truthfully (owner: Aurnov, platform/risk-engine)
Issues 6 and 3 (copy part), plus the "rDP" typo. Reach: CISO, CTO, deal VP.
- Change the formula line to match the math: Velocity is estimated but counted, so say "equal weights over the pillars that have a score; Velocity is estimated from dependency age."
- Replace "resilience is capped by X" with "held back most by X (its weakest pillar)", since there is no cap rule.
- Stop lowercasing the first letter of the reason (resilience.mjs:555), which prints "rDP".
- Optional, same PR: an unscored company shows "Not measured" in the ledger and is left out of the fund average, instead of "0 low".

## F2. Make the IC one-pager safe to forward (owner: Lewis, pe-dashboard)
Issues 5, 4, 7 and the small part of 2. Reach: PortOps head (champion) and IC member (economic buyer).
- Drop the "Ask OpenJS Foundation for its incident and continuity terms" decision when the top supplier is an open-source maintainer (icSummary.ts:165).
- Add "if the restore tests pass" to the 47 → 70 projection on the Fund plan and the one-pager.
- Put the owner and deadline the engine already has on each committee decision.
- Hide the "Mock data (8)" portfolio in the demo, or rename it "Sample fund (risk only)", so there is one Fund III.

## F3. One meaning per word (owners: Aurnov for the company view, Lewis for the fund table)
Issue 1. Reach: all five buyers.
- Rename the second "Exposure" (Compensating Controls' "Network exposure 60", higher is worse) so only the resilience pillar is called Exposure.
- Label the risk score's direction wherever it sits next to resilience ("risk score, higher is riskier").
