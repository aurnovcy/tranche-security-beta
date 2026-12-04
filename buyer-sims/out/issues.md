# Tranche Security: simulated-buyer issue list

Graded 2026-12-04 from five simulated buyers (portops, dealvp, cto, ciso, ic). All data is invented, and every call note is SIMULATED, so call notes count only as corroboration. Full grades are in `grades.json`.

**How this was checked.** The traces log each command, its URL and the screen length, but not the screen text, so no buyer quote can be found in a trace. Each quote was checked against the code that renders it and against engine output recomputed locally (the four fund portcos, plus Contoso at 2026-12-03). "Verified" below means the command sequence is consistent and the code or data produces the quoted text or number.

## Job grades

The personas file has 12 jobs, not 11.

| Job | Outcome | Correct | Note |
|---|---|---|---|
| portops-1 | done | yes | Harbor and Acme with the right reasons. |
| portops-2 | done | yes | OpenJS 75% and Windows Server 2016 (Jan 12, 2027, 46 systems). |
| portops-3 | done | yes | Reached the IC one-pager and stated its headline. The buyer marked it partial. |
| dealvp-1 | done | yes | Correctly concluded there is no pre-LOI mode. Took 21 steps, 6 of them lost to a harness artifact. The buyer marked it stuck. |
| dealvp-2 | done | yes | Memo points match Acme's screens. Claimed 9 steps, but the trace shows 8. |
| cto-1 | done | yes | The cap is recoverability, and the first move is the restore test (+9). |
| cto-2 | done | yes | Found the five-action policy and the conflicting SecurityAudit instruction. Took 16 steps, one over budget. |
| cto-3 | partial | partly | Correctly found that nothing can record a declined move, but never opened the Runway tab with its four alternatives per row. |
| ciso-1 | done | yes | Stated the formula, the estimated and assumed inputs, and a real formula contradiction. |
| ciso-2 | done | yes | Separated measured from asserted, and found two real quantum bugs. |
| ciso-3 | partial | partly | Exposure 47 really comes from the mean of (100 − perimeter 77) and 70. The "47% of 646" caption is a coincidence, and the answer key has the same error. |
| ic-1 | done | yes | Gave a correct answer in 5 steps and accurately said there is no hold/exit verdict or budget ask. The buyer marked it partial. |

## Ranked issues

Issues are ranked by severity × reach (champion and economic buyer weighted higher), then by smaller effort. Owners: Aurnov (platform/app, company view, scoring, risk-engine), Lewis (pe-dashboard fund view), June (landing page).

### 1. Two scores run in opposite directions, and two different numbers are both called "Exposure"
- **Type:** contradiction. **Severity:** misleads. **Reach:** all 5 personas (ic-1, portops-1, dealvp-2, cto-1, ciso-1/3).
- **Evidence:** The fund Overview shows "Harbor Financial Services (risk 21, resilience 18)" side by side. The Acme dossier shows "Resilience 41" next to "Cyber risk (evidence) 56 high risk". The Contoso brief shows "Exposure 47 Measured" (higher is better), while Compensating Controls shows "Network exposure 60 high" (higher is worse). The app's own note says the risk score "does not see a backup vault on the production network".
- **Verified:** In code, CompanyTable.tsx:71, dossier.js:317 and portfolio.js. The ledger in the in-app PE view leads with risk.
- **Owner:** Aurnov, with Lewis for the fund table. **Effort:** small to medium. Renaming the second number and stating its direction is copy work; taking risk off the first screens is a layout change.
- **Demo:** fix the labels before Monday. **Known?** The team chose to keep the risk score, so that part is known. The naming collision and how widely it confuses buyers are new.

### 2. Committee decisions carry no dollars, owner or date, and nothing says whether cyber affects hold, exit or price
- **Type:** feature ask. **Severity:** blocks the IC's hold/exit question and the deal VP's price question. **Reach:** ic-1, portops-3, dealvp-2.
- **Evidence:** On the IC one-pager, searches for "exit" and "$" both returned "not on this screen". The "Decisions for the committee" items say "Direct", "Fund" or "Sponsor" with no cost. The Runway tab says "Plan 6 to 9 months for 18 systems" with no cost.
- **Owner:** Lewis for the one-pager; the rest is strategy. **Effort:** large for cost ranges and the hold/exit link. Adding the owner and deadline the engine already has to each item is small.
- **Demo:** product strategy, with the small owner-and-date step possible for the demo. **Known?** Likely known, since the answer keys expect no deal-terms output.

