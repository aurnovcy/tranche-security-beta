// Loads every risk-engine/out/<companyId>/assessment.json at build time.
// Re-run `node risk-engine/src/assess.mjs` from the repo root to refresh them.
import type { CompanyAssessment } from "../engine/assessmentTypes";

const modules = import.meta.glob("../../../risk-engine/out/*/assessment.json", {
  eager: true,
  import: "default",
}) as Record<string, CompanyAssessment>;

export const engineAssessments: CompanyAssessment[] = Object.keys(modules)
  .sort()
  .map((k) => modules[k]);
