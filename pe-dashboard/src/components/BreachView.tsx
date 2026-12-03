import { useState } from "react";
import type { DrillHop } from "../engine/assessmentTypes";
import type { Absorb, EntryPointView, Outlook, ThirdPartyScenario } from "../lib/breachView";
import { OUTLOOK_LABEL } from "../lib/breachView";
import { KpiRow } from "./KpiRow";
import { ScoreBar } from "./ui";

interface Props {
  thirdParties: ThirdPartyScenario[]; // matched across the whole fund, kept when they touch the sector filter
  entry: EntryPointView; // the portcos in the sector filter
  mode: Mode; // held in the URL so a scenario can be shared as a link
  onMode: (mode: Mode) => void;
  scope: string;
  portfolioSize: number;
  inScope: Set<string>;
  filtered: boolean;
  onOpen: (id: string) => void;
}

export type Mode = "third-party" | "entry";

const OUTLOOK_CLASS: Record<Outlook, string> = { "recovery-at-risk": "critical", "wide-spread": "high", unproven: "medium", contained: "low", unknown: "medium" };
const ISOLATION_TEXT = { "air-gapped": "Air-gapped", "logically-isolated": "Logically isolated", connected: "On the production network" } as const;
const HOP_TEXT: Record<DrillHop["status"], string> = { reached: "Reached", partial: "Partly reached", held: "Held" };

function OutlookTag({ outlook }: { outlook: Outlook }) {
  return <span className={`pill ${OUTLOOK_CLASS[outlook]}`}>{OUTLOOK_LABEL[outlook]}</span>;
}

/** "If it spreads" and "Can it recover", the same two cells in both scenarios. */
function AbsorbCells({ a }: { a: Absorb }) {
  return (
    <>
      <td className="pillar-cell">
        {a.crownOutsidePct === null ? (
          <span className="muted small">Not measured</span>
        ) : (
          <>
            <span className="num">{a.crownOutsidePct}%</span>
            <ScoreBar score={a.crownOutsidePct} flag={a.crownOutsidePct >= 50} label={`${a.crownOutsidePct}% of crown-jewel workloads outside enforced segments`} />
          </>
        )}
      </td>
      <td className="small">
        {a.recoveryIsolation ? ISOLATION_TEXT[a.recoveryIsolation] : "Not recorded"}
        <div className="muted">{a.untested ? "No restore test on record" : "Restore test on record"}</div>
      </td>
    </>
  );
}

/**
 * Breach scenarios: pick a third party or look at each portco's worst way in, and see which companies are
 * reached, how far an intruder spreads, and whether recovery survives.
 */
