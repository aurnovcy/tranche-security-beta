// Connector catalog. Each entry says what the connector provides, what the customer must set up,
// and where its status stands. Secret values never live in this repo: only their names appear here.
//
// status:
//   "code-ready"  adapter written and unit-tested with a stubbed API response; not yet run against a live account
//   "planned"     setup guide only; adapter not written yet

export const CONNECTORS = [
  {
    id: "github",
    name: "GitHub",
    category: "Code",
    status: "code-ready",
    provides: ["Software bill of materials from each repository's dependency graph"],
    secrets: ["GITHUB_TOKEN"],
    setup: [
      "Create a fine-grained personal access token, or install a GitHub App, with read-only access to Contents and Dependency graph for the repositories in scope.",
      "Set GITHUB_TOKEN in the environment where the refresh job runs. Do not write the token into any file in this repo.",
      "Turn on the dependency graph for each repository under Settings → Code security.",
      "Run: node customer-agents/connectors/github.mjs <owner>/<repo> risk-engine/fixtures/<company-id>",
      "Check that the company folder now has sbom.json, then run node customer-agents/refresh.mjs.",
    ],
    notes: "The SBOM parser and request code are tested against a stubbed response. Confirm one real repository before relying on it.",
  },
  {
    id: "servicenow",
    name: "ServiceNow",
    category: "ITSM",
    status: "planned",
    provides: ["Business services and their configuration items", "Vendor owners and contract records", "Open changes and incidents"],
    secrets: ["SERVICENOW_INSTANCE", "SERVICENOW_CLIENT_ID", "SERVICENOW_CLIENT_SECRET"],
    setup: [
      "Ask the ServiceNow administrator for an OAuth application and an integration user.",
      "Give the integration user read access to the configuration item and vendor tables only.",
      "Store the client ID and secret in the refresh environment, under the names listed above.",
      "Confirm which business services map to which companies, so each vendor can be tied to the companies that use it.",
    ],
    notes: "Planned. The first step is mapping ServiceNow services to portfolio companies.",
  },
  {
    id: "aws",
    name: "AWS",
    category: "Infrastructure",
    status: "planned",
    provides: ["Certificate inventory for load balancers and CloudFront", "Accounts and regions in scope"],
    secrets: ["AWS_PROFILE or an IAM role ARN"],
    setup: [
      "Create a read-only IAM role for the scanner, and attach the AWS managed policy SecurityAudit.",
      "Trust the role for the account that runs the refresh job, or create a named profile for it.",
      "List the accounts and regions in scope.",
      "Confirm the certificate and TLS listener settings are readable from that role.",
    ],
    notes: "Planned. Certificate and TLS listener data would feed the CBOM.",
  },
  {
    id: "azure",
    name: "Azure",
    category: "Infrastructure",
    status: "planned",
    provides: ["Certificate and TLS settings for App Service and Application Gateway", "Subscriptions in scope"],
    secrets: ["AZURE_TENANT_ID", "AZURE_CLIENT_ID", "AZURE_CLIENT_SECRET"],
    setup: [
      "Register an application in Microsoft Entra ID for the scanner.",
      "Assign the built-in Reader role to that application at each subscription in scope.",
      "Create a client secret or certificate, and store it in the refresh environment under the names above.",
      "List the subscriptions in scope.",
    ],
    notes: "Planned. Reader access is enough for certificate and TLS inventory.",
  },
  {
    id: "gcp",
    name: "Google Cloud",
    category: "Infrastructure",
    status: "planned",
    provides: ["Certificate and TLS settings for load balancers", "Projects in scope"],
    secrets: ["GOOGLE_APPLICATION_CREDENTIALS (path to a service account key)"],
    setup: [
      "Create a service account for the scanner in one project.",
      "Grant it the Viewer role and the Security Center Viewer role on each project or folder in scope.",
      "Create a key for the service account and store the file path in GOOGLE_APPLICATION_CREDENTIALS. Keep the key file out of this repo.",
      "List the projects in scope.",
    ],
    notes: "Planned. Prefer workload identity federation over a long-lived key where the refresh job runs on Google Cloud.",
  },
];
