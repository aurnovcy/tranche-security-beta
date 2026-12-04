// Connector catalog. Each entry says what the connector provides, what the customer must set up,
// and where its status stands. Secret values never live in this repo: only their names appear here.
//
// status:
//   "code-ready"  adapter written and unit-tested with a stubbed API response; not yet run against a live account
//   "planned"     setup guide only; adapter not written yet
// feeds: the dossier sections the connector's data fills (Third Party Risk, Quantum Safe, Compensating Controls, Quantum Readiness).
// tiedTo (optional): which inputs the connector reads or writes: SBOM, CBOM, Endpoints, Keys, Source code.

export const CONNECTORS = [
  {
    id: "github",
    name: "GitHub",
    category: "Code",
    status: "code-ready",
    feeds: ["Third Party Risk"],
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
    status: "code-ready",
    feeds: ["Third Party Risk", "Compensating Controls"],
    provides: ["Business services and their configuration items", "Vendor owners and contract records", "Open changes and incidents"],
    secrets: ["SERVICENOW_INSTANCE", "SERVICENOW_CLIENT_ID", "SERVICENOW_CLIENT_SECRET"],
    setup: [
      "Ask the ServiceNow administrator for an OAuth application and an integration user.",
      "Give the integration user read access to the configuration item and vendor tables only.",
      "Store the client ID and secret in the refresh environment, under the names listed above.",
      "Confirm which business services map to which companies, so each vendor can be tied to the companies that use it.",
    ],
    notes: "Self-serve onboarding source. The agent reads cmdb_ci_service over HTTPS and sends only service names, owners, hostnames, and data classification. Mapped and tested against a stubbed response.",
  },
  {
    id: "aws",
    name: "AWS",
    category: "Infrastructure",
    status: "code-ready",
    feeds: ["Quantum Safe"],
    provides: ["Certificate inventory for load balancers and CloudFront", "Accounts and regions in scope"],
    secrets: ["AWS_PROFILE or an IAM role ARN"],
    setup: [
      "Create a read-only IAM role for the scanner, and attach the AWS managed policy SecurityAudit.",
      "Trust the role for the account that runs the refresh job, or create a named profile for it.",
      "List the accounts and regions in scope.",
      "Confirm the certificate and TLS listener settings are readable from that role.",
    ],
    notes: "Self-serve onboarding source. The agent lists ACM certificates, load balancer listeners, and CloudFront distributions with read-only calls. Mapped and tested against stubbed responses.",
  },
  {
    id: "azure",
    name: "Azure",
    category: "Infrastructure",
    status: "code-ready",
    feeds: ["Quantum Safe"],
    provides: ["Certificate and TLS settings for App Service and Application Gateway", "Subscriptions in scope"],
    secrets: ["AZURE_TENANT_ID", "AZURE_CLIENT_ID", "AZURE_CLIENT_SECRET"],
    setup: [
      "Register an application in Microsoft Entra ID for the scanner.",
      "Assign the built-in Reader role to that application at each subscription in scope.",
      "Create a client secret or certificate, and store it in the refresh environment under the names above.",
      "List the subscriptions in scope.",
    ],
    notes: "Self-serve onboarding source. The agent lists Application Gateways and Key Vault certificate attributes. Mapped and tested against stubbed responses.",
  },
  {
    id: "gcp",
    name: "Google Cloud",
    category: "Infrastructure",
    status: "code-ready",
    feeds: ["Quantum Safe"],
    provides: ["Certificate and TLS settings for load balancers", "Projects in scope"],
    secrets: ["GOOGLE_APPLICATION_CREDENTIALS (path to a service account key)"],
    setup: [
      "Create a service account for the scanner in one project.",
      "Grant it the Viewer role and the Security Center Viewer role on each project or folder in scope.",
      "Create a key for the service account and store the file path in GOOGLE_APPLICATION_CREDENTIALS. Keep the key file out of this repo.",
      "List the projects in scope.",
    ],
    notes: "Self-serve onboarding source. The agent lists HTTPS proxies, SSL policies, and certificates. Mapped and tested against stubbed responses.",
  },
  {
    id: "gitlab",
    name: "GitLab",
    category: "Code",
    status: "planned",
    feeds: ["Third Party Risk"],
    provides: ["Software bill of materials from each project's dependency list"],
    secrets: ["GITLAB_TOKEN"],
    setup: [
      "Create a group or project access token with the read_api scope and the Reporter role.",
      "Set GITLAB_TOKEN in the environment where the refresh job runs. Keep it out of this repo.",
      "List the projects in scope. The dependency list needs GitLab Ultimate. On other tiers, the connector reads package-lock.json from the repository instead.",
      "Run the connector for one project, then check that the company folder has sbom.json.",
    ],
    notes: "Planned. Same output as the GitHub connector, so scoring is unchanged.",
  },
  {
    id: "bitbucket",
    name: "Bitbucket",
    category: "Code",
    status: "planned",
    feeds: ["Third Party Risk"],
    provides: ["Lockfiles read from each repository, turned into a software bill of materials"],
    secrets: ["BITBUCKET_TOKEN"],
    setup: [
      "Create a repository or workspace access token with read-only Repositories scope.",
      "Store it as BITBUCKET_TOKEN in the refresh environment.",
      "List the repositories in scope and the path of each lockfile.",
      "Run the connector for one repository and check the generated sbom.json.",
    ],
    notes: "Planned. Bitbucket has no dependency graph, so lockfiles are the source.",
  },
  {
    id: "azure-devops",
    name: "Azure DevOps",
    category: "Code",
    status: "planned",
    feeds: ["Third Party Risk"],
    provides: ["Lockfiles and pipeline definitions from each repository"],
    secrets: ["AZDO_ORG", "AZDO_PAT"],
    setup: [
      "In Azure DevOps, create a personal access token with Code (Read) scope only.",
      "Store the organization name and token as AZDO_ORG and AZDO_PAT in the refresh environment.",
      "List the projects and repositories in scope.",
      "Run the connector for one repository and check the generated sbom.json.",
    ],
    notes: "Planned. Pipelines would also show which builds pin which dependency versions.",
  },
  {
    id: "jira-sm",
    name: "Jira Service Management",
    category: "ITSM",
    status: "planned",
    feeds: ["Third Party Risk", "Compensating Controls"],
    provides: ["Assets (CMDB) records for services and vendors", "Open incidents and change requests"],
    secrets: ["JIRA_SITE", "JIRA_EMAIL", "JIRA_API_TOKEN"],
    setup: [
      "Create an Atlassian API token for a service account that can read Assets and requests.",
      "Store the site name, account email, and token under the names above.",
      "Map each Assets object type to a portfolio company or a vendor.",
      "Confirm one vendor's record reads correctly before adding the rest.",
    ],
    notes: "Planned. An alternative to ServiceNow for companies on Atlassian.",
  },
  {
    id: "snyk",
    name: "Snyk",
    category: "Security scanners",
    status: "planned",
    feeds: ["Third Party Risk"],
    provides: ["Vulnerabilities per project, matched to the software bill of materials"],
    secrets: ["SNYK_TOKEN", "SNYK_ORG_ID"],
    setup: [
      "Create a Snyk service account with the Org Viewer role and generate its token.",
      "Store it as SNYK_TOKEN, and the organization ID as SNYK_ORG_ID.",
      "Match each Snyk project to a portfolio company.",
      "Run the connector once. It writes vulns.json in the format the risk engine reads.",
    ],
    notes: "Planned. Fills the vulnerability input that the dashboard otherwise reports as missing.",
  },
  {
    id: "wiz",
    name: "Wiz",
    category: "Security scanners",
    status: "planned",
    feeds: ["Compensating Controls", "Third Party Risk"],
    provides: ["Cloud vulnerabilities and exposed internet-facing assets", "Which workloads sit behind public endpoints"],
    secrets: ["WIZ_CLIENT_ID", "WIZ_CLIENT_SECRET"],
    setup: [
      "In Wiz, create a service account with read-only access to Issues and Resources.",
      "Store its client ID and secret under the names above.",
      "List the projects in scope.",
      "Run the connector once. Public endpoints feed the internet-facing list, which doubles the weight of their vulnerabilities.",
    ],
    notes: "Planned. The internet-facing list is the input that most changes the software score.",
  },
  {
    id: "okta",
    name: "Okta",
    category: "Identity",
    status: "planned",
    feeds: ["Third Party Risk"],
    provides: ["Every application with single sign-on, as an inventory of third-party vendors"],
    secrets: ["OKTA_DOMAIN", "OKTA_API_TOKEN"],
    setup: [
      "Create an API token under a read-only administrator role.",
      "Store the Okta domain and token under the names above.",
      "Review the application list and mark which entries are vendors, not internal tools.",
      "Run the connector once and compare the vendor list with the supplier tiers.",
    ],
    notes: "Planned. Finds vendors nobody added to the register.",
  },
  {
    id: "entra-id",
    name: "Microsoft Entra ID",
    category: "Identity",
    status: "planned",
    feeds: ["Third Party Risk"],
    provides: ["Enterprise applications and their permissions, as a vendor inventory"],
    secrets: ["AZURE_TENANT_ID", "AZURE_CLIENT_ID", "AZURE_CLIENT_SECRET"],
    setup: [
      "Use the app registration from the Azure connector, or create one.",
      "Grant the Microsoft Graph application permission Application.Read.All, then grant admin consent.",
      "Store the tenant, client ID, and secret under the names above.",
      "Run the connector once and review which applications hold broad permissions.",
    ],
    notes: "Planned. Shares credentials with the Azure connector.",
  },
  {
    id: "cloudflare",
    name: "Cloudflare",
    category: "Infrastructure",
    status: "planned",
    feeds: ["Quantum Safe", "Compensating Controls"],
    provides: ["Edge certificates and their expiry", "Minimum TLS version per zone"],
    secrets: ["CLOUDFLARE_API_TOKEN"],
    setup: [
      "Create an API token from the Read all resources template, or with Zone Read and SSL and Certificates Read.",
      "Store it as CLOUDFLARE_API_TOKEN.",
      "List the zones in scope.",
      "Run the connector once. Zones with a minimum TLS version below 1.2 appear as crypto findings.",
    ],
    notes: "Planned. Certificate and TLS settings feed the CBOM.",
  },
  {
    id: "kubernetes",
    name: "Kubernetes",
    category: "Infrastructure",
    status: "planned",
    feeds: ["Quantum Safe", "Third Party Risk"],
    provides: ["Ingress TLS settings and certificate secrets", "Container image versions in use"],
    secrets: ["KUBECONFIG (path to a read-only kubeconfig)"],
    setup: [
      "Create a service account bound to a read-only ClusterRole that can list ingresses, secrets metadata, and pods.",
      "Generate a kubeconfig for it. Keep the file out of this repo.",
      "Set KUBECONFIG to its path in the refresh environment.",
      "Run the connector against one cluster and check the endpoints it lists.",
    ],
    notes: "Planned. Image versions would extend the SBOM beyond application dependencies.",
  },
  {
    id: "digicert",
    name: "DigiCert CertCentral",
    category: "Certificates",
    status: "planned",
    feeds: ["Quantum Safe"],
    provides: ["Certificate inventory with issuer, key size, and expiry", "Orders due to renew"],
    secrets: ["DIGICERT_API_KEY"],
    setup: [
      "Create a read-only API key for a user with a report-viewer role.",
      "Store it as DIGICERT_API_KEY.",
      "List the divisions in scope.",
      "Run the connector once and compare the expiry dates with the CBOM.",
    ],
    notes: "Planned. Certificates the company manages itself that no scan would find.",
  },
  {
    id: "crowdstrike",
    name: "CrowdStrike Falcon",
    category: "Endpoint security",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Host inventory with operating system and version, for end-of-support platforms", "Sensor coverage and network containment status per host"],
    secrets: ["FALCON_CLIENT_ID", "FALCON_CLIENT_SECRET", "FALCON_BASE_URL"],
    setup: [
      "In the Falcon console, create an API client with read-only scopes for Hosts and Spotlight vulnerabilities.",
      "Store the client ID, secret, and your cloud's base URL under the names above.",
      "Map host groups to environments, so segmentation and platform counts land in the right place.",
      "Run the connector once and compare the platform counts with the infrastructure list.",
    ],
    notes: "Planned. The most complete source for Windows Server and Windows 10 versions still in service.",
  },
  {
    id: "sentinelone",
    name: "SentinelOne Singularity",
    category: "Endpoint security",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Agent inventory with operating system versions", "Hosts without an agent, found by network discovery"],
    secrets: ["S1_CONSOLE_URL", "S1_API_TOKEN"],
    setup: [
      "Create a service user with the Viewer role at the account or site scope.",
      "Generate its API token and store it with the console URL under the names above.",
      "Choose the sites in scope and map each to an environment.",
      "Run the connector once and check the platform counts.",
    ],
    notes: "Planned. Unmanaged hosts it discovers often turn out to be the legacy systems.",
  },
  {
    id: "defender-endpoint",
    name: "Microsoft Defender for Endpoint",
    category: "Endpoint security",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Device inventory with OS build and support status", "Exposure score and exposed devices"],
    secrets: ["AZURE_TENANT_ID", "AZURE_CLIENT_ID", "AZURE_CLIENT_SECRET"],
    setup: [
      "Use the app registration from the Azure connector, or create one.",
      "Grant the WindowsDefenderATP application permissions Machine.Read.All and Vulnerability.Read.All, then grant admin consent.",
      "Store the tenant, client ID, and secret under the names above.",
      "Run the connector once and compare devices on end-of-support builds with the infrastructure list.",
    ],
    notes: "Planned. Shares credentials with the Azure connector.",
  },
  {
    id: "palo-alto-panos",
    name: "Palo Alto Networks NGFW and Panorama",
    category: "Network security",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Security rules that allow inbound traffic from the internet", "NAT rules that publish internal services", "Firewall software versions and their support dates"],
    secrets: ["PANORAMA_HOST", "PANORAMA_API_KEY"],
    setup: [
      "Create an administrator on Panorama with a read-only role.",
      "Generate an API key for it with the XML API keygen request, and store it with the host under the names above.",
      "List the device groups in scope.",
      "Run the connector once. Inbound rules to management or database ports become perimeter findings.",
    ],
    notes: "Planned. Firewall rules show what is reachable, which a scan from one location can miss.",
  },
  {
    id: "cortex-xpanse",
    name: "Palo Alto Networks Cortex Xpanse",
    category: "Exposure management",
    status: "planned",
    feeds: ["Compensating Controls", "Quantum Safe"],
    provides: ["Internet-facing assets the company owns, found from the outside", "Exposed services such as RDP, SMB, and databases", "Certificates presented on public hosts"],
    secrets: ["XPANSE_FQDN", "XPANSE_API_KEY_ID", "XPANSE_API_KEY"],
    setup: [
      "Create a standard API key with a read-only role in the Xpanse console.",
      "Store the tenant FQDN, key ID, and key under the names above.",
      "Confirm the attributed IP ranges and domains belong to the company in scope.",
      "Run the connector once and review new hosts before they join the perimeter list.",
    ],
    notes: "Planned. Finds internet-facing services nobody listed.",
  },
  {
    id: "fortinet",
    name: "Fortinet FortiGate and FortiManager",
    category: "Network security",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Firewall policies that allow inbound traffic", "SSL VPN settings, including MFA", "FortiOS versions and their support dates"],
    secrets: ["FORTIMANAGER_HOST", "FORTIMANAGER_API_TOKEN"],
    setup: [
      "Create a REST API administrator with a read-only profile, limited to the refresh job's address.",
      "Store the host and token under the names above.",
      "List the ADOMs or devices in scope.",
      "Run the connector once and check the SSL VPN entries.",
    ],
    notes: "Planned. Remote access appliances on unsupported versions are rated critical.",
  },
  {
    id: "cisco-firewall",
    name: "Cisco Secure Firewall",
    category: "Network security",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Access control policies that allow inbound traffic", "Remote access VPN settings", "Device software versions"],
    secrets: ["FMC_HOST", "FMC_USERNAME", "FMC_PASSWORD"],
    setup: [
      "Create a Firewall Management Center user with a read-only role for the API.",
      "Store the host and credentials under the names above.",
      "List the managed devices in scope.",
      "Run the connector once and compare published services with the perimeter list.",
    ],
    notes: "Planned.",
  },
  {
    id: "checkpoint",
    name: "Check Point Quantum",
    category: "Network security",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Access rules that allow inbound traffic", "Gateway versions and their support dates"],
    secrets: ["CHECKPOINT_MGMT_HOST", "CHECKPOINT_API_KEY"],
    setup: [
      "Create an administrator with a read-only permission profile and an API key in SmartConsole.",
      "Allow API access from the refresh job's address only.",
      "Store the management host and key under the names above.",
      "Run the connector once and review the inbound rules it reports.",
    ],
    notes: "Planned.",
  },
  {
    id: "zscaler",
    name: "Zscaler",
    category: "Zero trust and SSE",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Private applications reached through ZPA instead of the VPN", "Which users and segments can reach each application"],
    secrets: ["ZSCALER_CLIENT_ID", "ZSCALER_CLIENT_SECRET", "ZSCALER_VANITY_DOMAIN"],
    setup: [
      "In ZIdentity, create an API client with read-only roles for ZIA and ZPA.",
      "Store the client ID, secret, and vanity domain under the names above.",
      "Map ZPA segment groups to environments.",
      "Run the connector once. Applications moved behind ZPA come off the perimeter list.",
    ],
    notes: "Planned. Replacing VPN access with per-application access lowers perimeter exposure.",
  },
  {
    id: "cloudflare-zero-trust",
    name: "Cloudflare Zero Trust",
    category: "Zero trust and SSE",
    status: "planned",
    feeds: ["Compensating Controls", "Quantum Safe"],
    provides: ["Applications protected by Cloudflare Access, and their policies", "Tunnels that publish internal services without open ports", "Whether post-quantum key exchange is on for each hostname"],
    secrets: ["CLOUDFLARE_API_TOKEN", "CLOUDFLARE_ACCOUNT_ID"],
    setup: [
      "Create an API token with Access: Apps and Policies Read and Cloudflare Tunnel Read.",
      "Store it with the account ID under the names above. It can share the token from the Cloudflare connector if the scopes are added there.",
      "List the applications in scope.",
      "Run the connector once and compare tunnel-published hosts with the perimeter list.",
    ],
    notes: "Planned. Separate from the Cloudflare edge connector, which reads certificates and TLS settings.",
  },
  {
    id: "netskope",
    name: "Netskope",
    category: "Zero trust and SSE",
    status: "planned",
    feeds: ["Compensating Controls", "Third Party Risk"],
    provides: ["Private access applications and their policies", "Cloud applications in use, as an inventory of third-party services"],
    secrets: ["NETSKOPE_TENANT", "NETSKOPE_API_TOKEN"],
    setup: [
      "Create a REST API v2 token with read access to the private apps and application events endpoints.",
      "Store the tenant name and token under the names above.",
      "Review which cloud applications are vendors to track.",
      "Run the connector once.",
    ],
    notes: "Planned.",
  },
  {
    id: "illumio",
    name: "Illumio",
    category: "Micro-segmentation",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Workloads and the share in enforced segments, per environment", "Rules that allow traffic between environments"],
    secrets: ["ILLUMIO_PCE_URL", "ILLUMIO_ORG_ID", "ILLUMIO_API_KEY", "ILLUMIO_API_SECRET"],
    setup: [
      "Create an API key for a user with the read-only role in the Policy Compute Engine.",
      "Store the PCE address, organization ID, key, and secret under the names above.",
      "Map Illumio environment labels to the environments in the controls inventory.",
      "Run the connector once. Workloads in visibility-only mode count as not segmented.",
    ],
    notes: "Planned. The direct source for micro-segmentation coverage.",
  },
  {
    id: "guardicore",
    name: "Akamai Guardicore Segmentation",
    category: "Micro-segmentation",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Assets with an agent and the share under enforced policy", "Flows between environments that policy allows"],
    secrets: ["GUARDICORE_URL", "GUARDICORE_USERNAME", "GUARDICORE_PASSWORD"],
    setup: [
      "Create a user with a read-only role for the management API.",
      "Store the address and credentials under the names above.",
      "Map Guardicore labels to environments.",
      "Run the connector once and compare coverage with the controls inventory.",
    ],
    notes: "Planned.",
  },
  {
    id: "vmware-nsx",
    name: "VMware NSX",
    category: "Micro-segmentation",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Distributed firewall policy coverage per segment", "Virtual machines outside any security group"],
    secrets: ["NSX_MANAGER", "NSX_USERNAME", "NSX_PASSWORD"],
    setup: [
      "Create an NSX user with the Auditor role.",
      "Store the manager address and credentials under the names above.",
      "Map NSX groups or tags to environments.",
      "Run the connector once. Virtual machines covered only by a default allow rule count as not segmented.",
    ],
    notes: "Planned.",
  },
  {
    id: "vmware-vcenter",
    name: "VMware vCenter",
    category: "Virtualization and platforms",
    status: "planned",
    feeds: ["Compensating Controls", "Quantum Safe"],
    provides: ["ESXi and vCenter versions, for end-of-support tracking", "Guest operating systems and versions of every virtual machine", "Certificates on vCenter and ESXi hosts"],
    secrets: ["VCENTER_HOST", "VCENTER_USERNAME", "VCENTER_PASSWORD"],
    setup: [
      "Create a vCenter role with read-only privileges, and assign it to a service account at the top of the inventory.",
      "Store the host and credentials under the names above.",
      "List the vCenter instances in scope.",
      "Run the connector once. vSphere 7.0 hosts appear as end-of-support platforms.",
    ],
    notes: "Planned. Guest OS data finds Windows Server 2012 R2 and 2016 virtual machines nobody listed.",
  },
  {
    id: "azure-arc",
    name: "Azure Arc",
    category: "Virtualization and platforms",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Servers outside Azure with operating system versions", "Extended Security Updates license assignment per server"],
    secrets: ["AZURE_TENANT_ID", "AZURE_CLIENT_ID", "AZURE_CLIENT_SECRET"],
    setup: [
      "Use the app registration from the Azure connector.",
      "Assign it the Reader role on the resource groups that hold Arc-enabled servers.",
      "Run the connector once. It reads servers and ESU licenses through Azure Resource Graph.",
      "Check that servers enrolled in ESU show as extended updates, not out of support.",
    ],
    notes: "Planned. Tells covered Windows Server and SQL Server systems apart from uncovered ones.",
  },
  {
    id: "intune",
    name: "Microsoft Intune",
    category: "Virtualization and platforms",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Managed devices with Windows version and build", "Devices still on Windows 10, and whether they are enrolled in extended updates"],
    secrets: ["AZURE_TENANT_ID", "AZURE_CLIENT_ID", "AZURE_CLIENT_SECRET"],
    setup: [
      "Use the app registration from the Azure connector.",
      "Grant the Microsoft Graph application permission DeviceManagementManagedDevices.Read.All, then grant admin consent.",
      "Run the connector once.",
      "Compare the Windows 10 count with the infrastructure list.",
    ],
    notes: "Planned. Shares credentials with the Azure connector.",
  },
  {
    id: "tenable",
    name: "Tenable",
    category: "Exposure management",
    status: "planned",
    feeds: ["Compensating Controls", "Third Party Risk"],
    provides: ["Vulnerabilities and end-of-life software found on hosts", "Internet-facing assets from external scans"],
    secrets: ["TENABLE_ACCESS_KEY", "TENABLE_SECRET_KEY"],
    setup: [
      "Create a user with a Basic or read-only role and generate API keys for it.",
      "Store the access and secret keys under the names above.",
      "Choose the networks or tags in scope.",
      "Run the connector once. Unsupported-software plugins feed the end-of-support list.",
    ],
    notes: "Planned.",
  },
  {
    id: "qualys",
    name: "Qualys",
    category: "Exposure management",
    status: "planned",
    feeds: ["Compensating Controls", "Quantum Safe"],
    provides: ["Host vulnerabilities and end-of-life detections", "TLS configuration and certificate inventory"],
    secrets: ["QUALYS_API_URL", "QUALYS_USERNAME", "QUALYS_PASSWORD"],
    setup: [
      "Create a reader-role user with API access.",
      "Store the platform URL and credentials under the names above.",
      "Choose the asset groups in scope.",
      "Run the connector once and compare its certificate list with the CBOM.",
    ],
    notes: "Planned. Certificate data can extend the TLS scan to hosts the scan helper cannot reach.",
  },
  {
    id: "rapid7",
    name: "Rapid7 InsightVM",
    category: "Exposure management",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Asset inventory with operating systems", "Vulnerabilities and end-of-life software"],
    secrets: ["RAPID7_REGION", "RAPID7_API_KEY"],
    setup: [
      "Create an organization API key from a user with read-only access.",
      "Store the region and key under the names above.",
      "Choose the sites in scope.",
      "Run the connector once and check the platform counts.",
    ],
    notes: "Planned.",
  },
  {
    id: "securityscorecard",
    name: "SecurityScorecard",
    category: "Third-party risk ratings",
    status: "planned",
    feeds: ["Third Party Risk"],
    provides: ["Outside-in security ratings for each supplier", "Issues found on a supplier's public assets"],
    secrets: ["SSC_API_TOKEN"],
    setup: [
      "Create an API token from a bot user with read access.",
      "Store it as SSC_API_TOKEN.",
      "Add each tiered supplier to a portfolio in SecurityScorecard.",
      "Run the connector once. Ratings appear next to each supplier tier.",
    ],
    notes: "Planned. Extends third-party risk beyond software libraries to service providers.",
  },
  {
    id: "bitsight",
    name: "Bitsight",
    category: "Third-party risk ratings",
    status: "planned",
    feeds: ["Third Party Risk"],
    provides: ["Security ratings and trend for each supplier", "Supplier findings such as exposed services and patching cadence"],
    secrets: ["BITSIGHT_API_TOKEN"],
    setup: [
      "Create an API token for a user with read access.",
      "Store it as BITSIGHT_API_TOKEN.",
      "Follow each tiered supplier in Bitsight.",
      "Run the connector once and compare ratings with the supplier tiers.",
    ],
    notes: "Planned. An alternative to SecurityScorecard.",
  },
  {
    id: "keyfactor",
    name: "Keyfactor Command",
    category: "Machine identity",
    status: "planned",
    feeds: ["Quantum Safe"],
    provides: ["Certificate inventory with algorithm, key size, and expiry, including private CAs", "Where each certificate is deployed"],
    secrets: ["KEYFACTOR_HOST", "KEYFACTOR_CLIENT_ID", "KEYFACTOR_CLIENT_SECRET"],
    setup: [
      "Create an API client with a read-only security role.",
      "Store the host, client ID, and secret under the names above.",
      "Choose the certificate collections in scope.",
      "Run the connector once. Internal certificates no scan reaches join the Quantum Safe inventory.",
    ],
    notes: "Planned. Private PKI is often the slowest part of a post-quantum migration.",
  },
  {
    id: "venafi",
    name: "Venafi (CyberArk)",
    category: "Machine identity",
    status: "planned",
    feeds: ["Quantum Safe"],
    provides: ["Certificates across public and private CAs, with algorithms and owners", "Certificates due to renew, so algorithm changes can ride on renewals"],
    secrets: ["VENAFI_API_KEY"],
    setup: [
      "Create an API key for a user with a read-only role in TLS Protect Cloud.",
      "Store it as VENAFI_API_KEY.",
      "Choose the applications in scope.",
      "Run the connector once and compare owners with the endpoint list.",
    ],
    notes: "Planned. Renewals are the cheapest moment to move a certificate to a new algorithm.",
  },
  {
    id: "rubrik",
    name: "Rubrik Security Cloud",
    category: "Backup and recovery",
    status: "planned",
    feeds: ["Compensating Controls"],
    provides: ["Which workloads have immutable backups and how recent they are", "Whether backup copies are isolated from the production network"],
    secrets: ["RUBRIK_URL", "RUBRIK_CLIENT_ID", "RUBRIK_CLIENT_SECRET"],
    setup: [
      "Create a service account with a read-only role in Rubrik Security Cloud.",
      "Store the account URL, client ID, and secret under the names above.",
      "Map SLA domains to environments.",
      "Run the connector once. Isolated and immutable copies set the isolation status of the backup vault.",
    ],
    notes: "Planned. The source for whether backups would survive ransomware.",
  },
  {
    "id": "cbomkit",
    "name": "CBOMkit (PQCA)",
    "category": "Cryptographic discovery and CBOM",
    "status": "planned",
    "feeds": [
      "Quantum Readiness"
    ],
    "tiedTo": [
      "SBOM",
      "Source code"
    ],
    "provides": [
      "A cryptography bill of materials from source repositories, listing the algorithms, key sizes, and libraries each project calls"
    ],
    "secrets": [
      "GITHUB_TOKEN"
    ],
    "setup": [
      "Run CBOMkit against each repository in scope, or use its hosted instance for public code.",
      "Save the CycloneDX output as cbom-source.json next to the company's sbom.json.",
      "Run the refresh job. Libraries in the SBOM are matched to the algorithms CBOMkit found in code."
    ],
    "notes": "Planned. Finds cryptography calls in your own code, which an SBOM alone cannot see."
  },
  {
    "id": "ibm-guardium-qs",
    "name": "IBM Guardium Quantum Safe",
    "category": "Cryptographic discovery and CBOM",
    "status": "planned",
    "feeds": [
      "Quantum Readiness"
    ],
    "tiedTo": [
      "SBOM",
      "CBOM",
      "Endpoints"
    ],
    "provides": [
      "Cryptographic asset inventory and CBOM export from code, binaries, and network traffic",
      "Risk labels for quantum-vulnerable algorithms"
    ],
    "secrets": [
      "GUARDIUM_QS_URL",
      "GUARDIUM_QS_TOKEN"
    ],
    "setup": [
      "Create an API token with read access to inventory and CBOM reports.",
      "Store the URL and token under the names above.",
      "Choose the applications and networks in scope.",
      "Run the connector once. Its CBOM merges with the Tranche QBOM, and duplicates collapse on host and algorithm."
    ],
    "notes": "Planned. A commercial source for the same inventory the QBOM builds from the SBOM and the scan."
  },
  {
    "id": "sandboxaq-aqtive",
    "name": "SandboxAQ AQtive Guard",
    "category": "Cryptographic discovery and CBOM",
    "status": "planned",
    "feeds": [
      "Quantum Readiness"
    ],
    "tiedTo": [
      "SBOM",
      "CBOM",
      "Endpoints"
    ],
    "provides": [
      "Cryptographic discovery across code, network, and hosts, with a prioritized migration view",
      "Cryptographic asset records with owners"
    ],
    "secrets": [
      "AQTIVE_URL",
      "AQTIVE_API_KEY"
    ],
    "setup": [
      "Ask SandboxAQ for an API key with read access to the discovery inventory.",
      "Store the URL and key under the names above.",
      "Map each discovered asset to a company and a system.",
      "Run the connector once and compare its counts with the QBOM inventory strip."
    ],
    "notes": "Planned. Use it where discovery must reach hosts and traffic that no scan helper can."
  },
  {
    "id": "cyclonedx-cbom",
    "name": "CycloneDX CBOM import",
    "category": "Cryptographic discovery and CBOM",
    "status": "planned",
    "feeds": [
      "Quantum Readiness"
    ],
    "tiedTo": [
      "SBOM",
      "CBOM"
    ],
    "provides": [
      "Any CycloneDX 1.6 document with cryptographic assets, from any tool",
      "Merges with the QBOM generated from your SBOM"
    ],
    "secrets": [
      "None"
    ],
    "setup": [
      "Export a CycloneDX 1.6 CBOM from your discovery tool as JSON.",
      "Save it as cbom-import.json in the company folder.",
      "Run the refresh job. Assets are matched on algorithm and location, and imported ones are marked as such."
    ],
    "notes": "Planned. The neutral path: any tool that writes CBOM can feed the score."
  },
  {
    "id": "dependency-track",
    "name": "OWASP Dependency-Track",
    "category": "Cryptographic discovery and CBOM",
    "status": "planned",
    "feeds": [
      "Quantum Readiness"
    ],
    "tiedTo": [
      "SBOM"
    ],
    "provides": [
      "The SBOM for each project, kept current by your build pipeline",
      "Component versions and licenses"
    ],
    "secrets": [
      "DTRACK_URL",
      "DTRACK_API_KEY"
    ],
    "setup": [
      "Create an API key with the permission to view portfolio and components.",
      "Store the URL and key under the names above.",
      "Map each Dependency-Track project to a company.",
      "Run the connector once. It writes sbom.json, and the QBOM is regenerated from it."
    ],
    "notes": "Planned. Keeps the SBOM, and so the QBOM, current without manual uploads."
  },
  {
    "id": "mend-sca",
    "name": "Mend SCA",
    "category": "Cryptographic discovery and CBOM",
    "status": "planned",
    "feeds": [
      "Quantum Readiness"
    ],
    "tiedTo": [
      "SBOM"
    ],
    "provides": [
      "Library inventory per repository, including transitive dependencies",
      "Library end-of-life status"
    ],
    "secrets": [
      "MEND_USER_KEY",
      "MEND_ORG_TOKEN"
    ],
    "setup": [
      "Create a service user with read access to the organization.",
      "Store the user key and org token under the names above.",
      "Choose the projects in scope.",
      "Run the connector once. Components flow into the SBOM, and crypto-bearing libraries into the QBOM."
    ],
    "notes": "Planned. Transitive dependencies are where crypto libraries usually hide."
  },
  {
    "id": "sonatype-lifecycle",
    "name": "Sonatype Lifecycle",
    "category": "Cryptographic discovery and CBOM",
    "status": "planned",
    "feeds": [
      "Quantum Readiness"
    ],
    "tiedTo": [
      "SBOM"
    ],
    "provides": [
      "Application composition reports with component versions",
      "Policy violations for end-of-life components"
    ],
    "secrets": [
      "SONATYPE_URL",
      "SONATYPE_TOKEN"
    ],
    "setup": [
      "Create a user token with read access to reports.",
      "Store the URL and token under the names above.",
      "Choose the applications in scope.",
      "Run the connector once and compare its components with the SBOM."
    ],
    "notes": "Planned. A second SBOM source helps confirm that no crypto library is missing."
  },
  {
    "id": "thales-luna",
    "name": "Thales Luna HSM",
    "category": "Post-quantum key management",
    "status": "planned",
    "feeds": [
      "Quantum Readiness"
    ],
    "tiedTo": [
      "Keys"
    ],
    "provides": [
      "Key inventory with algorithm and size for each hardware-protected key",
      "Which firmware supports post-quantum algorithms"
    ],
    "secrets": [
      "LUNA_HOST",
      "LUNA_CLIENT_CERT"
    ],
    "setup": [
      "Create a read-only crypto officer role for the connector.",
      "Store the host and client certificate reference under the names above.",
      "Run the connector once. RSA and ECC keys appear in the QBOM with their owners."
    ],
    "notes": "Planned. HSM firmware often sets the earliest date for post-quantum signatures."
  },
  {
    "id": "entrust-csp",
    "name": "Entrust Cryptographic Security Platform",
    "category": "Post-quantum key management",
    "status": "planned",
    "feeds": [
      "Quantum Readiness"
    ],
    "tiedTo": [
      "Keys",
      "CBOM"
    ],
    "provides": [
      "Discovery of keys and certificates with algorithm and expiry",
      "Key and certificate lifecycle status"
    ],
    "secrets": [
      "ENTRUST_URL",
      "ENTRUST_CLIENT_ID",
      "ENTRUST_CLIENT_SECRET"
    ],
    "setup": [
      "Create an API client with read access to inventory.",
      "Store the URL, client ID, and secret under the names above.",
      "Run the connector once. Internal keys and certificates join the QBOM."
    ],
    "notes": "Planned. Covers keys that no TLS scan reaches."
  },
  {
    "id": "aws-kms-certs",
    "name": "AWS KMS and Certificate Manager",
    "category": "Post-quantum key management",
    "status": "planned",
    "feeds": [
      "Quantum Readiness"
    ],
    "tiedTo": [
      "Keys",
      "Endpoints"
    ],
    "provides": [
      "KMS key inventory with key spec, so RSA and ECC keys are listed beside any post-quantum keys",
      "Certificate Manager certificates with algorithm and expiry"
    ],
    "secrets": [
      "AWS_ROLE_ARN"
    ],
    "setup": [
      "Create a read-only role that can list KMS keys and certificates.",
      "Store the role ARN under the name above.",
      "Choose the accounts and regions in scope.",
      "Run the connector once. Keys and certificates join the QBOM."
    ],
    "notes": "Planned. Cloud keys are often the largest uncounted group."
  },
  {
    "id": "gcp-kms",
    "name": "Google Cloud KMS",
    "category": "Post-quantum key management",
    "status": "planned",
    "feeds": [
      "Quantum Readiness"
    ],
    "tiedTo": [
      "Keys"
    ],
    "provides": [
      "Key inventory with algorithm for each cryptographic key",
      "Key rotation periods"
    ],
    "secrets": [
      "GCP_SERVICE_ACCOUNT"
    ],
    "setup": [
      "Create a service account with the Cloud KMS viewer role.",
      "Store the service account reference under the name above.",
      "Choose the projects in scope.",
      "Run the connector once. Keys join the QBOM with their algorithms."
    ],
    "notes": "Planned. Shows which keys still use RSA and elliptic curves."
  },
  {
    "id": "oqs-provider",
    "name": "Open Quantum Safe (oqs-provider)",
    "category": "Quantum testing",
    "status": "planned",
    "feeds": [
      "Quantum Readiness"
    ],
    "tiedTo": [
      "Endpoints"
    ],
    "provides": [
      "A test client that checks whether each endpoint negotiates hybrid ML-KEM",
      "Negotiated group per endpoint"
    ],
    "secrets": [
      "None"
    ],
    "setup": [
      "Build or install OpenSSL with the oqs-provider, or use OpenSSL 3.5 or later.",
      "Run the scan helper with the post-quantum client against each host.",
      "Save the result in tls-scan.json. The negotiated group is recorded, which raises inventory completeness."
    ],
    "notes": "Planned. The simplest way to confirm a Wave 1 change worked."
  },
];
