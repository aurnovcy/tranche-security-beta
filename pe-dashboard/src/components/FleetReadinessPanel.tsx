import type { FleetReadiness } from "../lib/engineView";
import type { FleetQuantum } from "../lib/resilienceView";

interface Props {
  fleet: FleetReadiness;
  quantum?: FleetQuantum | null;
  scope: string;
}

function Segment({ label, count, total, className }: { label: string; count: number; total: number; className: string }) {
  const pct = total ? Math.round((100 * count) / total) : 0;
  return (
    <div className="bar-row">
      <div className="bar-label">{label}</div>
      <div className="bar-track">
        <div className={`bar-fill ${className}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="bar-value">
        {count} of {total}
      </div>
    </div>
  );
}

/** Quantum Safe status and TLS hygiene, summed across the portcos in scope. */
export function FleetReadinessPanel({ fleet, quantum, scope }: Props) {
  const parts = quantum
    ? [
        { key: "protected", label: "Hybrid ML-KEM", n: quantum.protected },
        { key: "classical", label: "Classical, inside the margin", n: quantum.classical },
        { key: "blocked", label: "Needs TLS 1.3 first", n: quantum.blocked },
        { key: "exposed", label: "Exposed now", n: quantum.exposed },
      ]
    : [];
  return (
    <section className="card">
      <div className="card-head">
        <h2>{quantum ? "Quantum Safe across the fund" : "Readiness across the fund"}</h2>
        <span className="scope">{scope}</span>
      </div>
      {quantum && (
        <>
          <p className="muted small">
            {quantum.protected} of {quantum.endpoints} endpoints use hybrid ML-KEM key exchange. {quantum.harvestNowDecryptLater} carry data that must stay confidential past{" "}
            {quantum.planningYear ?? 2030}, so traffic recorded today can be decrypted later.
          </p>
          <div className="stack" role="img" aria-label={parts.map((p) => `${p.label}: ${p.n}`).join(", ")}>
            {parts
              .filter((p) => p.n > 0)
              .map((p) => (
                <div key={p.key} className={`stack-seg q-${p.key}`} style={{ flexGrow: p.n }} title={`${p.label}: ${p.n} of ${quantum.endpoints}`} />
              ))}
          </div>
          <ul className="stack-legend small">
            {parts.map((p) => (
              <li key={p.key}>
                <span className={`swatch q-${p.key}`} /> {p.label} <span className="num">{p.n}</span>
              </li>
            ))}
          </ul>
          <h3>TLS and certificate hygiene</h3>
        </>
      )}
      <p className="muted small">
        {fleet.endpoints} TLS endpoints and {fleet.dependencies} software dependencies. Counts are summed across portcos, not averaged.
      </p>
      <Segment label="Endpoints ready" count={fleet.ready} total={fleet.endpoints} className="" />
      <Segment label="Endpoints partial" count={fleet.partial} total={fleet.endpoints} className="partial" />
      <Segment label="Endpoints to remediate" count={fleet.remediate} total={fleet.endpoints} className="flag" />
      <Segment label="Dependencies clean" count={fleet.clean} total={fleet.dependencies} className="" />
      {!quantum && (
        <p className="muted small">
          {fleet.pqcPlanned} endpoints use quantum-vulnerable keys (RSA, ECDSA, ECDH, DH) and need a post-quantum plan.
        </p>
      )}
    </section>
  );
}
