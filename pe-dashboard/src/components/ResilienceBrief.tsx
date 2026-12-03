import type { Resilience } from "../engine/assessmentTypes";
import type { CompanyResilienceContext } from "../lib/resilienceView";
import { PILLARS, PILLAR_LABEL, PILLAR_QUESTION, daysBetween, whenText } from "../lib/resilienceView";
import { PillarTag, ScoreBar, StatusTag } from "./ui";

interface Props {
  resilience: Resilience;
  ctx: CompanyResilienceContext;
}

const TARGET_TEXT = { met: "Met", "not-met": "Not met", "not-measured": "Not measured" } as const;
const TARGET_CLASS = { met: "low", "not-met": "critical", "not-measured": "medium" } as const;

/**
 * The resilience half of a company dossier: the four pillars, the plan with exact gains, the targets,
 * and the runway. Each move and each cliff names the sibling portcos that share it.
 */
export function ResilienceBrief({ resilience: r, ctx }: Props) {
  const also = (names: string[] | undefined) => (names && names.length ? <div className="small shared-note">Also at {names.join(", ")}: one fund program</div> : null);
  const runway = r.runway.filter((x) => x.status !== "safe");

  return (
    <>
      <div className="grid">
        <section className="card">
          <h2>The four pillars</h2>
          <p className="muted small">
            The score is a geometric mean, so the weakest pillar caps it. Confidence is {r.confidence}
            {r.confidenceReasons.length ? `: ${r.confidenceReasons.join(" ")}` : "."}
          </p>
          {PILLARS.map((p) => {
            const pillar = r.pillars[p];
            return (
              <div className="pillar-row" key={p}>
                <div className="pillar-head">
                  <span>
                    <strong>{PILLAR_LABEL[p]}</strong> <span className="muted small">· {PILLAR_QUESTION[p].toLowerCase()}</span>
                  </span>
                  <span>
                    {pillar.weakest && <span className="pill critical">Weakest</span>} {pillar.score !== null && !pillar.measured && <span className="pill medium">Estimated</span>}{" "}
                    <span className="num big">{pillar.score ?? "–"}</span>
                  </span>
                </div>
                {pillar.score !== null && <ScoreBar score={pillar.score} target={r.target} flag={pillar.weakest} label={`${PILLAR_LABEL[p]} ${pillar.score} of 100, target ${r.target}`} />}
                <div className="small">{pillar.headline}</div>
                {pillar.detail && <div className="muted small">{pillar.detail}</div>}
              </div>
            );
          })}
        </section>

        <section className="card">
          <h2>Plan: moves ranked by gain per effort</h2>
          <p className="muted small">
            Gain is the exact rise in the resilience score when that move alone is completed.
            {r.plan.projected !== null && r.score !== null && r.plan.projected > r.score && ` The top three together reach ${r.plan.projected}.`}
          </p>
          {r.plan.moves.length === 0 && <p className="muted">No move raises the score.</p>}
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Move</th>
                  <th>Pillar</th>
                  <th>Effort</th>
                  <th>Gain</th>
                </tr>
              </thead>
              <tbody>
                {r.plan.moves.map((m) => (
                  <tr key={m.id}>
                    <td>
                      {m.text}
                      <div className="muted small">
                        {m.buys} · {m.owner}
                      </div>
                      {also(ctx.moveSiblings[m.id])}
                    </td>
                    <td>
                      <PillarTag pillar={m.pillar} />
                    </td>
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
      </div>

      <div className="grid">
        <section className="card">
          <h2>Runway: what stops being safe to run</h2>
          <p className="muted small">Platforms, certificates, packages, and cryptography with a date on them. Supported platforms are left out.</p>
          {runway.length === 0 && <p className="muted">Nothing is out of support or about to be.</p>}
          <ul className="list">
            {runway.map((x) => (
              <li key={x.id}>
                <StatusTag status={x.status} /> <strong>{x.label}</strong>{" "}
                <span className="muted small">
                  · {x.systems} {x.systems === 1 ? "system" : "systems"}
                  {x.environment ? ` · ${x.environment}` : ""}
                </span>
                <div className="muted small">
                  {x.detail}
                  {x.endsAt && x.status !== "unsafe-now" ? ` · ${whenText({ days: daysBetween(r.asOf, x.endsAt), status: x.status, endsAt: x.endsAt }).split(" · ").pop()}` : ""}
                </div>
                {also(ctx.cliffSiblings[x.id])}
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2>Targets</h2>
          <p className="muted small">The bar the board holds this company to.</p>
          <ul className="list">
            {r.targets.map((t) => (
              <li key={t.id}>
                <span className={`pill ${TARGET_CLASS[t.status]}`}>{TARGET_TEXT[t.status]}</span> <strong>{t.label}</strong>
                <div className="muted small">{t.detail}</div>
              </li>
            ))}
          </ul>
          {r.assumptions.length > 0 && (
            <>
              <h3>Assumptions behind the score</h3>
              <ul className="plain small muted">
                {r.assumptions.map((a) => (
                  <li key={a}>{a}</li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>
    </>
  );
}
