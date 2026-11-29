// GitHub connector: reads a repository's SBOM from the dependency graph and writes sbom.json
// into a company's input folder. The risk engine then uses it instead of a lockfile.
//
// Run from the repo root:
//   GITHUB_TOKEN=<token> node customer-agents/connectors/github.mjs <owner>/<repo> <companyFolder>
// On Windows PowerShell:  $env:GITHUB_TOKEN = "<token>"  then the same command.

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** Pulls the package name, version, and purl out of a purl such as pkg:npm/%40scope/name@1.2.3. */
export function parsePurl(purl) {
  const m = /^pkg:([^/]+)\/(.+)@([^@/]+)$/.exec(purl ?? "");
  if (!m) return null;
  const name = decodeURIComponent(m[2]);
  return { ecosystem: m[1], name, version: m[3], purl };
}

/** Converts a GitHub dependency-graph SPDX document into the SBOM component list. */
export function spdxToComponents(doc, { internetFacing = [], suppliers = {} } = {}) {
  const exposed = new Set(internetFacing);
  const components = [];
  for (const pkg of doc?.sbom?.packages ?? doc?.packages ?? []) {
    const ref = (pkg.externalRefs ?? []).find((r) => r.referenceType === "purl");
    const parsed = parsePurl(ref?.referenceLocator);
    if (!parsed) continue; // the repository itself and anything without a package URL
    const supplier = pkg.supplier && pkg.supplier !== "NOASSERTION" ? pkg.supplier.replace(/^Organization:\s*/, "") : null;
    components.push({
      name: parsed.name,
      version: parsed.version,
      purl: parsed.purl,
      supplier: suppliers[parsed.name] ?? supplier,
      exposure: exposed.has(parsed.name) ? "internet" : "internal",
      license: pkg.licenseConcluded && pkg.licenseConcluded !== "NOASSERTION" ? pkg.licenseConcluded : null,
    });
  }
  return { components };
}

/** Calls the GitHub REST API. fetchImpl is injectable so tests can stub the response. */
export async function fetchSbom({ owner, repo, token, meta = {}, fetchImpl = fetch }) {
  const url = `https://api.github.com/repos/${owner}/${repo}/dependency-graph/sbom`;
  const res = await fetchImpl(url, {
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
      "X-GitHub-Api-Version": "2022-11-28",
    },
  });
  if (!res.ok) {
    throw new Error(`GitHub returned ${res.status} for ${owner}/${repo}. Check the token scope and that the dependency graph is on.`);
  }
  return spdxToComponents(await res.json(), meta);
}

async function main() {
  const [repoArg, folderArg] = process.argv.slice(2);
  const token = process.env.GITHUB_TOKEN;
  if (!repoArg || !folderArg || !token) {
    console.error("Usage: GITHUB_TOKEN=<token> node customer-agents/connectors/github.mjs <owner>/<repo> <companyFolder>");
    process.exit(1);
  }
  const [owner, repo] = repoArg.split("/");
  const folder = resolve(folderArg);
  const meta = JSON.parse(readFileSync(join(folder, "meta.json"), "utf8"));
  const sbom = await fetchSbom({ owner, repo, token, meta });
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "sbom.json"), JSON.stringify(sbom, null, 2) + "\n");
  console.log(`Wrote ${sbom.components.length} components to ${join(folder, "sbom.json")}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
