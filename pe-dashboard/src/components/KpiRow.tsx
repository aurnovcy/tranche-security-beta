interface Kpi {
  label: string;
  value: string;
  note?: string;
}

export function KpiRow({ items }: { items: Kpi[] }) {
  return (
    <section className="kpis">
      {items.map((k) => (
        <div className="card kpi" key={k.label}>
          <div className="muted small">{k.label}</div>
          <div className="kpi-value">{k.value}</div>
          {k.note && <div className="muted small">{k.note}</div>}
        </div>
      ))}
    </section>
  );
}
