import type { SharedComponent } from "../lib/engineView";

interface Props {
  rows: SharedComponent[];
  scope: string;
  activeSector: string | null;
  sectorOf: Record<string, string>; // company name -> sector
}

/** The same package and version at more than one portco. One upgrade playbook covers all of them. */
export function SharedComponentsPanel({ rows, scope, activeSector, sectorOf }: Props) {
  function describe(companies: string[]) {
    if (!activeSector) return companies.join(", ");
    const inside = companies.filter((c) => sectorOf[c] === activeSector);
    const outside = companies.filter((c) => sectorOf[c] !== activeSector).map((c) => `${c} (${sectorOf[c]})`);
    return inside.join(", ") + (outside.length ? `; also ${outside.join(", ")}` : "");
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2>Components shared across portcos</h2>
        <span className="scope">{scope}</span>
      </div>
      <p className="muted small">Same package and version in more than one portco's software bill of materials.</p>
      {rows.length === 0 && (
        <p className="muted">{activeSector ? `No shared components touch ${activeSector} companies.` : "No component appears at more than one portco."}</p>
      )}
      <div className="table-wrap">
        {rows.length > 0 && (
          <table>
            <thead>
              <tr>
                <th>Component</th>
                <th>Supplier</th>
                <th>Portcos</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.component}>
                  <td>
                    <code>{r.component}</code>
                  </td>
                  <td>{r.vendor}</td>
                  <td>
                    {r.companies.length}: {describe(r.companies)}
                  </td>
                  <td>{r.critical ? <span className="pill critical">Critical vulnerability</span> : <span className="pill low">No critical issue</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}
