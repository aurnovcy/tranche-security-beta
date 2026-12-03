import type { CompanyAssessment } from "../engine/assessmentTypes";
import type { CompanyContext } from "../lib/crossPortfolio";
import { countBySeverity, riskBand } from "../lib/crossPortfolio";
import type { CompanyResilienceContext } from "../lib/resilienceView";
import { PILLAR_LABEL } from "../lib/resilienceView";
import { ResilienceBrief } from "./ResilienceBrief";
import { BandTag } from "./ui";

interface Props {
  ctx: CompanyContext;
  assessment?: CompanyAssessment; // present when the risk engine is the data source
  resCtx?: CompanyResilienceContext | null; // present when the engine supplies resilience
  onBack: () => void;
}

function signed(n: number) {
  return `${n >= 0 ? "+" : ""}${n}`;
}

/**
 * One portco, seen by its owner. The top half is relative (rank, gap to the portfolio, what it shares
 * with sibling portcos); the bottom half is the company's own detail so the owner can brief its CEO.
 */
export function CompanyDetail({ ctx, assessment, resCtx, onBack }: Props) {
  const c = ctx.company;
  const r = resCtx && assessment?.resilience ? assessment.resilience : null;
  const q = assessment?.quantum;
  const k = assessment?.controls;
  const band = riskBand(c.riskScore);
  const sev = countBySeverity(c);
  const scoreDelta = `${signed(ctx.delta)} vs portfolio average ${ctx.portfolioAverage}`;
  const sectorLine = ctx.sectorSize > 1 ? ` · ${c.sector} average ${ctx.sectorAverage} (${ctx.sectorSize} portcos)` : "";

  return (
    <>
      <nav className="backnav">
        <button type="button" className="linkbtn" onClick={onBack}>
          ← Back to portfolio
        </button>
      </nav>

      <header className="masthead">
        <p className="kicker">
          <img className="logo-mark" src="/favicon.svg" alt="" />
          Company dossier · {c.sector}
        </p>
        <h1>{c.name}</h1>
        {r && resCtx ? (
          <>
            <p className="standfirst">
              {r.verdict} {r.outlook}
            </p>
            <p className="muted">
              {resCtx.rank === 1 ? "Least resilient" : resCtx.rank === resCtx.of ? "Most resilient" : `Ranked ${resCtx.rank}`} of {resCtx.of} portcos
              {r.score !== null && resCtx.fundAverage !== null && ` · ${signed(r.score - resCtx.fundAverage)} vs fund average ${resCtx.fundAverage}`} · as of {r.asOf.slice(0, 10)}
            </p>
          </>
        ) : (
          <p className="muted">
            Ranked {ctx.rank} of {ctx.of} by risk · {scoreDelta}
            {sectorLine}
          </p>
        )}
      </header>

      {r && resCtx && (
        <>
          <section className="kpis">
            <div className="card kpi">
              <div className="muted small">Resilience</div>
              <div className="kpi-value">{r.score ?? "–"}</div>
              <div className="muted small">
                <BandTag band={r.band} /> · target {r.target}
              </div>
            </div>
            <div className="card kpi">
              <div className="muted small">After the top three moves</div>
              <div className="kpi-value">{r.plan.projected ?? "–"}</div>
              <div className="muted small">
                {r.plan.projected !== null && r.score !== null ? `${signed(r.plan.projected - r.score)} points${r.plan.projected >= r.target ? ", reaches target" : `, ${r.target - r.plan.projected} short of target`}` : "not scored"}
              </div>
            </div>
            <div className="card kpi">
              <div className="muted small">Capped by</div>
              <div className="kpi-value word">{r.weakest ? PILLAR_LABEL[r.weakest] : "–"}</div>
              <div className="muted small">{r.weakest ? `pillar score ${r.pillars[r.weakest].score}` : "no pillar measured"}</div>
            </div>
            {k && (
              <div className="card kpi">
                <div className="muted small">Network exposure</div>
                <div className="kpi-value">{k.exposureScore}</div>
                <div className="muted small">0–100, higher is more exposed · {k.segmentation.coveragePct}% segmented</div>
              </div>
            )}
            {q && (
              <div className="card kpi">
                <div className="muted small">Quantum safe</div>
                <div className="kpi-value">{q.safePct}%</div>
                <div className="muted small">
                  {q.protected} of {q.endpointCount} endpoints · {q.exposed} exposed now
                </div>
              </div>
            )}
          </section>
          <ResilienceBrief resilience={r} ctx={resCtx} />
          <h2 className="divider">Evidence: risk score, findings, and third parties</h2>
          <p className="muted small">
            The earlier risk score counts open findings (0 to 100, higher is riskier). Ranked {ctx.rank} of {ctx.of} by risk · {scoreDelta}
            {sectorLine}
          </p>
        </>
      )}

      <section className="kpis">
        <div className="card kpi">
          <div className="muted small">Risk score</div>
          <div className="kpi-value">{c.riskScore}</div>
          <div className="muted small">
            <span className={`pill band-${band.toLowerCase()}`}>{band}</span>
            {assessment && ` · software ${Math.round(assessment.scores.software)} · crypto ${Math.round(assessment.scores.crypto)}`}
          </div>
        </div>
        <div className="card kpi">
          <div className="muted small">Critical / high findings</div>
          <div className="kpi-value">
            {sev.critical} / {sev.high}
          </div>
          <div className="muted small">{c.findings.length} open in total</div>
        </div>
        <div className="card kpi">
          <div className="muted small">Shared with other portcos</div>
          <div className="kpi-value">{ctx.sharedFindings.length}</div>
          <div className="muted small">vulnerabilities also open elsewhere in the fund</div>
        </div>
        <div className="card kpi">
          <div className="muted small">Vendors in common</div>
          <div className="kpi-value">
            {ctx.sharedVendors.length} of {c.vendors.length}
          </div>
          <div className="muted small">a vendor incident here would reach other portcos</div>
        </div>
        {assessment && (
          <>
            <div className="card kpi">
              <div className="muted small">Endpoints ready</div>
              <div className="kpi-value">{assessment.crypto.readyPct}%</div>
              <div className="muted small">
                {assessment.crypto.ready} of {assessment.crypto.endpointCount} TLS endpoints
              </div>
            </div>
            <div className="card kpi">
              <div className="muted small">Dependencies clean</div>
              <div className="kpi-value">{assessment.dependencies.readyPct}%</div>
              <div className="muted small">
                {assessment.dependencies.clean} of {assessment.dependencies.total} packages
              </div>
            </div>
          </>
        )}
      </section>

      <div className="grid">
        <section className="card">
          <h2>What this portco shares with the fund</h2>
          <p className="muted small">Fixes here may also close exposure at sibling companies.</p>
          {ctx.sharedFindings.length === 0 && ctx.sharedVendors.length === 0 && <p className="muted">Nothing in common with other portcos.</p>}
          <ul className="list">
            {ctx.sharedFindings.map((r) => (
              <li key={r.key}>
                <strong>{r.label}</strong>
                <div className="muted small">
                  {r.key} · also at {r.others.join(", ")}
                </div>
              </li>
            ))}
            {ctx.sharedVendors.map((r) => (
              <li key={r.key}>
                <strong>{r.label}</strong> <span className="muted small">vendor</span>
                <div className="muted small">also used by {r.others.join(", ")}</div>
              </li>
            ))}
          </ul>
        </section>

        <section className="card">
          <h2>{assessment ? "Fixes ranked by impact" : "Findings"}</h2>
          <p className="muted small">
            {assessment ? "Score reduction is the exact drop in the risk score if the fix is completed." : "Sorted by severity."}
          </p>
          {assessment ? (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Fix</th>
                    <th>Area</th>
                    <th>Effort</th>
                    <th>Score drop</th>
                  </tr>
                </thead>
                <tbody>
                  {assessment.actions.map((a) => (
                    <tr key={a.id}>
                      <td>
                        {a.action}
                        <div className="muted small">{a.title}</div>
                      </td>
                      <td>{a.area}</td>
                      <td>{a.effort}</td>
                      <td className="bar-value">−{a.scoreReduction}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ul className="list">
              {[...c.findings]
                .sort((a, b) => ["critical", "high", "medium", "low"].indexOf(a.severity) - ["critical", "high", "medium", "low"].indexOf(b.severity))
                .map((f) => (
                  <li key={f.id}>
                    <span className={`pill ${f.severity}`}>{f.severity}</span> <strong>{f.title}</strong>
                    <div className="muted small">
                      {f.category}
                      {f.cve && ` · ${f.cve}`}
                    </div>
                  </li>
                ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid">
        <section className="card">
          <h2>Third parties and suppliers</h2>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Vendor</th>
                  <th>Category</th>
                  <th>{assessment ? "Tier" : "Critical"}</th>
                  <th>{assessment ? "Components" : "Shared with"}</th>
                </tr>
              </thead>
              <tbody>
                {assessment
                  ? assessment.vendors.map((v) => (
                      <tr key={v.vendor}>
                        <td>{v.vendor}</td>
                        <td>Software supplier</td>
                        <td>
                          <span className={`pill ${v.tier === "act" ? "critical" : v.tier === "watch" ? "high" : "low"}`}>{v.tier}</span>
                        </td>
                        <td>
                          <code>{v.components.join(", ")}</code>
                        </td>
                      </tr>
                    ))
                  : c.vendors.map((v) => {
                      const shared = ctx.sharedVendors.find((r) => r.key === v.name.trim().toLowerCase());
                      return (
                        <tr key={v.name}>
                          <td>{v.name}</td>
                          <td>{v.category}</td>
                          <td>{v.critical ? "Yes" : "No"}</td>
                          <td className="muted small">{shared ? shared.others.join(", ") : "–"}</td>
                        </tr>
                      );
                    })}
              </tbody>
            </table>
          </div>
        </section>

        {assessment && (
          <section className="card">
            <h2>TLS and certificate hygiene</h2>
            <p className="muted small">Readiness is the worst of each endpoint's checks.</p>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Endpoint</th>
                    <th>Exposure</th>
                    <th>TLS</th>
                    <th>Key</th>
                    <th>Readiness</th>
                  </tr>
                </thead>
                <tbody>
                  {assessment.crypto.endpoints.map((e) => (
                    <tr key={e.location}>
                      <td>
                        <code>{e.location}</code>
                      </td>
                      <td>{e.exposure}</td>
                      <td>{e.tls ?? "–"}</td>
                      <td>{e.key ? `${e.key.algorithm}${e.key.bits ? ` ${e.key.bits}` : ""}` : "–"}</td>
                      <td>
                        <span className={`pill ${e.readiness === "remediate" ? "critical" : e.readiness === "partial" ? "high" : "low"}`}>{e.readiness}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
