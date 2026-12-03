import type { Cliff, CliffBucket } from "../lib/resilienceView";
import { BUCKET_LABEL, whenText } from "../lib/resilienceView";
import { KpiRow } from "./KpiRow";
import { StatusTag } from "./ui";

interface Props {
  cliffs: Cliff[]; // cliffs touching the companies in scope, matched across the whole fund
  scope: string;
  portfolioSize: number;
  inScope: Set<string>; // company ids in the current sector filter
  filtered: boolean;
  onOpen: (id: string) => void;
}

const BUCKETS: CliffBucket[] = ["past", "90d", "12m", "later"];
const CATEGORY: Record<Cliff["category"], string> = { platform: "Platform", crypto: "Cryptography", certificate: "Certificate", supplier: "Package" };
const HORIZON_DAYS = 36 * 30.44; // the strip covers three years from the as-of date
const TICKS = [0, 12, 24, 36];

/** Where a cliff sits on the three-year strip, 0 to 100. Past cliffs pin to the left edge, far ones to the right. */
function position(c: Cliff): number {
  if (c.bucket === "past" || c.days === null) return c.bucket === "past" ? 0 : 100;
  return Math.max(0, Math.min(100, (100 * c.days) / HORIZON_DAYS));
}

/**
 * Fund deadlines: every dated cliff across the portfolio on one calendar. The same platform leaving support
 * at several portcos is one migration program and one extended-updates negotiation, so shared rows are marked.
 */
export function DeadlinesView({ cliffs, scope, portfolioSize, inScope, filtered, onOpen }: Props) {
  const past = cliffs.filter((c) => c.bucket === "past");
  const soon = cliffs.filter((c) => c.bucket === "90d");
  // A platform that is still fully supported at several portcos is not yet a program to run.
  const shared = cliffs.filter((c) => c.shared && c.status !== "safe");
  const largest = [...shared].filter((c) => c.category === "platform").sort((a, b) => b.systems - a.systems)[0];
  const nextShared = shared.find((c) => c.bucket !== "past" && c.days !== null);
  const sum = (xs: Cliff[]) => xs.reduce((t, c) => t + c.systems, 0);

  return (
    <>
      <KpiRow
        items={[
          { label: "Unsafe to run today", value: String(sum(past)), note: `systems across ${past.length} ${past.length === 1 ? "item" : "items"}, out of support or expired` },
          { label: "Due in 90 days", value: String(soon.length), note: `${sum(soon)} systems lose support or a certificate` },
          { label: "Shared across portcos", value: String(shared.length), note: "the same deadline at 2+ portcos" },
          {
            label: "Next shared deadline",
            value: nextShared ? (nextShared.days! <= 120 ? `${nextShared.days} days` : `${Math.round(nextShared.days! / 30.44)} months`) : "–",
            note: nextShared ? `${nextShared.label} · ${nextShared.companies.length} of ${portfolioSize} portcos` : "none dated",
          },
          { label: "Largest shared program", value: largest ? String(largest.systems) : "–", note: largest ? `systems on ${largest.label}` : "no shared platform" },
        ]}
      />

      <section className="card">
        <div className="card-head">
          <h2>Deadline calendar</h2>
          <span className="scope">{scope}</span>
        </div>
        <p className="muted small">
          Each row is one thing that stops being safe to run. The strip runs three years from today. A row marked "One program" is the same deadline at several portcos: plan
          one migration and negotiate extended updates once.
        </p>
        {cliffs.length === 0 && <p className="muted">No dated deadlines recorded for {scope}.</p>}
        {cliffs.length > 0 && (
          <div className="tl-axis" aria-hidden="true">
            <div />
            <div className="tl-scale">
              {TICKS.map((m) => (
                <span key={m} style={{ left: `${(100 * m) / 36}%` }}>
                  {m === 0 ? "Today" : `${m} mo`}
                </span>
              ))}
            </div>
          </div>
        )}
        {BUCKETS.map((b) => {
          const rows = cliffs.filter((c) => c.bucket === b);
          if (!rows.length) return null;
          return (
            <div key={b} className="tl-group">
              <h3>
                {BUCKET_LABEL[b]} <span className="muted">· {rows.length}</span>
              </h3>
              {rows.map((c) => (
                <div className="tl-row" key={c.key}>
                  <div className="tl-what">
                    <div>
                      <StatusTag status={c.status} /> <strong>{c.label}</strong> {c.shared && c.status !== "safe" && <span className="pill program">One program</span>}
                    </div>
                    <div className="muted small">
                      {CATEGORY[c.category]} · {whenText(c)} · {c.systems} {c.systems === 1 ? "system" : "systems"}
                    </div>
                    <div className="small tl-who">
                      {c.companies.map((co, i) => (
                        <span key={co.id}>
                          {i > 0 && ", "}
                          <button type="button" className="linkbtn" onClick={() => onOpen(co.id)}>
                            {co.name}
                          </button>
                          {c.companies.length > 1 && <span className="muted"> ({co.systems})</span>}
                          {filtered && !inScope.has(co.id) && <span className="muted"> · outside filter</span>}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="tl-track" role="img" aria-label={`${c.label}: ${whenText(c)}`} title={`${c.label}: ${whenText(c)}`}>
                    {TICKS.map((m) => (
                      <i key={m} className="tl-tick" style={{ left: `${(100 * m) / 36}%` }} />
                    ))}
                    <span className={`tl-dot ${c.status}`} style={{ left: `${position(c)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          );
        })}
        <p className="legend small muted">
          <span className="tl-dot unsafe-now inline" /> Unsafe now <span className="tl-dot ending inline" /> Ending <span className="tl-dot extended inline" /> On extended updates{" "}
          <span className="tl-dot safe inline" /> Supported
        </p>
      </section>
    </>
  );
}