export function BreachView({ thirdParties, entry, mode, onMode, scope, portfolioSize, inScope, filtered, onOpen }: Props) {
  const [picked, setPicked] = useState<string | null>(null);
  const scenario = thirdParties.find((s) => s.vendor === picked) ?? thirdParties[0] ?? null;
  const open = (id: string, name: string) => (
    <button type="button" className="linkbtn" onClick={() => onOpen(id)}>
      {name}
    </button>
  );

  return (
    <>
      <nav className="chips" aria-label="Scenario">
        <button type="button" className="chip" aria-pressed={mode === "third-party"} onClick={() => onMode("third-party")}>
          A third party is compromised
        </button>
        <button type="button" className="chip" aria-pressed={mode === "entry"} onClick={() => onMode("entry")}>
          An intruder gets in from the internet
        </button>
      </nav>

      {mode === "third-party" && !scenario && <p className="muted">No named third parties recorded for {scope}.</p>}

      {mode === "third-party" && scenario && (
        <>
          <section className="card">
            <div className="card-head">
              <h2>Choose a third party</h2>
              <span className="scope">{scope}</span>
            </div>
            <p className="muted small">Software suppliers named in each portco's bill of materials, most portcos reached first.</p>
            <div className="chips picker">
              {thirdParties.map((s) => (
                <button key={s.vendor} type="button" className="chip" aria-pressed={s.vendor === scenario.vendor} onClick={() => setPicked(s.vendor)}>
                  {s.vendor} · {s.reached.length} of {portfolioSize}
                </button>
              ))}
            </div>
          </section>

          <p className="standfirst scenario-line">{scenario.headline}</p>

          <KpiRow
            items={[
              { label: "Portcos reached", value: `${scenario.reached.length} of ${portfolioSize}`, note: scenario.notReached.length ? `Not reached: ${scenario.notReached.join(", ")}` : "Every portco in the fund" },
              { label: "Recovery at risk", value: String(scenario.atRisk), note: "backups on the production network" },
              { label: "Wide spread", value: String(scenario.wideSpread), note: "half or more of crown-jewel workloads unsegmented" },
              { label: "Restore never tested", value: `${scenario.untested} of ${scenario.reached.length}`, note: "recovery time is an assumption" },
              { label: "Components supplied", value: String(scenario.componentCount), note: "distinct package versions in use" },
            ]}
          />

          <section className="card">
            <div className="card-head">
              <h2>What happens at each portco</h2>
              <span className="scope">{scope}</span>
            </div>
            <p className="muted small">
              Assumes the compromised component gives an intruder a foothold inside the portco. How far they spread comes from segmentation, and whether the company comes back
              comes from how its backups are isolated and tested.
            </p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Portco</th>
                    <th>What it runs from {scenario.vendor}</th>
                    <th title="Share of crown-jewel workloads outside enforced segments">If it spreads</th>
                    <th>Can it recover</th>
                    <th>Outlook</th>
                    <th>First move</th>
                  </tr>
                </thead>
                <tbody>
                  {scenario.reached.map((r) => (
                    <tr key={r.id}>
                      <td>
                        {open(r.id, r.name)}
                        <div className="muted small">
                          {r.sector}
                          {filtered && !inScope.has(r.id) && " · outside filter"}
                        </div>
                      </td>
                      <td>
                        <code>{r.components.join(", ")}</code>
                        {r.vulnerable.length > 0 && (
                          <div className="small">
                            <span className="pill critical">Already vulnerable</span> <code>{r.vulnerable.join(", ")}</code>
                          </div>
                        )}
                      </td>
                      <AbsorbCells a={r.absorb} />
                      <td>
                        <OutlookTag outlook={r.absorb.outlook} />
                        <div className="muted small reason">{r.absorb.reason}</div>
                      </td>
                      <td className="small">
                        {r.absorb.firstMove ? (
                          <>
                            {r.absorb.firstMove.text}
                            <div className="muted">
                              <span className="num">+{r.absorb.firstMove.gain}</span> resilience · {r.absorb.firstMove.effort} effort
                            </div>
                          </>
                        ) : (
                          "–"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {mode === "entry" && (
        <>
          <p className="standfirst scenario-line">
            {entry.rows.length === 0
              ? `No portco in ${scope} has a perimeter and network inventory yet.`
              : `Through each portco's worst entry point, an intruder reaches ${entry.crownReached} of ${entry.crownTotal} crown-jewel workloads (${entry.crownPct}%).` +
                (entry.rows[0].worst.crownPct > 0 ? ` ${entry.rows[0].name} accounts for the most: ${entry.rows[0].worst.crownPct}% of its own.` : "")}
          </p>

          <KpiRow
            items={[
              { label: "Crown-jewel workloads reached", value: `${entry.crownPct}%`, note: `${entry.crownReached} of ${entry.crownTotal} across ${entry.rows.length} portcos` },
              { label: "Portcos breached to the core", value: String(entry.rows.filter((r) => r.worst.crownReached > 0).length), note: "an entry point reaches crown-jewel workloads" },
              { label: "Recovery reached", value: String(entry.recoveryHit), note: "worst entry reaches a recovery environment" },
              { label: "Restore never tested", value: `${entry.rows.filter((r) => r.absorb.untested).length} of ${entry.rows.length}`, note: "recovery time is an assumption" },
              { label: "Shared doors", value: String(entry.sharedDoors.length), note: "same remote-access service at 2+ portcos" },
            ]}
          />

          <section className="card">
            <div className="card-head">
              <h2>How far an intruder gets at each portco</h2>
              <span className="scope">{scope}</span>
            </div>
            <p className="muted small">
              The engine's breach drill for each portco, starting from its worst internet-facing service.
              {entry.rows.some((r) => r.assumed) && " Reachability between environments is assumed from segmentation until a segmentation connector supplies recorded flows."}
            </p>
            {entry.rows.map((r) => {
              const w = r.worst;
              return (
                <div className="drill-row" key={r.id}>
                  <div className="drill-head">
                    <span>
                      {open(r.id, r.name)} <span className="muted small">· {r.sector}</span>
                    </span>
                    <span>
                      <span className="num big">{w.crownPct}%</span> <span className="muted small">of {w.crownTotal} crown-jewel workloads reached</span>
                    </span>
                  </div>
                  <div className="small">
                    <span className={`pill ${w.severity}`}>{w.severity}</span> Way in: <strong>{w.service}</strong> at <code>{w.host}</code>
                    {w.product ? ` (${w.product})` : ""} <span className="muted">· worst of {r.entryCount} internet-facing services</span>
                  </div>
                  <ol className="path" aria-label={`Path at ${r.name}`}>
                    <li className="hop start">Internet</li>
                    {w.hops.map((h) => (
                      <li key={h.env} className={`hop ${h.status}`}>
                        <strong>{h.env}</strong>
                        <span className="small">
                          {HOP_TEXT[h.status]} · {h.reachable} of {h.workloads}
                        </span>
                      </li>
                    ))}
                  </ol>
                  <div className="small muted">
                    {w.cut ? (
                      <>
                        Cut <strong>{w.cut.from} → {w.cut.to}</strong> to keep {w.cut.reduction} crown-jewel workloads out of reach.{" "}
                      </>
                    ) : w.crownReached === 0 ? (
                      "Segmentation holds the intruder before any crown-jewel workload. "
                    ) : null}
                    {w.recoveryHit.length > 0 ? `Recovery reached: ${w.recoveryHit.join(", ")}. ` : w.recoveryHeld.length > 0 ? `${w.recoveryHeld.join(", ")} held. ` : ""}
                    {r.absorb.reason}
                  </div>
                </div>
              );
            })}
            {entry.noDrill.length > 0 && <p className="muted small">No breach drill yet for {entry.noDrill.join(", ")}.</p>}
            <p className="legend small muted">
              <span className="hop-key reached" /> Reached <span className="hop-key partial" /> Partly reached <span className="hop-key held" /> Held
            </p>
          </section>

          <section className="card">
            <div className="card-head">
              <h2>The same door at several portcos</h2>
              <span className="scope">{scope}</span>
            </div>
            <p className="muted small">Remote-access services that face the internet at more than one portco. One standard (for example MFA) closes all of them. Public web sites are left out.</p>
            {entry.sharedDoors.length === 0 && <p className="muted">No remote-access service is shared across the portcos in {scope}.</p>}
            <ul className="list">
              {entry.sharedDoors.map((d) => (
                <li key={d.service}>
                  <span className={`pill ${d.severity}`}>{d.severity}</span> <strong>{d.service}</strong> <span className="muted small">· {d.companies.length} portcos</span>
                  <div className="small program-moves">
                    {d.companies.map((c) => (
                      <div key={`${c.id}:${c.host}`}>
                        {open(c.id, c.name)} <code>{c.host}</code>
                        {c.product && <span className="muted"> · {c.product}</span>}
                      </div>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </>
  );
}