### 3. Move ranking ignores urgency and severity, and the "capped by" headline disagrees with the first move
- **Type:** contradiction plus a scoring-design point. **Severity:** misleads. **Reach:** cto-1/3, portops-1/2/3, dealvp-2, ciso-1.
- **Evidence:** On Contoso, ML-KEM (+4) ranks above removing an internet-facing SQL Server (+3) that Compensating Controls marks "critical". On the Fund plan, the 40-day Windows Server 2016 deadline scores "+4 points in total", while ML-KEM scores "+11". Contoso is "capped by recoverability: disaster recovery site is on the production network", yet isolating the DR site is move 4. Acme is "capped by exposure" (RDP), yet its first move is the restore test.
- **Verified:** In the recomputed data. "Capped by" is only the label for the weakest pillar; there is no cap rule.
- **Owner:** Aurnov. **Effort:** medium to re-rank (pin critical internet exposures and dated deadlines). Changing the copy to "weakest pillar" is small.
- **Demo:** the copy is a demo fix; the ranking is strategy. **Known?** New.

### 4. Gains and the fund projection count an untested restore test as passed
- **Type:** a design choice whose caveat doesn't reach the headline. **Severity:** misleads. **Reach:** cto-1, ciso-1, portops-3.
- **Evidence:** One move reads "Run and record a restore test ... (gain assumes it passes within tolerance) | +9". The Fund plan reads "Fund resilience 47 → 70", and the restore test is in the top three moves at three of the four portcos.
- **Owner:** Aurnov, with Lewis for the headline and one-pager. **Effort:** small. Add "if the restore tests pass" to the projected figures.
- **Demo:** fix before Monday. **Known?** The Plan tab already discloses the assumption; it is new that the caveat is missing from the headline partners see.

### 5. "Supplier concentration" counts open-source maintainers, so the IC page asks the committee to call OpenJS Foundation
- **Type:** a bug in the generated ask plus a strategy point. **Severity:** misleads and hurts credibility with partners. **Reach:** portops-2/3 and ic-1 (champion and economic buyer).
- **Evidence:** The one-pager says "Ask OpenJS Foundation for its incident and continuity terms, and confirm a fallback for the 3 portcos that depend on it." The Overview shows "Top third-party concentration 75% OpenJS Foundation".
- **Verified:** icSummary.ts:165 adds this ask for whichever supplier tops the list, and the suppliers come from SBOM package metadata.
- **Owner:** Lewis for the demo fix; Aurnov for vendor data. **Effort:** small to skip or reword the ask for open-source maintainers. Modeling contracted vendors (MSP, backup, identity, cloud) is large.
- **Demo:** fix before Monday. **Known?** New.

### 6. The printed formula and the Measured/Estimated labels contradict the score, and pillar math isn't shown
- **Type:** contradiction plus a feature ask. **Severity:** misleads; the CISO says he won't endorse the score. **Reach:** ciso-1/3, cto-1.
- **Evidence:** The brief says "equal weights over the measured pillars", but 49 only comes out if the "Estimated" Velocity is included (the three measured pillars give 43). The Services tab says "Velocity is measured for the whole company (71)". The brief tags Recoverability "Measured", but Services shows "41 (assumed)" for every service.
- **Verified:** `composite()` in resilience.mjs includes every pillar that has a score and treats a zero pillar as 1, which is why Harbor's Recoverability of 0 still gives a score of 18. The Exposure caption "47% of 646 segmented" is a coincidence, as noted under ciso-3.
- **Owner:** Aurnov. **Effort:** small to correct the formula text and tags. A show-the-math panel for each pillar is medium.
- **Demo:** fix the contradictions before Monday; the panel is strategy. **Known?** New.

### 7. The fund view shows two unrelated portfolios, both named "Fund III"
- **Type:** contradiction. **Severity:** misleads. **Reach:** portops-1/3 (the champion).
- **Evidence:** The toggle switches between "Risk engine (4)" and "Mock data (8)", which have no companies in common. The buyer said: "I couldn't tell which one is my fund". The toggle also appears on the IC one-pager.
- **Verified:** In App.tsx and mockPortfolio.json, both sources carry the name "Fund III (fictional)".
- **Owner:** Lewis. **Effort:** small. Hide the mock source in the demo, or rename it "Sample fund (risk only)".
- **Demo:** fix before Monday. **Known?** The mock data itself is known; it is new that the main user reads it as part of their fund.

