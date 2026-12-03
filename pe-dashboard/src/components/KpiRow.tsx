interface Kpi {
  label: string;
  value: string;
  note?: string;
}

/** A word such as "Recoverability" is set smaller than a number so it fits its tile. */
export function kpiValueClass(value: string | number | null): string {
  return String(value ?? "").length > 9 ? "kpi-value word" : "kpi-value";
}

export function KpiRow({ items }: { items: Kpi[] }) {
  return (
    <section className="kpis">
      {items.map((k) => (
        <div className="card kpi" key={k.label}>
          <div className="muted small">{k.label}</div>
          <div className={kpiValueClass(k.value)}>{k.value}</div>
          {k.note && <div className="muted small">{k.note}</div>}
        </div>
      ))}
    </section>
  );
}
