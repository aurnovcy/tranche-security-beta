import type { FundResilience, Playbook, RankedMove } from "../lib/resilienceView";
import { PILLAR_LABEL } from "../lib/resilienceView";
import { KpiRow } from "./KpiRow";
import { BandTag, PillarTag, ScoreBar, ScoreLegend } from "./ui";

interface Props {
  fund: FundResilience;
  playbooks: Playbook[];
  moves: RankedMove[];
  scope: string;
  onOpen: (id: string) => void;
}

const SHOW_MOVES = 12;

/**
 * Fund plan: where the next unit of effort buys the most resilience. Three parts: how far three moves take
 * each portco, the programs that repeat across portcos, and every move ranked by gain per effort.
 */
export function FundPlanView({ fund, playbooks, moves, scope, onOpen }: Props) {
  const shared = playbooks.filter((p) => p.shared);
  const low = moves.filter((m) => m.effort === "low");
  const lift = fund.average !== null && fund.projectedAverage !== null ? fund.projectedAverage - fund.average : 0;
  const best = moves[0];

  return (
    <>
      <KpiRow
        items={[
          { label: "Fund resilience", value: `${fund.average ?? "–"} → ${fund.projectedAverage ?? "–"}`, note: `+${lift} if each portco completes its top three moves` },
          { label: "At target", value: `${fund.meeting} → ${fund.meetingAfter}`, note: `of ${fund.scored} portcos${fund.target != null ? `, target ${fund.target}` : ""}` },
          { label: "Programs spanning portcos", value: String(shared.length), note: "the same move in 2+ plans" },
          { label: "Low-effort moves", value: String(low.length), note: `of ${moves.length} moves in the fund` },
          { label: "Largest single move", value: best ? `+${best.gain}` : "–", note: best ? `${best.companyName}: ${best.short}` : "no moves" },
        ]}
      />

      <section className="card">
        <div className="card-head">
          <h2>Where three moves take each portco</h2>
          <span className="scope">{scope}</span>
        </div>
        <p className="muted small">The projection applies each company's top three moves together and recomputes the score, so it is exact and not a sum of gains.</p>
        {fund.rows.map((r) => {
          const after = r.projected !== null && r.score !== null && r.projected > r.score ? r.projected : null;
          return (
            <div className="lift-row" key={r.id}>
              <div className="lift-name">
                <button type="button" className="linkbtn" onClick={() => onOpen(r.id)}>
                  {r.name}
                </button>
                <div className="muted small">{r.weakest ? `Capped by ${PILLAR_LABEL[r.weakest].toLowerCase()}` : "Not scored"}</div>
              </div>
              <ScoreBar score={r.score} projected={after} target={r.target} label={`${r.name}: ${r.score} now${after ? `, ${after} after three moves` : ""}, target ${r.target}`} />
              <div className="lift-value">
                <span className="num">{r.score ?? "–"}</span>
                {after !== null && (
                  <>
                    {" → "}
                    <span className="num">{after}</span>
                  </>
                )}{" "}
                <BandTag band={after !== null ? (after >= r.target ? "meets" : after >= r.target - 10 ? "near" : "below") : r.band} />
              </div>
            </div>
          );
        })}
        <ScoreLegend projected target={fund.target} />
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Programs that span portcos</h2>
          <span className="scope">{scope}</span>
        </div>
        <p className="muted small">
          The same move appears in several portcos' plans. Run each as one fund program: one playbook, one vendor conversation, one owner at the fund. Points are each
          company's exact score gain from that move alone.
        </p>
        {shared.length === 0 && <p className="muted">No move repeats across the portcos in {scope}.</p>}
        <ul className="list">
          {shared.map((p) => (
            <li key={p.key} className="program">
              <div className="program-head">
                <span>
                  <strong>{p.label}</strong> <PillarTag pillar={p.pillar} />
                </span>
                <span className="muted small">
                  {p.companies.length} portcos · <span className="num">+{p.totalGain}</span> points in total
                </span>
              </div>
              <div className="program-moves small">
                {p.moves.map((m, i) => (
                  <div key={`${m.id}:${i}`}>
                    <button type="button" className="linkbtn" onClick={() => onOpen(m.id)}>
                      {m.name}
                    </button>{" "}
                    <span className="num">+{m.gain}</span> <span className="muted">· {m.effort} effort · {m.text}</span>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>Every move, ranked by gain per effort</h2>
          <span className="scope">{scope}</span>
        </div>
        <p className="muted small">
          Showing the top {Math.min(SHOW_MOVES, moves.length)} of {moves.length}. Gain is the exact rise in that company's score when the move alone is completed. Gains at
          one company do not simply add up.
        </p>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Move</th>
                <th>Portco</th>
                <th>Pillar</th>
                <th>Owner</th>
                <th>Effort</th>
                <th>Gain</th>
              </tr>
            </thead>
            <tbody>
              {moves.slice(0, SHOW_MOVES).map((m) => (
                <tr key={`${m.companyId}:${m.id}`}>
                  <td>
                    {m.text}
                    <div className="muted small">{m.buys}</div>
                  </td>
                  <td>
                    <button type="button" className="linkbtn" onClick={() => onOpen(m.companyId)}>
                      {m.companyName}
                    </button>
                  </td>
                  <td>{PILLAR_LABEL[m.pillar]}</td>
                  <td>{m.owner}</td>
                  <td>{m.effort}</td>
                  <td className="num-cell">
                    <span className="num">+{m.gain}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
