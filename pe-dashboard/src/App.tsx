import data from "./data/mockPortfolio.json";
import type { Portfolio } from "./types";
import { averageRisk, sharedVulnerabilities, vendorConcentration } from "./lib/crossPortfolio";
import { KpiRow } from "./components/KpiRow";
import { VendorConcentrationPanel } from "./components/VendorConcentrationPanel";
import { SharedVulnsPanel } from "./components/SharedVulnsPanel";
import { CompanyTable } from "./components/CompanyTable";

// Swap this for the risk engine's output once it's ready.
const portfolio = data as Portfolio;

export default function App() {
  const vendors = vendorConcentration(portfolio);
  const shared = sharedVulnerabilities(portfolio);
  const critical = portfolio.companies.reduce(
    (n, c) => n + c.findings.filter((f) => f.severity === "critical").length,
    0
  );

  return (
    <main>
      <header>
        <h1>Portfolio cyber risk</h1>
        <p className="muted">
          {portfolio.fund} · {portfolio.companies.length} portfolio companies · mock data
        </p>
      </header>

      <KpiRow
        items={[
          { label: "Average risk score", value: String(averageRisk(portfolio)) },
          { label: "Open critical findings", value: String(critical) },
          { label: "Top vendor concentration", value: vendors[0] ? `${Math.round(vendors[0].share * 100)}%` : "–", note: vendors[0]?.vendor },
          { label: "Shared vulnerabilities", value: String(shared.length) },
        ]}
      />

      <div className="grid">
        <VendorConcentrationPanel rows={vendors} threshold={0.5} />
        <SharedVulnsPanel rows={shared} />
      </div>

      <CompanyTable companies={portfolio.companies} />
    </main>
  );
}
