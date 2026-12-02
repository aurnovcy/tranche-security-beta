// Cross-portfolio signals that only exist in the v0.2 assessment data (not in the v0.1 contract):
// the same package version at several portcos, and fleet-wide crypto and dependency readiness.
import type { CompanyAssessment } from "../engine/assessmentTypes";
import { UNKNOWN_SUPPLIER } from "./fromAssessments";

export interface SharedComponent {
  component: string; // "axios@0.21.1"
  vendor: string;
  companies: string[]; // company names, sorted
  critical: boolean; // some portco lists it as a vulnerable purl
}

/** "name@1.2.3" or "@scope/name@1.2.3" -> "pkg:npm/name@1.2.3" (scoped "@" encoded as %40), matching the engine. */
export function purlOf(listed: string): string | null {
  const at = listed.lastIndexOf("@");
  if (at <= 0) return null;
  const name = listed.slice(0, at).replace(/^@/, "%40");
  return `pkg:npm/${name}@${listed.slice(at + 1)}`;
}

/** The same package and version at two or more portcos. One upgrade playbook covers all of them. */
export function sharedComponents(assessments: CompanyAssessment[]): SharedComponent[] {
  const vulnerable = new Set(assessments.flatMap((a) => a.vulnerablePurls));
  const map = new Map<string, { vendor: string; companies: Set<string> }>();
  for (const a of assessments) {
    for (const v of a.vendors) {
      for (const listed of v.components) {
        const row = map.get(listed) ?? { vendor: v.vendor, companies: new Set<string>() };
        if (row.vendor === UNKNOWN_SUPPLIER && v.vendor !== UNKNOWN_SUPPLIER) row.vendor = v.vendor;
        row.companies.add(a.name);
        map.set(listed, row);
      }
    }
  }
  return [...map.entries()]
    .filter(([, r]) => r.companies.size > 1)
    .map(([component, r]) => ({
      component,
      vendor: r.vendor,
      companies: [...r.companies].sort(),
      critical: vulnerable.has(purlOf(component) ?? ""),
    }))
    .sort(
      (x, y) =>
        Number(y.critical) - Number(x.critical) || y.companies.length - x.companies.length || x.component.localeCompare(y.component),
    );
}

export interface FleetReadiness {
  endpoints: number;
  ready: number;
  partial: number;
  remediate: number;
  endpointsReadyPct: number;
  dependencies: number;
  clean: number;
  dependenciesReadyPct: number;
  pqcPlanned: number;
}

/** Sums each portco's readiness counts. Percentages are of the fleet, not an average of company percentages. */
export function fleetReadiness(assessments: CompanyAssessment[]): FleetReadiness {
  const f: FleetReadiness = {
    endpoints: 0,
    ready: 0,
    partial: 0,
    remediate: 0,
    endpointsReadyPct: 0,
    dependencies: 0,
    clean: 0,
    dependenciesReadyPct: 0,
    pqcPlanned: 0,
  };
  for (const a of assessments) {
    f.endpoints += a.crypto.endpointCount;
    f.ready += a.crypto.ready;
    f.partial += a.crypto.partial;
    f.remediate += a.crypto.remediate;
    f.pqcPlanned += a.crypto.pqcPlanned;
    f.dependencies += a.dependencies.total;
    f.clean += a.dependencies.clean;
  }
  f.endpointsReadyPct = f.endpoints ? Math.round((100 * f.ready) / f.endpoints) : 0;
  f.dependenciesReadyPct = f.dependencies ? Math.round((100 * f.clean) / f.dependencies) : 0;
  return f;
}
