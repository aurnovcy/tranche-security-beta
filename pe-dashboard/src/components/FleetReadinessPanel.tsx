import type { FleetReadiness } from "../lib/engineView";

interface Props {
  fleet: FleetReadiness;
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

/** Fleet-wide crypto (TLS endpoint) and dependency readiness, summed across the portcos in scope. */
export function FleetReadinessPanel({ fleet, scope }: Props) {
  return (
    <section className="card">
      <div className="card-head">
        <h2>Readiness across the fund</h2>
        <span className="scope">{scope}</span>
      </div>
      <p className="muted small">
        {fleet.endpoints} TLS endpoints and {fleet.dependencies} software dependencies. Counts are summed across portcos, not averaged.
      </p>
      <Segment label="Endpoints ready" count={fleet.ready} total={fleet.endpoints} className="" />
      <Segment label="Endpoints partial" count={fleet.partial} total={fleet.endpoints} className="partial" />
      <Segment label="Endpoints to remediate" count={fleet.remediate} total={fleet.endpoints} className="flag" />
      <Segment label="Dependencies clean" count={fleet.clean} total={fleet.dependencies} className="" />
      <p className="muted small">
        {fleet.pqcPlanned} endpoints use quantum-vulnerable keys (RSA, ECDSA, ECDH, DH) and need a post-quantum plan.
      </p>
    </section>
  );
}