### 8. Nowhere to record "declined", "risk accepted" or a compensating control against a move
- **Type:** feature ask. **Severity:** blocks cto-3. **Reach:** cto only, but that is the persona who can block adoption.
- **Verified:** No such control exists in any of the three apps.
- **Owner:** Aurnov, with Lewis to show the status on the fund view. **Effort:** medium.
- **Demo:** strategy. **Known?** The read-only demo is known; it is new that full mode lacks the control too.

### 9. No pre-LOI or outside-in mode
- **Type:** feature ask. **Severity:** blocks dealvp-1. **Reach:** dealvp.
- **Evidence:** Get started says "upload its lockfile or SBOM and a TLS scan", and the TLS scan comes from the command-line helper.
- **Owner:** Aurnov for the product; June to state the post-close scope on the landing page. **Effort:** large for the mode itself; small for a scope line.
- **Demo:** strategy, plus the landing-page line. **Known?** Known.

### 10. AWS access is described two ways
- **Type:** contradiction. **Severity:** misleads; the CTO said "SecurityAudit" would be a "no". **Reach:** cto-2.
- **Evidence:** The Connectors tab says "attach the AWS managed policy SecurityAudit". The onboarding flow says "exactly these actions. This is the whole policy" and lists five read-only actions.
- **Verified:** registry.mjs:53 versus onboarding.mjs:20.
- **Owner:** Aurnov. **Effort:** small. Make the registry show the exact policy.
- **Demo:** fix before Monday. **Known?** New.

### 11. Missing data reads as good news
- **Type:** contradiction. **Severity:** misleads. **Reach:** dealvp-1/2.
- **Evidence:** A blank company shows "0 low" risk and "average risk 0 of 100" in the ledger, while its dossier says it "cannot be scored yet". On Acme, the Breach drill reaches 80 of 126 crown-jewel workloads, then says "No recorded service sits in a reached zone", because Acme has no mapped services at all.
- **Owner:** Aurnov. **Effort:** small. Show "Not measured" and leave unscored companies out of averages; show "No services mapped yet" when there are none.
- **Demo:** fix before Monday if the demo adds a company. **Known?** New.

### 12. Quantum figures a CISO can't reproduce
- **Type:** bug. **Severity:** misleads. **Reach:** ciso-2.
- **Evidence:** The CBOM lists RSA-3072 and RSA-4096 at 112 bits and P-384 at 128 bits. These levels are fixed for each algorithm family in qbom.mjs. The label "Harvest-now exposed 18 · data outlives 2030" leaves out the migration time the count adds (the Mosca margin in quantum.mjs).
- **Owner:** Aurnov. **Effort:** small.
- **Demo:** fix before Monday if the quantum tab is shown. **Known?** New.

## Harness artifacts (not product issues)
- **dealvp sign-up "fields shifted".** Choosing "A private equity firm" correctly hides the Sector field (login.js). The trace shows the screen shrinking after that click, from 1,690 to 1,638 characters, as the controls were renumbered. The buyer then typed using the old numbers 5 to 9. `type 9` returned an 88-character error, exactly the length of the jsdom error for setting a value on a button, because control 9 was now Create workspace. After `look`, the buyer retyped and the workspace was created. The CTO completed the same form on the first try. This cost dealvp 6 steps.
- **Print/export.** The harness stubs `window.print`, so printed layout cannot be judged.
- **Traces carry no screen text.** For the next run, log the screen text so quotes can be checked directly.

## Dropped
- **Taste or one-persona asks:** self-graded confidence, forecasts on a scoring screen, prior-quarter trend, no maintenance-window notion, who set the target of 70, and seeing the agent's code.
- **Explained by design or by the invented data:** axios "Critical" next to supplier "Watch", the toy SBOM size, Illumio's 260 workloads against 646, the weighting of Network exposure 60, the sample-data "Done" step, and secrets "never stored" next to "rotate credentials".
- **Not checkable without screen text:** the CTO's "+14" in its own workspace.
- **Not an issue:** "18 to 49" and "+31" on two different tabs agree.

## Grader notes
- Acme's verdict prints "capped by exposure: **rDP** faces the internet", because resilience.mjs:555 lowercases the first letter of the headline. This is a one-line fix that is visible in the demo.
- Correct the ciso-3 answer key. Exposure 47 is not "47% of 646 workloads segmented".
