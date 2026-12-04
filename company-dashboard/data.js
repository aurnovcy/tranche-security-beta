window.TRANCHE_DATA = {
  "generatedAt": "2026-12-03T00:00:00.000Z",
  "connectors": [
    {
      "id": "github",
      "name": "GitHub",
      "category": "Code",
      "status": "code-ready",
      "feeds": [
        "Third Party Risk"
      ],
      "provides": [
        "Software bill of materials from each repository's dependency graph"
      ],
      "secrets": [
        "GITHUB_TOKEN"
      ],
      "setup": [
        "Create a fine-grained personal access token, or install a GitHub App, with read-only access to Contents and Dependency graph for the repositories in scope.",
        "Set GITHUB_TOKEN in the environment where the refresh job runs. Do not write the token into any file in this repo.",
        "Turn on the dependency graph for each repository under Settings → Code security.",
        "Run: node customer-agents/connectors/github.mjs <owner>/<repo> risk-engine/fixtures/<company-id>",
        "Check that the company folder now has sbom.json, then run node customer-agents/refresh.mjs."
      ],
      "notes": "The SBOM parser and request code are tested against a stubbed response. Confirm one real repository before relying on it."
    },
    {
      "id": "servicenow",
      "name": "ServiceNow",
      "category": "ITSM",
      "status": "planned",
      "feeds": [
        "Third Party Risk",
        "Compensating Controls"
      ],
      "provides": [
        "Business services and their configuration items",
        "Vendor owners and contract records",
        "Open changes and incidents"
      ],
      "secrets": [
        "SERVICENOW_INSTANCE",
        "SERVICENOW_CLIENT_ID",
        "SERVICENOW_CLIENT_SECRET"
      ],
      "setup": [
        "Ask the ServiceNow administrator for an OAuth application and an integration user.",
        "Give the integration user read access to the configuration item and vendor tables only.",
        "Store the client ID and secret in the refresh environment, under the names listed above.",
        "Confirm which business services map to which companies, so each vendor can be tied to the companies that use it."
      ],
      "notes": "Planned. The first step is mapping ServiceNow services to portfolio companies."
    },
    {
      "id": "aws",
      "name": "AWS",
      "category": "Infrastructure",
      "status": "planned",
      "feeds": [
        "Quantum Safe"
      ],
      "provides": [
        "Certificate inventory for load balancers and CloudFront",
        "Accounts and regions in scope"
      ],
      "secrets": [
        "AWS_PROFILE or an IAM role ARN"
      ],
      "setup": [
        "Create a read-only IAM role for the scanner, and attach the AWS managed policy SecurityAudit.",
        "Trust the role for the account that runs the refresh job, or create a named profile for it.",
        "List the accounts and regions in scope.",
        "Confirm the certificate and TLS listener settings are readable from that role."
      ],
      "notes": "Planned. Certificate and TLS listener data would feed the CBOM."
    },
    {
      "id": "azure",
      "name": "Azure",
      "category": "Infrastructure",
      "status": "planned",
      "feeds": [
        "Quantum Safe"
      ],
      "provides": [
        "Certificate and TLS settings for App Service and Application Gateway",
        "Subscriptions in scope"
      ],
      "secrets": [
        "AZURE_TENANT_ID",
        "AZURE_CLIENT_ID",
        "AZURE_CLIENT_SECRET"
      ],
      "setup": [
        "Register an application in Microsoft Entra ID for the scanner.",
        "Assign the built-in Reader role to that application at each subscription in scope.",
        "Create a client secret or certificate, and store it in the refresh environment under the names above.",
        "List the subscriptions in scope."
      ],
      "notes": "Planned. Reader access is enough for certificate and TLS inventory."
    },
    {
      "id": "gcp",
      "name": "Google Cloud",
      "category": "Infrastructure",
      "status": "planned",
      "feeds": [
        "Quantum Safe"
      ],
      "provides": [
        "Certificate and TLS settings for load balancers",
        "Projects in scope"
      ],
      "secrets": [
        "GOOGLE_APPLICATION_CREDENTIALS (path to a service account key)"
      ],
      "setup": [
        "Create a service account for the scanner in one project.",
        "Grant it the Viewer role and the Security Center Viewer role on each project or folder in scope.",
        "Create a key for the service account and store the file path in GOOGLE_APPLICATION_CREDENTIALS. Keep the key file out of this repo.",
        "List the projects in scope."
      ],
      "notes": "Planned. Prefer workload identity federation over a long-lived key where the refresh job runs on Google Cloud."
    },
    {
      "id": "gitlab",
      "name": "GitLab",
      "category": "Code",
      "status": "planned",
      "feeds": [
        "Third Party Risk"
      ],
      "provides": [
        "Software bill of materials from each project's dependency list"
      ],
      "secrets": [
        "GITLAB_TOKEN"
      ],
      "setup": [
        "Create a group or project access token with the read_api scope and the Reporter role.",
        "Set GITLAB_TOKEN in the environment where the refresh job runs. Keep it out of this repo.",
        "List the projects in scope. The dependency list needs GitLab Ultimate. On other tiers, the connector reads package-lock.json from the repository instead.",
        "Run the connector for one project, then check that the company folder has sbom.json."
      ],
      "notes": "Planned. Same output as the GitHub connector, so scoring is unchanged."
    },
    {
      "id": "bitbucket",
      "name": "Bitbucket",
      "category": "Code",
      "status": "planned",
      "feeds": [
        "Third Party Risk"
      ],
      "provides": [
        "Lockfiles read from each repository, turned into a software bill of materials"
      ],
      "secrets": [
        "BITBUCKET_TOKEN"
      ],
      "setup": [
        "Create a repository or workspace access token with read-only Repositories scope.",
        "Store it as BITBUCKET_TOKEN in the refresh environment.",
        "List the repositories in scope and the path of each lockfile.",
        "Run the connector for one repository and check the generated sbom.json."
      ],
      "notes": "Planned. Bitbucket has no dependency graph, so lockfiles are the source."
    },
    {
      "id": "azure-devops",
      "name": "Azure DevOps",
      "category": "Code",
      "status": "planned",
      "feeds": [
        "Third Party Risk"
      ],
      "provides": [
        "Lockfiles and pipeline definitions from each repository"
      ],
      "secrets": [
        "AZDO_ORG",
        "AZDO_PAT"
      ],
      "setup": [
        "In Azure DevOps, create a personal access token with Code (Read) scope only.",
        "Store the organization name and token as AZDO_ORG and AZDO_PAT in the refresh environment.",
        "List the projects and repositories in scope.",
        "Run the connector for one repository and check the generated sbom.json."
      ],
      "notes": "Planned. Pipelines would also show which builds pin which dependency versions."
    },
    {
      "id": "jira-sm",
      "name": "Jira Service Management",
      "category": "ITSM",
      "status": "planned",
      "feeds": [
        "Third Party Risk",
        "Compensating Controls"
      ],
      "provides": [
        "Assets (CMDB) records for services and vendors",
        "Open incidents and change requests"
      ],
      "secrets": [
        "JIRA_SITE",
        "JIRA_EMAIL",
        "JIRA_API_TOKEN"
      ],
      "setup": [
        "Create an Atlassian API token for a service account that can read Assets and requests.",
        "Store the site name, account email, and token under the names above.",
        "Map each Assets object type to a portfolio company or a vendor.",
        "Confirm one vendor's record reads correctly before adding the rest."
      ],
      "notes": "Planned. An alternative to ServiceNow for companies on Atlassian."
    },
    {
      "id": "snyk",
      "name": "Snyk",
      "category": "Security scanners",
      "status": "planned",
      "feeds": [
        "Third Party Risk"
      ],
      "provides": [
        "Vulnerabilities per project, matched to the software bill of materials"
      ],
      "secrets": [
        "SNYK_TOKEN",
        "SNYK_ORG_ID"
      ],
      "setup": [
        "Create a Snyk service account with the Org Viewer role and generate its token.",
        "Store it as SNYK_TOKEN, and the organization ID as SNYK_ORG_ID.",
        "Match each Snyk project to a portfolio company.",
        "Run the connector once. It writes vulns.json in the format the risk engine reads."
      ],
      "notes": "Planned. Fills the vulnerability input that the dashboard otherwise reports as missing."
    },
    {
      "id": "wiz",
      "name": "Wiz",
      "category": "Security scanners",
      "status": "planned",
      "feeds": [
        "Compensating Controls",
        "Third Party Risk"
      ],
      "provides": [
        "Cloud vulnerabilities and exposed internet-facing assets",
        "Which workloads sit behind public endpoints"
      ],
      "secrets": [
        "WIZ_CLIENT_ID",
        "WIZ_CLIENT_SECRET"
      ],
      "setup": [
        "In Wiz, create a service account with read-only access to Issues and Resources.",
        "Store its client ID and secret under the names above.",
        "List the projects in scope.",
        "Run the connector once. Public endpoints feed the internet-facing list, which doubles the weight of their vulnerabilities."
      ],
      "notes": "Planned. The internet-facing list is the input that most changes the software score."
    },
    {
      "id": "okta",
      "name": "Okta",
      "category": "Identity",
      "status": "planned",
      "feeds": [
        "Third Party Risk"
      ],
      "provides": [
        "Every application with single sign-on, as an inventory of third-party vendors"
      ],
      "secrets": [
        "OKTA_DOMAIN",
        "OKTA_API_TOKEN"
      ],
      "setup": [
        "Create an API token under a read-only administrator role.",
        "Store the Okta domain and token under the names above.",
        "Review the application list and mark which entries are vendors, not internal tools.",
        "Run the connector once and compare the vendor list with the supplier tiers."
      ],
      "notes": "Planned. Finds vendors nobody added to the register."
    },
    {
      "id": "entra-id",
      "name": "Microsoft Entra ID",
      "category": "Identity",
      "status": "planned",
      "feeds": [
        "Third Party Risk"
      ],
      "provides": [
        "Enterprise applications and their permissions, as a vendor inventory"
      ],
      "secrets": [
        "AZURE_TENANT_ID",
        "AZURE_CLIENT_ID",
        "AZURE_CLIENT_SECRET"
      ],
      "setup": [
        "Use the app registration from the Azure connector, or create one.",
        "Grant the Microsoft Graph application permission Application.Read.All, then grant admin consent.",
        "Store the tenant, client ID, and secret under the names above.",
        "Run the connector once and review which applications hold broad permissions."
      ],
      "notes": "Planned. Shares credentials with the Azure connector."
    },
    {
      "id": "cloudflare",
      "name": "Cloudflare",
      "category": "Infrastructure",
      "status": "planned",
      "feeds": [
        "Quantum Safe",
        "Compensating Controls"
      ],
      "provides": [
        "Edge certificates and their expiry",
        "Minimum TLS version per zone"
      ],
      "secrets": [
        "CLOUDFLARE_API_TOKEN"
      ],
      "setup": [
        "Create an API token from the Read all resources template, or with Zone Read and SSL and Certificates Read.",
        "Store it as CLOUDFLARE_API_TOKEN.",
        "List the zones in scope.",
        "Run the connector once. Zones with a minimum TLS version below 1.2 appear as crypto findings."
      ],
      "notes": "Planned. Certificate and TLS settings feed the CBOM."
    },
    {
      "id": "kubernetes",
      "name": "Kubernetes",
      "category": "Infrastructure",
      "status": "planned",
      "feeds": [
        "Quantum Safe",
        "Third Party Risk"
      ],
      "provides": [
        "Ingress TLS settings and certificate secrets",
        "Container image versions in use"
      ],
      "secrets": [
        "KUBECONFIG (path to a read-only kubeconfig)"
      ],
      "setup": [
        "Create a service account bound to a read-only ClusterRole that can list ingresses, secrets metadata, and pods.",
        "Generate a kubeconfig for it. Keep the file out of this repo.",
        "Set KUBECONFIG to its path in the refresh environment.",
        "Run the connector against one cluster and check the endpoints it lists."
      ],
      "notes": "Planned. Image versions would extend the SBOM beyond application dependencies."
    },
    {
      "id": "digicert",
      "name": "DigiCert CertCentral",
      "category": "Certificates",
      "status": "planned",
      "feeds": [
        "Quantum Safe"
      ],
      "provides": [
        "Certificate inventory with issuer, key size, and expiry",
        "Orders due to renew"
      ],
      "secrets": [
        "DIGICERT_API_KEY"
      ],
      "setup": [
        "Create a read-only API key for a user with a report-viewer role.",
        "Store it as DIGICERT_API_KEY.",
        "List the divisions in scope.",
        "Run the connector once and compare the expiry dates with the CBOM."
      ],
      "notes": "Planned. Certificates the company manages itself that no scan would find."
    },
    {
      "id": "crowdstrike",
      "name": "CrowdStrike Falcon",
      "category": "Endpoint security",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Host inventory with operating system and version, for end-of-support platforms",
        "Sensor coverage and network containment status per host"
      ],
      "secrets": [
        "FALCON_CLIENT_ID",
        "FALCON_CLIENT_SECRET",
        "FALCON_BASE_URL"
      ],
      "setup": [
        "In the Falcon console, create an API client with read-only scopes for Hosts and Spotlight vulnerabilities.",
        "Store the client ID, secret, and your cloud's base URL under the names above.",
        "Map host groups to environments, so segmentation and platform counts land in the right place.",
        "Run the connector once and compare the platform counts with the infrastructure list."
      ],
      "notes": "Planned. The most complete source for Windows Server and Windows 10 versions still in service."
    },
    {
      "id": "sentinelone",
      "name": "SentinelOne Singularity",
      "category": "Endpoint security",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Agent inventory with operating system versions",
        "Hosts without an agent, found by network discovery"
      ],
      "secrets": [
        "S1_CONSOLE_URL",
        "S1_API_TOKEN"
      ],
      "setup": [
        "Create a service user with the Viewer role at the account or site scope.",
        "Generate its API token and store it with the console URL under the names above.",
        "Choose the sites in scope and map each to an environment.",
        "Run the connector once and check the platform counts."
      ],
      "notes": "Planned. Unmanaged hosts it discovers often turn out to be the legacy systems."
    },
    {
      "id": "defender-endpoint",
      "name": "Microsoft Defender for Endpoint",
      "category": "Endpoint security",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Device inventory with OS build and support status",
        "Exposure score and exposed devices"
      ],
      "secrets": [
        "AZURE_TENANT_ID",
        "AZURE_CLIENT_ID",
        "AZURE_CLIENT_SECRET"
      ],
      "setup": [
        "Use the app registration from the Azure connector, or create one.",
        "Grant the WindowsDefenderATP application permissions Machine.Read.All and Vulnerability.Read.All, then grant admin consent.",
        "Store the tenant, client ID, and secret under the names above.",
        "Run the connector once and compare devices on end-of-support builds with the infrastructure list."
      ],
      "notes": "Planned. Shares credentials with the Azure connector."
    },
    {
      "id": "palo-alto-panos",
      "name": "Palo Alto Networks NGFW and Panorama",
      "category": "Network security",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Security rules that allow inbound traffic from the internet",
        "NAT rules that publish internal services",
        "Firewall software versions and their support dates"
      ],
      "secrets": [
        "PANORAMA_HOST",
        "PANORAMA_API_KEY"
      ],
      "setup": [
        "Create an administrator on Panorama with a read-only role.",
        "Generate an API key for it with the XML API keygen request, and store it with the host under the names above.",
        "List the device groups in scope.",
        "Run the connector once. Inbound rules to management or database ports become perimeter findings."
      ],
      "notes": "Planned. Firewall rules show what is reachable, which a scan from one location can miss."
    },
    {
      "id": "cortex-xpanse",
      "name": "Palo Alto Networks Cortex Xpanse",
      "category": "Exposure management",
      "status": "planned",
      "feeds": [
        "Compensating Controls",
        "Quantum Safe"
      ],
      "provides": [
        "Internet-facing assets the company owns, found from the outside",
        "Exposed services such as RDP, SMB, and databases",
        "Certificates presented on public hosts"
      ],
      "secrets": [
        "XPANSE_FQDN",
        "XPANSE_API_KEY_ID",
        "XPANSE_API_KEY"
      ],
      "setup": [
        "Create a standard API key with a read-only role in the Xpanse console.",
        "Store the tenant FQDN, key ID, and key under the names above.",
        "Confirm the attributed IP ranges and domains belong to the company in scope.",
        "Run the connector once and review new hosts before they join the perimeter list."
      ],
      "notes": "Planned. Finds internet-facing services nobody listed."
    },
    {
      "id": "fortinet",
      "name": "Fortinet FortiGate and FortiManager",
      "category": "Network security",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Firewall policies that allow inbound traffic",
        "SSL VPN settings, including MFA",
        "FortiOS versions and their support dates"
      ],
      "secrets": [
        "FORTIMANAGER_HOST",
        "FORTIMANAGER_API_TOKEN"
      ],
      "setup": [
        "Create a REST API administrator with a read-only profile, limited to the refresh job's address.",
        "Store the host and token under the names above.",
        "List the ADOMs or devices in scope.",
        "Run the connector once and check the SSL VPN entries."
      ],
      "notes": "Planned. Remote access appliances on unsupported versions are rated critical."
    },
    {
      "id": "cisco-firewall",
      "name": "Cisco Secure Firewall",
      "category": "Network security",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Access control policies that allow inbound traffic",
        "Remote access VPN settings",
        "Device software versions"
      ],
      "secrets": [
        "FMC_HOST",
        "FMC_USERNAME",
        "FMC_PASSWORD"
      ],
      "setup": [
        "Create a Firewall Management Center user with a read-only role for the API.",
        "Store the host and credentials under the names above.",
        "List the managed devices in scope.",
        "Run the connector once and compare published services with the perimeter list."
      ],
      "notes": "Planned."
    },
    {
      "id": "checkpoint",
      "name": "Check Point Quantum",
      "category": "Network security",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Access rules that allow inbound traffic",
        "Gateway versions and their support dates"
      ],
      "secrets": [
        "CHECKPOINT_MGMT_HOST",
        "CHECKPOINT_API_KEY"
      ],
      "setup": [
        "Create an administrator with a read-only permission profile and an API key in SmartConsole.",
        "Allow API access from the refresh job's address only.",
        "Store the management host and key under the names above.",
        "Run the connector once and review the inbound rules it reports."
      ],
      "notes": "Planned."
    },
    {
      "id": "zscaler",
      "name": "Zscaler",
      "category": "Zero trust and SSE",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Private applications reached through ZPA instead of the VPN",
        "Which users and segments can reach each application"
      ],
      "secrets": [
        "ZSCALER_CLIENT_ID",
        "ZSCALER_CLIENT_SECRET",
        "ZSCALER_VANITY_DOMAIN"
      ],
      "setup": [
        "In ZIdentity, create an API client with read-only roles for ZIA and ZPA.",
        "Store the client ID, secret, and vanity domain under the names above.",
        "Map ZPA segment groups to environments.",
        "Run the connector once. Applications moved behind ZPA come off the perimeter list."
      ],
      "notes": "Planned. Replacing VPN access with per-application access lowers perimeter exposure."
    },
    {
      "id": "cloudflare-zero-trust",
      "name": "Cloudflare Zero Trust",
      "category": "Zero trust and SSE",
      "status": "planned",
      "feeds": [
        "Compensating Controls",
        "Quantum Safe"
      ],
      "provides": [
        "Applications protected by Cloudflare Access, and their policies",
        "Tunnels that publish internal services without open ports",
        "Whether post-quantum key exchange is on for each hostname"
      ],
      "secrets": [
        "CLOUDFLARE_API_TOKEN",
        "CLOUDFLARE_ACCOUNT_ID"
      ],
      "setup": [
        "Create an API token with Access: Apps and Policies Read and Cloudflare Tunnel Read.",
        "Store it with the account ID under the names above. It can share the token from the Cloudflare connector if the scopes are added there.",
        "List the applications in scope.",
        "Run the connector once and compare tunnel-published hosts with the perimeter list."
      ],
      "notes": "Planned. Separate from the Cloudflare edge connector, which reads certificates and TLS settings."
    },
    {
      "id": "netskope",
      "name": "Netskope",
      "category": "Zero trust and SSE",
      "status": "planned",
      "feeds": [
        "Compensating Controls",
        "Third Party Risk"
      ],
      "provides": [
        "Private access applications and their policies",
        "Cloud applications in use, as an inventory of third-party services"
      ],
      "secrets": [
        "NETSKOPE_TENANT",
        "NETSKOPE_API_TOKEN"
      ],
      "setup": [
        "Create a REST API v2 token with read access to the private apps and application events endpoints.",
        "Store the tenant name and token under the names above.",
        "Review which cloud applications are vendors to track.",
        "Run the connector once."
      ],
      "notes": "Planned."
    },
    {
      "id": "illumio",
      "name": "Illumio",
      "category": "Micro-segmentation",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Workloads and the share in enforced segments, per environment",
        "Rules that allow traffic between environments"
      ],
      "secrets": [
        "ILLUMIO_PCE_URL",
        "ILLUMIO_ORG_ID",
        "ILLUMIO_API_KEY",
        "ILLUMIO_API_SECRET"
      ],
      "setup": [
        "Create an API key for a user with the read-only role in the Policy Compute Engine.",
        "Store the PCE address, organization ID, key, and secret under the names above.",
        "Map Illumio environment labels to the environments in the controls inventory.",
        "Run the connector once. Workloads in visibility-only mode count as not segmented."
      ],
      "notes": "Planned. The direct source for micro-segmentation coverage."
    },
    {
      "id": "guardicore",
      "name": "Akamai Guardicore Segmentation",
      "category": "Micro-segmentation",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Assets with an agent and the share under enforced policy",
        "Flows between environments that policy allows"
      ],
      "secrets": [
        "GUARDICORE_URL",
        "GUARDICORE_USERNAME",
        "GUARDICORE_PASSWORD"
      ],
      "setup": [
        "Create a user with a read-only role for the management API.",
        "Store the address and credentials under the names above.",
        "Map Guardicore labels to environments.",
        "Run the connector once and compare coverage with the controls inventory."
      ],
      "notes": "Planned."
    },
    {
      "id": "vmware-nsx",
      "name": "VMware NSX",
      "category": "Micro-segmentation",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Distributed firewall policy coverage per segment",
        "Virtual machines outside any security group"
      ],
      "secrets": [
        "NSX_MANAGER",
        "NSX_USERNAME",
        "NSX_PASSWORD"
      ],
      "setup": [
        "Create an NSX user with the Auditor role.",
        "Store the manager address and credentials under the names above.",
        "Map NSX groups or tags to environments.",
        "Run the connector once. Virtual machines covered only by a default allow rule count as not segmented."
      ],
      "notes": "Planned."
    },
    {
      "id": "vmware-vcenter",
      "name": "VMware vCenter",
      "category": "Virtualization and platforms",
      "status": "planned",
      "feeds": [
        "Compensating Controls",
        "Quantum Safe"
      ],
      "provides": [
        "ESXi and vCenter versions, for end-of-support tracking",
        "Guest operating systems and versions of every virtual machine",
        "Certificates on vCenter and ESXi hosts"
      ],
      "secrets": [
        "VCENTER_HOST",
        "VCENTER_USERNAME",
        "VCENTER_PASSWORD"
      ],
      "setup": [
        "Create a vCenter role with read-only privileges, and assign it to a service account at the top of the inventory.",
        "Store the host and credentials under the names above.",
        "List the vCenter instances in scope.",
        "Run the connector once. vSphere 7.0 hosts appear as end-of-support platforms."
      ],
      "notes": "Planned. Guest OS data finds Windows Server 2012 R2 and 2016 virtual machines nobody listed."
    },
    {
      "id": "azure-arc",
      "name": "Azure Arc",
      "category": "Virtualization and platforms",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Servers outside Azure with operating system versions",
        "Extended Security Updates license assignment per server"
      ],
      "secrets": [
        "AZURE_TENANT_ID",
        "AZURE_CLIENT_ID",
        "AZURE_CLIENT_SECRET"
      ],
      "setup": [
        "Use the app registration from the Azure connector.",
        "Assign it the Reader role on the resource groups that hold Arc-enabled servers.",
        "Run the connector once. It reads servers and ESU licenses through Azure Resource Graph.",
        "Check that servers enrolled in ESU show as extended updates, not out of support."
      ],
      "notes": "Planned. Tells covered Windows Server and SQL Server systems apart from uncovered ones."
    },
    {
      "id": "intune",
      "name": "Microsoft Intune",
      "category": "Virtualization and platforms",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Managed devices with Windows version and build",
        "Devices still on Windows 10, and whether they are enrolled in extended updates"
      ],
      "secrets": [
        "AZURE_TENANT_ID",
        "AZURE_CLIENT_ID",
        "AZURE_CLIENT_SECRET"
      ],
      "setup": [
        "Use the app registration from the Azure connector.",
        "Grant the Microsoft Graph application permission DeviceManagementManagedDevices.Read.All, then grant admin consent.",
        "Run the connector once.",
        "Compare the Windows 10 count with the infrastructure list."
      ],
      "notes": "Planned. Shares credentials with the Azure connector."
    },
    {
      "id": "tenable",
      "name": "Tenable",
      "category": "Exposure management",
      "status": "planned",
      "feeds": [
        "Compensating Controls",
        "Third Party Risk"
      ],
      "provides": [
        "Vulnerabilities and end-of-life software found on hosts",
        "Internet-facing assets from external scans"
      ],
      "secrets": [
        "TENABLE_ACCESS_KEY",
        "TENABLE_SECRET_KEY"
      ],
      "setup": [
        "Create a user with a Basic or read-only role and generate API keys for it.",
        "Store the access and secret keys under the names above.",
        "Choose the networks or tags in scope.",
        "Run the connector once. Unsupported-software plugins feed the end-of-support list."
      ],
      "notes": "Planned."
    },
    {
      "id": "qualys",
      "name": "Qualys",
      "category": "Exposure management",
      "status": "planned",
      "feeds": [
        "Compensating Controls",
        "Quantum Safe"
      ],
      "provides": [
        "Host vulnerabilities and end-of-life detections",
        "TLS configuration and certificate inventory"
      ],
      "secrets": [
        "QUALYS_API_URL",
        "QUALYS_USERNAME",
        "QUALYS_PASSWORD"
      ],
      "setup": [
        "Create a reader-role user with API access.",
        "Store the platform URL and credentials under the names above.",
        "Choose the asset groups in scope.",
        "Run the connector once and compare its certificate list with the CBOM."
      ],
      "notes": "Planned. Certificate data can extend the TLS scan to hosts the scan helper cannot reach."
    },
    {
      "id": "rapid7",
      "name": "Rapid7 InsightVM",
      "category": "Exposure management",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Asset inventory with operating systems",
        "Vulnerabilities and end-of-life software"
      ],
      "secrets": [
        "RAPID7_REGION",
        "RAPID7_API_KEY"
      ],
      "setup": [
        "Create an organization API key from a user with read-only access.",
        "Store the region and key under the names above.",
        "Choose the sites in scope.",
        "Run the connector once and check the platform counts."
      ],
      "notes": "Planned."
    },
    {
      "id": "securityscorecard",
      "name": "SecurityScorecard",
      "category": "Third-party risk ratings",
      "status": "planned",
      "feeds": [
        "Third Party Risk"
      ],
      "provides": [
        "Outside-in security ratings for each supplier",
        "Issues found on a supplier's public assets"
      ],
      "secrets": [
        "SSC_API_TOKEN"
      ],
      "setup": [
        "Create an API token from a bot user with read access.",
        "Store it as SSC_API_TOKEN.",
        "Add each tiered supplier to a portfolio in SecurityScorecard.",
        "Run the connector once. Ratings appear next to each supplier tier."
      ],
      "notes": "Planned. Extends third-party risk beyond software libraries to service providers."
    },
    {
      "id": "bitsight",
      "name": "Bitsight",
      "category": "Third-party risk ratings",
      "status": "planned",
      "feeds": [
        "Third Party Risk"
      ],
      "provides": [
        "Security ratings and trend for each supplier",
        "Supplier findings such as exposed services and patching cadence"
      ],
      "secrets": [
        "BITSIGHT_API_TOKEN"
      ],
      "setup": [
        "Create an API token for a user with read access.",
        "Store it as BITSIGHT_API_TOKEN.",
        "Follow each tiered supplier in Bitsight.",
        "Run the connector once and compare ratings with the supplier tiers."
      ],
      "notes": "Planned. An alternative to SecurityScorecard."
    },
    {
      "id": "keyfactor",
      "name": "Keyfactor Command",
      "category": "Machine identity",
      "status": "planned",
      "feeds": [
        "Quantum Safe"
      ],
      "provides": [
        "Certificate inventory with algorithm, key size, and expiry, including private CAs",
        "Where each certificate is deployed"
      ],
      "secrets": [
        "KEYFACTOR_HOST",
        "KEYFACTOR_CLIENT_ID",
        "KEYFACTOR_CLIENT_SECRET"
      ],
      "setup": [
        "Create an API client with a read-only security role.",
        "Store the host, client ID, and secret under the names above.",
        "Choose the certificate collections in scope.",
        "Run the connector once. Internal certificates no scan reaches join the Quantum Safe inventory."
      ],
      "notes": "Planned. Private PKI is often the slowest part of a post-quantum migration."
    },
    {
      "id": "venafi",
      "name": "Venafi (CyberArk)",
      "category": "Machine identity",
      "status": "planned",
      "feeds": [
        "Quantum Safe"
      ],
      "provides": [
        "Certificates across public and private CAs, with algorithms and owners",
        "Certificates due to renew, so algorithm changes can ride on renewals"
      ],
      "secrets": [
        "VENAFI_API_KEY"
      ],
      "setup": [
        "Create an API key for a user with a read-only role in TLS Protect Cloud.",
        "Store it as VENAFI_API_KEY.",
        "Choose the applications in scope.",
        "Run the connector once and compare owners with the endpoint list."
      ],
      "notes": "Planned. Renewals are the cheapest moment to move a certificate to a new algorithm."
    },
    {
      "id": "rubrik",
      "name": "Rubrik Security Cloud",
      "category": "Backup and recovery",
      "status": "planned",
      "feeds": [
        "Compensating Controls"
      ],
      "provides": [
        "Which workloads have immutable backups and how recent they are",
        "Whether backup copies are isolated from the production network"
      ],
      "secrets": [
        "RUBRIK_URL",
        "RUBRIK_CLIENT_ID",
        "RUBRIK_CLIENT_SECRET"
      ],
      "setup": [
        "Create a service account with a read-only role in Rubrik Security Cloud.",
        "Store the account URL, client ID, and secret under the names above.",
        "Map SLA domains to environments.",
        "Run the connector once. Isolated and immutable copies set the isolation status of the backup vault."
      ],
      "notes": "Planned. The source for whether backups would survive ransomware."
    },
    {
      "id": "cbomkit",
      "name": "CBOMkit (PQCA)",
      "category": "Cryptographic discovery and CBOM",
      "status": "planned",
      "feeds": [
        "Tranche Security: Quantum"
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
        "Tranche Security: Quantum"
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
        "Tranche Security: Quantum"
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
        "Tranche Security: Quantum"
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
        "Tranche Security: Quantum"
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
        "Tranche Security: Quantum"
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
        "Tranche Security: Quantum"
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
        "Tranche Security: Quantum"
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
        "Tranche Security: Quantum"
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
        "Tranche Security: Quantum"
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
        "Tranche Security: Quantum"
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
        "Tranche Security: Quantum"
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
    }
  ],
  "companies": [
    {
      "assessment": {
        "companyId": "co-contoso",
        "name": "Contoso",
        "sector": "Wealth management",
        "generatedAt": "2026-12-03T00:00:00.000Z",
        "scores": {
          "software": 60.4,
          "crypto": 75.2,
          "overall": 67,
          "band": "high"
        },
        "actions": [
          {
            "id": "sw-vuln:pkg:npm/node-forge@1.2.1",
            "area": "software",
            "title": "node-forge 1.2.1 has 2 known vulnerabilities",
            "action": "Upgrade node-forge to 1.3.0",
            "effort": "low",
            "scoreReduction": 10.7,
            "priority": 10.7
          },
          {
            "id": "cr-tls:reports-legacy.contoso.example",
            "area": "crypto",
            "title": "TLS 1.1 is enabled at reports-legacy.contoso.example",
            "action": "Disable TLS 1.1 on reports-legacy.contoso.example",
            "effort": "low",
            "scoreReduction": 4.4,
            "priority": 4.4
          },
          {
            "id": "sw-vuln:pkg:npm/jsonwebtoken@8.5.1",
            "area": "software",
            "title": "jsonwebtoken 8.5.1 has 1 known vulnerability",
            "action": "Upgrade jsonwebtoken to 9.0.0",
            "effort": "low",
            "scoreReduction": 3.1,
            "priority": 3.1
          },
          {
            "id": "cr-expiring:custody-feed.contoso.example",
            "area": "crypto",
            "title": "Certificate at custody-feed.contoso.example expires in 19 days",
            "action": "Renew the certificate at custody-feed.contoso.example before it expires",
            "effort": "low",
            "scoreReduction": 2.5,
            "priority": 2.5
          },
          {
            "id": "sw-supplier:unknown",
            "area": "software",
            "title": "4 components have no recorded supplier",
            "action": "Record the supplier for each component, starting with nodemailer",
            "effort": "medium",
            "scoreReduction": 3.1,
            "priority": 1.6
          },
          {
            "id": "sw-vuln:pkg:npm/moment@2.29.1",
            "area": "software",
            "title": "moment 2.29.1 has 1 known vulnerability",
            "action": "Upgrade moment to 2.29.4",
            "effort": "low",
            "scoreReduction": 1.5,
            "priority": 1.5
          },
          {
            "id": "sw-vuln:pkg:npm/xlsx@0.18.5",
            "area": "software",
            "title": "xlsx 0.18.5 has 1 known vulnerability",
            "action": "Upgrade xlsx to a patched release",
            "effort": "low",
            "scoreReduction": 1.5,
            "priority": 1.5
          },
          {
            "id": "cr-expiring:backup.corp.contoso.example",
            "area": "crypto",
            "title": "Certificate at backup.corp.contoso.example expires in 12 days",
            "action": "Renew the certificate at backup.corp.contoso.example before it expires",
            "effort": "low",
            "scoreReduction": 1.2,
            "priority": 1.2
          },
          {
            "id": "sw-eol:pkg:npm/node-uuid@1.4.8",
            "area": "software",
            "title": "node-uuid 1.4.8 is end-of-life",
            "action": "Replace node-uuid with a supported package",
            "effort": "high",
            "scoreReduction": 2.3,
            "priority": 0.8
          },
          {
            "id": "sw-vuln:pkg:npm/xml2js@0.4.23",
            "area": "software",
            "title": "xml2js 0.4.23 has 1 known vulnerability",
            "action": "Upgrade xml2js to 0.5.0",
            "effort": "low",
            "scoreReduction": 0.6,
            "priority": 0.6
          },
          {
            "id": "cr-pqc:www.contoso.example",
            "area": "crypto",
            "title": "ECDSA key at www.contoso.example is vulnerable to future quantum attacks",
            "action": "Add www.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:clients.contoso.example",
            "area": "crypto",
            "title": "ECDSA key at clients.contoso.example is vulnerable to future quantum attacks",
            "action": "Add clients.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:app-api.contoso.example",
            "area": "crypto",
            "title": "ECDSA key at app-api.contoso.example is vulnerable to future quantum attacks",
            "action": "Add app-api.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:advisors.contoso.example",
            "area": "crypto",
            "title": "RSA key at advisors.contoso.example is vulnerable to future quantum attacks",
            "action": "Add advisors.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:onboarding.contoso.example",
            "area": "crypto",
            "title": "RSA key at onboarding.contoso.example is vulnerable to future quantum attacks",
            "action": "Add onboarding.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:docs.contoso.example",
            "area": "crypto",
            "title": "RSA key at docs.contoso.example is vulnerable to future quantum attacks",
            "action": "Add docs.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:trade.contoso.example",
            "area": "crypto",
            "title": "RSA key at trade.contoso.example is vulnerable to future quantum attacks",
            "action": "Add trade.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:fix.contoso.example",
            "area": "crypto",
            "title": "RSA key at fix.contoso.example is vulnerable to future quantum attacks",
            "action": "Add fix.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:custody-feed.contoso.example",
            "area": "crypto",
            "title": "RSA key at custody-feed.contoso.example is vulnerable to future quantum attacks",
            "action": "Add custody-feed.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:sso.contoso.example",
            "area": "crypto",
            "title": "ECDSA key at sso.contoso.example is vulnerable to future quantum attacks",
            "action": "Add sso.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:vpn.contoso.example",
            "area": "crypto",
            "title": "RSA key at vpn.contoso.example is vulnerable to future quantum attacks",
            "action": "Add vpn.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:mail.contoso.example",
            "area": "crypto",
            "title": "RSA key at mail.contoso.example is vulnerable to future quantum attacks",
            "action": "Add mail.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:pay.contoso.example",
            "area": "crypto",
            "title": "ECDSA key at pay.contoso.example is vulnerable to future quantum attacks",
            "action": "Add pay.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:reports-legacy.contoso.example",
            "area": "crypto",
            "title": "RSA key at reports-legacy.contoso.example is vulnerable to future quantum attacks",
            "action": "Add reports-legacy.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.5,
            "priority": 0.2
          },
          {
            "id": "cr-pqc:pms.corp.contoso.example",
            "area": "crypto",
            "title": "RSA key at pms.corp.contoso.example is vulnerable to future quantum attacks",
            "action": "Add pms.corp.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.2,
            "priority": 0.1
          },
          {
            "id": "cr-pqc:crm.corp.contoso.example",
            "area": "crypto",
            "title": "RSA key at crm.corp.contoso.example is vulnerable to future quantum attacks",
            "action": "Add crm.corp.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.2,
            "priority": 0.1
          },
          {
            "id": "cr-pqc:warehouse.corp.contoso.example",
            "area": "crypto",
            "title": "RSA key at warehouse.corp.contoso.example is vulnerable to future quantum attacks",
            "action": "Add warehouse.corp.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.2,
            "priority": 0.1
          },
          {
            "id": "cr-pqc:sql-reports.corp.contoso.example",
            "area": "crypto",
            "title": "RSA key at sql-reports.corp.contoso.example is vulnerable to future quantum attacks",
            "action": "Add sql-reports.corp.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.2,
            "priority": 0.1
          },
          {
            "id": "cr-pqc:events.corp.contoso.example",
            "area": "crypto",
            "title": "ECDSA key at events.corp.contoso.example is vulnerable to future quantum attacks",
            "action": "Add events.corp.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.2,
            "priority": 0.1
          },
          {
            "id": "cr-pqc:ingress.corp.contoso.example",
            "area": "crypto",
            "title": "ECDSA key at ingress.corp.contoso.example is vulnerable to future quantum attacks",
            "action": "Add ingress.corp.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.2,
            "priority": 0.1
          },
          {
            "id": "cr-pqc:hr.corp.contoso.example",
            "area": "crypto",
            "title": "RSA key at hr.corp.contoso.example is vulnerable to future quantum attacks",
            "action": "Add hr.corp.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.2,
            "priority": 0.1
          },
          {
            "id": "cr-pqc:backup.corp.contoso.example",
            "area": "crypto",
            "title": "RSA key at backup.corp.contoso.example is vulnerable to future quantum attacks",
            "action": "Add backup.corp.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.2,
            "priority": 0.1
          },
          {
            "id": "cr-pqc:vcenter.corp.contoso.example",
            "area": "crypto",
            "title": "RSA key at vcenter.corp.contoso.example is vulnerable to future quantum attacks",
            "action": "Add vcenter.corp.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.2,
            "priority": 0.1
          },
          {
            "id": "cr-pqc:kms.corp.contoso.example",
            "area": "crypto",
            "title": "RSA key at kms.corp.contoso.example is vulnerable to future quantum attacks",
            "action": "Add kms.corp.contoso.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.2,
            "priority": 0.1
          }
        ],
        "vulnerablePurls": [
          "pkg:npm/node-forge@1.2.1"
        ],
        "dependencies": {
          "total": 21,
          "clean": 15,
          "fixable": 4,
          "noFixPath": 1,
          "eol": 1,
          "readyPct": 71
        },
        "vendors": [
          {
            "vendor": "Community maintainers",
            "components": [
              "node-uuid@1.4.8",
              "xml2js@0.4.23"
            ],
            "componentCount": 2,
            "criticalComponents": 0,
            "tier": "act",
            "options": [
              {
                "kind": "end-of-life",
                "text": "End of life: node-uuid. Choose a supported successor. The owning team decides which."
              },
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          },
          {
            "vendor": "SheetJS",
            "components": [
              "xlsx@0.18.5"
            ],
            "componentCount": 1,
            "criticalComponents": 0,
            "tier": "act",
            "options": [
              {
                "kind": "no-fix-path",
                "text": "No published fix for xlsx. Isolate the component or replace it, and qualify an alternative now."
              },
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          },
          {
            "vendor": "Digital Bazaar",
            "components": [
              "node-forge@1.2.1"
            ],
            "componentCount": 1,
            "criticalComponents": 1,
            "tier": "watch",
            "options": [
              {
                "kind": "internet-facing",
                "text": "1 internet-facing component depends on this supplier. Keep a tested fallback or a second release line."
              },
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          },
          {
            "vendor": "Auth0 maintainers",
            "components": [
              "jsonwebtoken@8.5.1"
            ],
            "componentCount": 1,
            "criticalComponents": 0,
            "tier": "stable",
            "options": [
              {
                "kind": "internet-facing",
                "text": "1 internet-facing component depends on this supplier. Keep a tested fallback or a second release line."
              },
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          },
          {
            "vendor": "Helmet maintainers",
            "components": [
              "helmet@8.0.0"
            ],
            "componentCount": 1,
            "criticalComponents": 0,
            "tier": "stable",
            "options": [
              {
                "kind": "internet-facing",
                "text": "1 internet-facing component depends on this supplier. Keep a tested fallback or a second release line."
              },
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          },
          {
            "vendor": "Matt Zabriskie and contributors",
            "components": [
              "axios@1.7.7"
            ],
            "componentCount": 1,
            "criticalComponents": 0,
            "tier": "stable",
            "options": [
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          },
          {
            "vendor": "Moment.js maintainers",
            "components": [
              "moment@2.29.1"
            ],
            "componentCount": 1,
            "criticalComponents": 0,
            "tier": "stable",
            "options": [
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          },
          {
            "vendor": "node-postgres contributors",
            "components": [
              "pg@8.13.1"
            ],
            "componentCount": 1,
            "criticalComponents": 0,
            "tier": "stable",
            "options": [
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          },
          {
            "vendor": "OpenJS Foundation",
            "components": [
              "express@4.21.2",
              "body-parser@1.20.3",
              "lodash@4.17.21"
            ],
            "componentCount": 3,
            "criticalComponents": 0,
            "tier": "stable",
            "options": [
              {
                "kind": "internet-facing",
                "text": "1 internet-facing component depends on this supplier. Keep a tested fallback or a second release line."
              },
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          },
          {
            "vendor": "Pino maintainers",
            "components": [
              "pino@9.5.0"
            ],
            "componentCount": 1,
            "criticalComponents": 0,
            "tier": "stable",
            "options": [
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          },
          {
            "vendor": "tediousjs maintainers",
            "components": [
              "mssql@10.0.4",
              "tedious@16.7.1"
            ],
            "componentCount": 2,
            "criticalComponents": 0,
            "tier": "stable",
            "options": [
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          },
          {
            "vendor": "Unknown supplier",
            "components": [
              "nodemailer@6.9.16",
              "pdfmake@0.2.15",
              "@contoso/statements@3.4.0",
              "@contoso/advisor-ui@5.1.2"
            ],
            "componentCount": 4,
            "criticalComponents": 0,
            "tier": "stable",
            "options": [
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          },
          {
            "vendor": "ws maintainers",
            "components": [
              "ws@8.18.0"
            ],
            "componentCount": 1,
            "criticalComponents": 0,
            "tier": "stable",
            "options": [
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          },
          {
            "vendor": "Zod maintainers",
            "components": [
              "zod@3.23.8"
            ],
            "componentCount": 1,
            "criticalComponents": 0,
            "tier": "stable",
            "options": [
              {
                "kind": "pin",
                "text": "Pin exact versions and keep mirrored copies of the artifacts, so a supplier outage does not block rebuilds."
              }
            ]
          }
        ],
        "crypto": {
          "endpointCount": 24,
          "ready": 8,
          "partial": 15,
          "remediate": 1,
          "readyPct": 33,
          "pqcPlanned": 24,
          "endpoints": [
            {
              "location": "www.contoso.example",
              "exposure": "internet",
              "tls": "1.3",
              "key": {
                "algorithm": "ECDSA",
                "bits": 256,
                "expiresAt": "2027-08-30T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "ready",
              "steps": [
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "clients.contoso.example",
              "exposure": "internet",
              "tls": "1.3",
              "key": {
                "algorithm": "ECDSA",
                "bits": 256,
                "expiresAt": "2027-06-14T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "ready",
              "steps": [
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "app-api.contoso.example",
              "exposure": "internet",
              "tls": "1.3",
              "key": {
                "algorithm": "ECDSA",
                "bits": 256,
                "expiresAt": "2027-05-02T00:00:00Z"
              },
              "ciphers": [
                "AES-128-GCM",
                "CHACHA20-POLY1305"
              ],
              "readiness": "ready",
              "steps": [
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "advisors.contoso.example",
              "exposure": "internet",
              "tls": "1.3",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2027-03-20T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "partial",
              "steps": [
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal",
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "onboarding.contoso.example",
              "exposure": "internet",
              "tls": "1.3",
              "key": {
                "algorithm": "RSA",
                "bits": 3072,
                "expiresAt": "2027-09-01T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "ready",
              "steps": [
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "docs.contoso.example",
              "exposure": "internet",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2027-02-11T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM",
                "AES-128-CBC"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3",
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal",
                "Replace CBC-mode ciphers with AES-GCM or ChaCha20-Poly1305",
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "trade.contoso.example",
              "exposure": "internet",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 3072,
                "expiresAt": "2027-04-18T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3",
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "fix.contoso.example",
              "exposure": "internet",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2027-01-31T00:00:00Z"
              },
              "ciphers": [
                "AES-256-CBC"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3",
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal",
                "Replace CBC-mode ciphers with AES-GCM or ChaCha20-Poly1305",
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "custody-feed.contoso.example",
              "exposure": "internet",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2026-12-22T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3",
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal",
                "Renew the certificate; it expires in 19 days",
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "sso.contoso.example",
              "exposure": "internet",
              "tls": "1.3",
              "key": {
                "algorithm": "ECDSA",
                "bits": 256,
                "expiresAt": "2027-07-01T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "ready",
              "steps": [
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "vpn.contoso.example",
              "exposure": "internet",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2027-05-30T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3",
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal",
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "mail.contoso.example",
              "exposure": "internet",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2027-03-05T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM",
                "AES-128-CBC"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3",
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal",
                "Replace CBC-mode ciphers with AES-GCM or ChaCha20-Poly1305",
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "pay.contoso.example",
              "exposure": "internet",
              "tls": "1.3",
              "key": {
                "algorithm": "ECDSA",
                "bits": 256,
                "expiresAt": "2027-06-01T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "ready",
              "steps": [
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "reports-legacy.contoso.example",
              "exposure": "internet",
              "tls": "1.1",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2027-01-15T00:00:00Z"
              },
              "ciphers": [
                "AES-128-CBC"
              ],
              "readiness": "remediate",
              "steps": [
                "Disable TLS 1.1 and require TLS 1.2 or higher",
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal",
                "Replace CBC-mode ciphers with AES-GCM or ChaCha20-Poly1305",
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "pms.corp.contoso.example",
              "exposure": "internal",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2027-08-09T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3",
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal"
              ]
            },
            {
              "location": "crm.corp.contoso.example",
              "exposure": "internal",
              "tls": "1.3",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2027-04-22T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "partial",
              "steps": [
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal"
              ]
            },
            {
              "location": "warehouse.corp.contoso.example",
              "exposure": "internal",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 4096,
                "expiresAt": "2027-10-30T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3"
              ]
            },
            {
              "location": "sql-reports.corp.contoso.example",
              "exposure": "internal",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2027-02-28T00:00:00Z"
              },
              "ciphers": [
                "AES-128-CBC"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3",
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal",
                "Replace CBC-mode ciphers with AES-GCM or ChaCha20-Poly1305"
              ]
            },
            {
              "location": "events.corp.contoso.example",
              "exposure": "internal",
              "tls": "1.3",
              "key": {
                "algorithm": "ECDSA",
                "bits": 256,
                "expiresAt": "2027-11-15T00:00:00Z"
              },
              "ciphers": [
                "AES-128-GCM"
              ],
              "readiness": "ready",
              "steps": []
            },
            {
              "location": "ingress.corp.contoso.example",
              "exposure": "internal",
              "tls": "1.3",
              "key": {
                "algorithm": "ECDSA",
                "bits": 256,
                "expiresAt": "2027-09-12T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "ready",
              "steps": []
            },
            {
              "location": "hr.corp.contoso.example",
              "exposure": "internal",
              "tls": "1.3",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2027-05-19T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "partial",
              "steps": [
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal"
              ]
            },
            {
              "location": "backup.corp.contoso.example",
              "exposure": "internal",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2026-12-15T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3",
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal",
                "Renew the certificate; it expires in 12 days"
              ]
            },
            {
              "location": "vcenter.corp.contoso.example",
              "exposure": "internal",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2027-01-20T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3",
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal"
              ]
            },
            {
              "location": "kms.corp.contoso.example",
              "exposure": "internal",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 3072,
                "expiresAt": "2028-03-01T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3"
              ]
            }
          ]
        },
        "quantum": {
          "asOf": "2026-12-03T00:00:00.000Z",
          "asOfYear": 2026.9,
          "planningYear": 2030,
          "endpointCount": 24,
          "protected": 3,
          "exposed": 7,
          "blocked": 13,
          "classical": 1,
          "harvestNowDecryptLater": 18,
          "assumedShelfLife": 0,
          "safePct": 13,
          "keyExchangeMix": [
            {
              "label": "X25519",
              "count": 8,
              "safe": false
            },
            {
              "label": "ECDHE P-256",
              "count": 7,
              "safe": false
            },
            {
              "label": "ECDHE P-384",
              "count": 3,
              "safe": false
            },
            {
              "label": "RSA key transport",
              "count": 3,
              "safe": false
            },
            {
              "label": "X25519MLKEM768",
              "count": 3,
              "safe": true
            }
          ],
          "signatureMix": [
            {
              "label": "RSA 2048",
              "count": 13,
              "safe": false
            },
            {
              "label": "ECDSA 256",
              "count": 7,
              "safe": false
            },
            {
              "label": "RSA 3072",
              "count": 3,
              "safe": false
            },
            {
              "label": "RSA 4096",
              "count": 1,
              "safe": false
            }
          ],
          "waves": [
            {
              "wave": 1,
              "label": "Wave 1",
              "window": "Now to end of 2027",
              "from": 2026.9,
              "to": 2028,
              "count": 7,
              "endpoints": [
                "app-api.contoso.example",
                "crm.corp.contoso.example",
                "advisors.contoso.example",
                "onboarding.contoso.example",
                "pay.contoso.example",
                "hr.corp.contoso.example",
                "events.corp.contoso.example"
              ]
            },
            {
              "wave": 2,
              "label": "Wave 2",
              "window": "2028",
              "from": 2028,
              "to": 2029,
              "count": 11,
              "endpoints": [
                "kms.corp.contoso.example",
                "docs.contoso.example",
                "pms.corp.contoso.example",
                "custody-feed.contoso.example",
                "mail.contoso.example",
                "reports-legacy.contoso.example",
                "sql-reports.corp.contoso.example",
                "warehouse.corp.contoso.example",
                "fix.contoso.example",
                "trade.contoso.example",
                "vpn.contoso.example"
              ]
            },
            {
              "wave": 3,
              "label": "Wave 3",
              "window": "2029 to 2030",
              "from": 2029,
              "to": 2031,
              "count": 3,
              "endpoints": [
                "backup.corp.contoso.example",
                "vcenter.corp.contoso.example",
                "sso.contoso.example"
              ]
            }
          ],
          "phases": [
            {
              "id": "inventory",
              "label": "Inventory and crypto-agility",
              "from": 2026,
              "to": 2027.5,
              "text": "Keep the CBOM current, name an owner for each endpoint, and ask each vendor for its post-quantum date.",
              "endpointCount": 24
            },
            {
              "id": "wave1",
              "label": "Hybrid key exchange on exposed endpoints",
              "from": 2026.9,
              "to": 2028,
              "text": "Turn on X25519MLKEM768 where TLS 1.3 is already running and the data outlives the planning year.",
              "endpointCount": 7
            },
            {
              "id": "wave2",
              "label": "TLS 1.3 upgrades, then hybrid key exchange",
              "from": 2028,
              "to": 2029,
              "text": "Endpoints on TLS 1.2 or older cannot negotiate ML-KEM until the TLS stack is upgraded.",
              "endpointCount": 11
            },
            {
              "id": "wave3",
              "label": "Remaining classical key exchange",
              "from": 2029,
              "to": 2031,
              "text": "Internal and short-lived data. Finish before NIST deprecates classical key exchange after 2030.",
              "endpointCount": 3
            },
            {
              "id": "signatures",
              "label": "Post-quantum certificates and retirement",
              "from": 2030,
              "to": 2036,
              "text": "Move certificate signatures to ML-DSA (FIPS 204) as CAs and clients support it, then retire RSA and ECDSA.",
              "endpointCount": 24
            }
          ],
          "milestones": [
            {
              "year": 2024.62,
              "date": "August 2024",
              "label": "NIST publishes ML-KEM, ML-DSA, and SLH-DSA",
              "source": "FIPS 203, 204, 205"
            },
            {
              "year": 2025.48,
              "date": "June 2025",
              "label": "EU agrees a coordinated post-quantum roadmap",
              "source": "EU PQC roadmap"
            },
            {
              "year": 2026.82,
              "date": "October 2026",
              "label": "NIST sets the RSA and ECC retirement schedule",
              "source": "NIST IR 8547"
            },
            {
              "year": 2027,
              "date": "End of 2026",
              "label": "EU: national plans and cryptographic inventories in place",
              "source": "EU PQC roadmap"
            },
            {
              "year": 2031,
              "date": "End of 2030",
              "label": "EU: high-risk systems, finance included, migrated",
              "source": "EU PQC roadmap"
            },
            {
              "year": 2031,
              "date": "After 2030",
              "label": "NIST deprecates RSA, ECDSA, EdDSA, and ECDH",
              "source": "NIST IR 8547"
            },
            {
              "year": 2033,
              "date": "2033",
              "label": "NSA requires post-quantum only for web and cloud services",
              "source": "CNSA 2.0"
            },
            {
              "year": 2036,
              "date": "After 2035",
              "label": "NIST disallows quantum-vulnerable public-key algorithms",
              "source": "NIST IR 8547, NSM-10"
            }
          ],
          "endpoints": [
            {
              "location": "app-api.contoso.example",
              "system": "Mobile app API",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "ECDSA 256",
              "shelfLifeYears": 25,
              "shelfLifeAssumed": false,
              "terminator": "load-balancer",
              "migrationYears": 1,
              "confidentialUntil": 2051,
              "moscaMargin": -22.9,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the load balancer, keeping X25519 as the fallback",
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            },
            {
              "location": "crm.corp.contoso.example",
              "system": "Client relationship management",
              "exposure": "internal",
              "tls": "1.3",
              "keyExchange": "X25519",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 2048",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "terminator": "server",
              "migrationYears": 1.5,
              "confidentialUntil": 2036,
              "moscaMargin": -8.4,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "advisors.contoso.example",
              "system": "Advisor workstation portal",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 2048",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "terminator": "load-balancer",
              "migrationYears": 1,
              "confidentialUntil": 2036,
              "moscaMargin": -7.9,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the load balancer, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "onboarding.contoso.example",
              "system": "Client onboarding and KYC",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 3072",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "terminator": "load-balancer",
              "migrationYears": 1,
              "confidentialUntil": 2036,
              "moscaMargin": -7.9,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the load balancer, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "pay.contoso.example",
              "system": "Client money movement",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "ECDSA 256",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "terminator": "load-balancer",
              "migrationYears": 1,
              "confidentialUntil": 2036,
              "moscaMargin": -7.9,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the load balancer, keeping X25519 as the fallback",
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            },
            {
              "location": "hr.corp.contoso.example",
              "system": "HR and payroll",
              "exposure": "internal",
              "tls": "1.3",
              "keyExchange": "X25519",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 2048",
              "shelfLifeYears": 7,
              "shelfLifeAssumed": false,
              "terminator": "server",
              "migrationYears": 1.5,
              "confidentialUntil": 2033,
              "moscaMargin": -5.4,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "events.corp.contoso.example",
              "system": "Event streaming",
              "exposure": "internal",
              "tls": "1.3",
              "keyExchange": "X25519",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "ECDSA 256",
              "shelfLifeYears": 2,
              "shelfLifeAssumed": false,
              "terminator": "server",
              "migrationYears": 1.5,
              "confidentialUntil": 2028,
              "moscaMargin": -0.4,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            },
            {
              "location": "kms.corp.contoso.example",
              "system": "Key management and HSM",
              "exposure": "internal",
              "tls": "1.2",
              "keyExchange": "ECDHE P-384",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 3072",
              "shelfLifeYears": 30,
              "shelfLifeAssumed": false,
              "terminator": "appliance",
              "migrationYears": 2,
              "confidentialUntil": 2056,
              "moscaMargin": -28.9,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "docs.contoso.example",
              "system": "Document vault: statements and tax forms",
              "exposure": "internet",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 2048",
              "shelfLifeYears": 30,
              "shelfLifeAssumed": false,
              "terminator": "server",
              "migrationYears": 1.5,
              "confidentialUntil": 2056,
              "moscaMargin": -28.4,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "pms.corp.contoso.example",
              "system": "Portfolio management system",
              "exposure": "internal",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 2048",
              "shelfLifeYears": 30,
              "shelfLifeAssumed": false,
              "terminator": "server",
              "migrationYears": 1.5,
              "confidentialUntil": 2056,
              "moscaMargin": -28.4,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "custody-feed.contoso.example",
              "system": "Custodian position feed",
              "exposure": "internet",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 2048",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "terminator": "partner",
              "migrationYears": 3,
              "confidentialUntil": 2036,
              "moscaMargin": -9.9,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 with the counterparty. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) with the counterparty, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "mail.contoso.example",
              "system": "Email gateway",
              "exposure": "internet",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 2048",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "terminator": "appliance",
              "migrationYears": 2,
              "confidentialUntil": 2036,
              "moscaMargin": -8.9,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "reports-legacy.contoso.example",
              "system": "Legacy performance reports",
              "exposure": "internet",
              "tls": "1.1",
              "keyExchange": "RSA key transport",
              "keyExchangeFamily": "rsa",
              "keyExchangeRecorded": true,
              "signature": "RSA 2048",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "terminator": "server",
              "migrationYears": 1.5,
              "confidentialUntil": 2036,
              "moscaMargin": -8.4,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Stop RSA key transport now: it has no forward secrecy, so recorded traffic falls to the server key alone",
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "sql-reports.corp.contoso.example",
              "system": "SQL Server reporting",
              "exposure": "internal",
              "tls": "1.2",
              "keyExchange": "RSA key transport",
              "keyExchangeFamily": "rsa",
              "keyExchangeRecorded": true,
              "signature": "RSA 2048",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "terminator": "server",
              "migrationYears": 1.5,
              "confidentialUntil": 2036,
              "moscaMargin": -8.4,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Stop RSA key transport now: it has no forward secrecy, so recorded traffic falls to the server key alone",
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "warehouse.corp.contoso.example",
              "system": "Data warehouse",
              "exposure": "internal",
              "tls": "1.2",
              "keyExchange": "ECDHE P-384",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 4096",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "terminator": "server",
              "migrationYears": 1.5,
              "confidentialUntil": 2036,
              "moscaMargin": -8.4,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "fix.contoso.example",
              "system": "FIX sessions with executing brokers",
              "exposure": "internet",
              "tls": "1.2",
              "keyExchange": "RSA key transport",
              "keyExchangeFamily": "rsa",
              "keyExchangeRecorded": true,
              "signature": "RSA 2048",
              "shelfLifeYears": 7,
              "shelfLifeAssumed": false,
              "terminator": "partner",
              "migrationYears": 3,
              "confidentialUntil": 2033,
              "moscaMargin": -6.9,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Stop RSA key transport now: it has no forward secrecy, so recorded traffic falls to the server key alone",
                "Upgrade to TLS 1.3 with the counterparty. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) with the counterparty, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "trade.contoso.example",
              "system": "Order routing API",
              "exposure": "internet",
              "tls": "1.2",
              "keyExchange": "ECDHE P-384",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 3072",
              "shelfLifeYears": 7,
              "shelfLifeAssumed": false,
              "terminator": "appliance",
              "migrationYears": 2,
              "confidentialUntil": 2033,
              "moscaMargin": -5.9,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "vpn.contoso.example",
              "system": "Remote access VPN",
              "exposure": "internet",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 2048",
              "shelfLifeYears": 3,
              "shelfLifeAssumed": false,
              "terminator": "appliance",
              "migrationYears": 2,
              "confidentialUntil": 2029,
              "moscaMargin": -1.9,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "backup.corp.contoso.example",
              "system": "Backup console",
              "exposure": "internal",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 2048",
              "shelfLifeYears": 1,
              "shelfLifeAssumed": false,
              "terminator": "appliance",
              "migrationYears": 2,
              "confidentialUntil": 2027,
              "moscaMargin": 0.1,
              "harvestNowDecryptLater": false,
              "status": "blocked",
              "wave": 3,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "vcenter.corp.contoso.example",
              "system": "Virtualization management",
              "exposure": "internal",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "RSA 2048",
              "shelfLifeYears": 1,
              "shelfLifeAssumed": false,
              "terminator": "appliance",
              "migrationYears": 2,
              "confidentialUntil": 2027,
              "moscaMargin": 0.1,
              "harvestNowDecryptLater": false,
              "status": "blocked",
              "wave": 3,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "sso.contoso.example",
              "system": "Single sign-on",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519",
              "keyExchangeFamily": "classical",
              "keyExchangeRecorded": true,
              "signature": "ECDSA 256",
              "shelfLifeYears": 1,
              "shelfLifeAssumed": false,
              "terminator": "load-balancer",
              "migrationYears": 1,
              "confidentialUntil": 2027,
              "moscaMargin": 1.1,
              "harvestNowDecryptLater": false,
              "status": "classical",
              "wave": 3,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the load balancer, keeping X25519 as the fallback",
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            },
            {
              "location": "clients.contoso.example",
              "system": "Client portal",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519MLKEM768",
              "keyExchangeFamily": "pq",
              "keyExchangeRecorded": true,
              "signature": "ECDSA 256",
              "shelfLifeYears": 25,
              "shelfLifeAssumed": false,
              "terminator": "cdn",
              "migrationYears": 0.5,
              "confidentialUntil": 2051,
              "moscaMargin": -22.4,
              "harvestNowDecryptLater": false,
              "status": "protected",
              "wave": 0,
              "steps": [
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            },
            {
              "location": "ingress.corp.contoso.example",
              "system": "Internal platform ingress",
              "exposure": "internal",
              "tls": "1.3",
              "keyExchange": "X25519MLKEM768",
              "keyExchangeFamily": "pq",
              "keyExchangeRecorded": true,
              "signature": "ECDSA 256",
              "shelfLifeYears": 2,
              "shelfLifeAssumed": false,
              "terminator": "load-balancer",
              "migrationYears": 1,
              "confidentialUntil": 2028,
              "moscaMargin": 0.1,
              "harvestNowDecryptLater": false,
              "status": "protected",
              "wave": 0,
              "steps": [
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            },
            {
              "location": "www.contoso.example",
              "system": "Public website",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519MLKEM768",
              "keyExchangeFamily": "pq",
              "keyExchangeRecorded": true,
              "signature": "ECDSA 256",
              "shelfLifeYears": 1,
              "shelfLifeAssumed": false,
              "terminator": "cdn",
              "migrationYears": 0.5,
              "confidentialUntil": 2027,
              "moscaMargin": 1.6,
              "harvestNowDecryptLater": false,
              "status": "protected",
              "wave": 0,
              "steps": [
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            }
          ]
        },
        "controls": {
          "exposureScore": 60,
          "band": "high",
          "perimeter": {
            "score": 77,
            "services": [
              {
                "host": "203.0.113.18",
                "port": 1433,
                "service": "SQL Server",
                "product": "Reporting vendor access",
                "mfa": false,
                "behindWaf": false,
                "environment": "Client data and portfolio accounting",
                "severity": "critical",
                "points": 40,
                "action": "Remove SQL Server on 203.0.113.18:1433 from the internet. Put it behind the VPN or a bastion with MFA"
              },
              {
                "host": "sftp.contoso.example",
                "port": 22,
                "service": "SSH",
                "product": "Custodian file drop",
                "mfa": false,
                "behindWaf": false,
                "environment": "Client data and portfolio accounting",
                "severity": "high",
                "points": 25,
                "action": "Require MFA on the SSH at sftp.contoso.example"
              },
              {
                "host": "reports-legacy.contoso.example",
                "port": 443,
                "service": "HTTPS",
                "product": null,
                "mfa": false,
                "behindWaf": false,
                "environment": "Legacy reporting",
                "severity": "medium",
                "points": 8,
                "action": "Put reports-legacy.contoso.example behind the WAF or the CDN"
              },
              {
                "host": "advisors.contoso.example",
                "port": 443,
                "service": "HTTPS",
                "product": null,
                "mfa": false,
                "behindWaf": true,
                "environment": "Client data and portfolio accounting",
                "severity": "low",
                "points": 1,
                "action": null
              },
              {
                "host": "clients.contoso.example",
                "port": 443,
                "service": "HTTPS",
                "product": null,
                "mfa": false,
                "behindWaf": true,
                "environment": "Client data and portfolio accounting",
                "severity": "low",
                "points": 1,
                "action": null
              },
              {
                "host": "rdgw.contoso.example",
                "port": 443,
                "service": "RD Gateway",
                "product": "Administrator access",
                "mfa": true,
                "behindWaf": false,
                "environment": "Corporate IT and end-user devices",
                "severity": "low",
                "points": 4,
                "action": null
              },
              {
                "host": "vpn.contoso.example",
                "port": 443,
                "service": "SSL VPN",
                "product": "Staff remote access",
                "mfa": true,
                "behindWaf": false,
                "environment": "Corporate IT and end-user devices",
                "severity": "low",
                "points": 4,
                "action": null
              }
            ],
            "exposedCount": 7,
            "criticalCount": 1,
            "wafCoveragePct": 75
          },
          "segmentation": {
            "score": 32,
            "coveragePct": 47,
            "workloads": 646,
            "segmented": 302,
            "flatCount": 1
          },
          "isolation": {
            "score": 43,
            "required": 3,
            "airGapped": 1,
            "logical": 1,
            "connected": 1
          },
          "environments": [
            {
              "name": "Client data and portfolio accounting",
              "criticality": "high",
              "workloads": 140,
              "segmented": 96,
              "coveragePct": 69,
              "flat": false,
              "isolation": "connected",
              "isolationRequired": false
            },
            {
              "name": "Trading and order management",
              "criticality": "high",
              "workloads": 48,
              "segmented": 44,
              "coveragePct": 92,
              "flat": false,
              "isolation": "connected",
              "isolationRequired": false
            },
            {
              "name": "Corporate IT and end-user devices",
              "criticality": "medium",
              "workloads": 380,
              "segmented": 120,
              "coveragePct": 32,
              "flat": false,
              "isolation": "connected",
              "isolationRequired": false
            },
            {
              "name": "Legacy reporting",
              "criticality": "medium",
              "workloads": 6,
              "segmented": 0,
              "coveragePct": 0,
              "flat": true,
              "isolation": "connected",
              "isolationRequired": false
            },
            {
              "name": "Backup vault",
              "criticality": "high",
              "workloads": 8,
              "segmented": 8,
              "coveragePct": 100,
              "flat": false,
              "isolation": "logically-isolated",
              "isolationRequired": true
            },
            {
              "name": "Disaster recovery site",
              "criticality": "high",
              "workloads": 60,
              "segmented": 30,
              "coveragePct": 50,
              "flat": false,
              "isolation": "connected",
              "isolationRequired": true
            },
            {
              "name": "Key management",
              "criticality": "high",
              "workloads": 4,
              "segmented": 4,
              "coveragePct": 100,
              "flat": false,
              "isolation": "air-gapped",
              "isolationRequired": true
            }
          ],
          "legacy": {
            "score": 83,
            "assets": [
              {
                "product": "Windows Server",
                "version": "2012 R2",
                "label": "Windows Server 2012 R2",
                "count": 2,
                "environment": "Legacy reporting",
                "internetFacing": true,
                "endOfSupport": "2023-10-10",
                "esuThrough": "2026-10-13",
                "esuEstimated": false,
                "esuName": "Extended Security Updates",
                "esuNote": null,
                "esuEnrolled": true,
                "daysToEos": -1150,
                "status": "unsupported",
                "action": "Migrate or isolate the 2 Windows Server 2012 R2 systems. Extended updates ended on October 13, 2026"
              },
              {
                "product": "SQL Server",
                "version": "2014",
                "label": "SQL Server 2014",
                "count": 1,
                "environment": "Legacy reporting",
                "internetFacing": false,
                "endOfSupport": "2024-07-09",
                "esuThrough": "2027-07-12",
                "esuEstimated": false,
                "esuName": "Extended Security Updates",
                "esuNote": null,
                "esuEnrolled": false,
                "daysToEos": -877,
                "status": "unsupported",
                "action": "Enroll the 1 SQL Server 2014 system in Extended Security Updates or migrate it. It gets no security updates today"
              },
              {
                "product": "VMware vSphere",
                "version": "7.0",
                "label": "VMware vSphere 7.0",
                "count": 12,
                "environment": "Primary data center",
                "internetFacing": false,
                "endOfSupport": "2025-10-02",
                "esuThrough": null,
                "esuEstimated": false,
                "esuName": null,
                "esuNote": null,
                "esuEnrolled": false,
                "daysToEos": -427,
                "status": "unsupported",
                "action": "Migrate or isolate the 12 VMware vSphere 7.0 systems. No security updates are available"
              },
              {
                "product": "Windows Server",
                "version": "2016",
                "label": "Windows Server 2016",
                "count": 31,
                "environment": "Client data and portfolio accounting",
                "internetFacing": false,
                "endOfSupport": "2027-01-12",
                "esuThrough": "2030-01-12",
                "esuEstimated": true,
                "esuName": "Extended Security Updates",
                "esuNote": "Offered through Azure Arc",
                "esuEnrolled": false,
                "daysToEos": 40,
                "status": "ending-soon",
                "action": "Decide by January 12, 2027 whether to migrate the 31 Windows Server 2016 systems or buy Extended Security Updates for up to 3 years"
              },
              {
                "product": "Windows",
                "version": "10",
                "label": "Windows 10",
                "count": 85,
                "environment": "Corporate IT and end-user devices",
                "internetFacing": false,
                "endOfSupport": "2025-10-14",
                "esuThrough": "2028-10-10",
                "esuEstimated": false,
                "esuName": "Extended Security Updates for organizations",
                "esuNote": null,
                "esuEnrolled": true,
                "daysToEos": -415,
                "status": "esu",
                "action": "Plan the migration of Windows 10 before extended updates end on October 10, 2028"
              },
              {
                "product": "SQL Server",
                "version": "2016",
                "label": "SQL Server 2016",
                "count": 4,
                "environment": "Client data and portfolio accounting",
                "internetFacing": false,
                "endOfSupport": "2026-07-14",
                "esuThrough": "2029-07-14",
                "esuEstimated": true,
                "esuName": "Extended Security Updates",
                "esuNote": null,
                "esuEnrolled": true,
                "daysToEos": -142,
                "status": "esu",
                "action": "Plan the migration of SQL Server 2016 before extended updates end, about July 2029"
              },
              {
                "product": "VMware vSphere",
                "version": "8.0",
                "label": "VMware vSphere 8.0",
                "count": 4,
                "environment": "Disaster recovery site",
                "internetFacing": false,
                "endOfSupport": "2027-10-11",
                "esuThrough": null,
                "esuEstimated": false,
                "esuName": null,
                "esuNote": null,
                "esuEnrolled": false,
                "daysToEos": 312,
                "status": "supported",
                "action": null
              },
              {
                "product": "Windows Server",
                "version": "2022",
                "label": "Windows Server 2022",
                "count": 46,
                "environment": "Trading and order management",
                "internetFacing": false,
                "endOfSupport": "2031-10-14",
                "esuThrough": null,
                "esuEstimated": false,
                "esuName": null,
                "esuNote": null,
                "esuEnrolled": false,
                "daysToEos": 1776,
                "status": "supported",
                "action": null
              }
            ],
            "systems": 185,
            "unsupported": 15,
            "endingSoon": 31,
            "esu": 89,
            "supported": 50
          },
          "findings": [
            {
              "area": "perimeter",
              "severity": "critical",
              "action": "Remove SQL Server on 203.0.113.18:1433 from the internet. Put it behind the VPN or a bastion with MFA"
            },
            {
              "area": "isolation",
              "severity": "critical",
              "action": "Isolate Disaster recovery site. It must survive ransomware but is reachable from the production network"
            },
            {
              "area": "legacy",
              "severity": "critical",
              "action": "Migrate or isolate the 2 Windows Server 2012 R2 systems. Extended updates ended on October 13, 2026"
            },
            {
              "area": "perimeter",
              "severity": "high",
              "action": "Require MFA on the SSH at sftp.contoso.example"
            },
            {
              "area": "segmentation",
              "severity": "high",
              "action": "Raise micro-segmentation in Client data and portfolio accounting from 69% of workloads"
            },
            {
              "area": "segmentation",
              "severity": "high",
              "action": "Segment Legacy reporting. It is a flat network, so one compromised workload can reach all 6"
            },
            {
              "area": "segmentation",
              "severity": "high",
              "action": "Raise micro-segmentation in Disaster recovery site from 50% of workloads"
            },
            {
              "area": "legacy",
              "severity": "high",
              "action": "Enroll the 1 SQL Server 2014 system in Extended Security Updates or migrate it. It gets no security updates today"
            },
            {
              "area": "legacy",
              "severity": "high",
              "action": "Migrate or isolate the 12 VMware vSphere 7.0 systems. No security updates are available"
            },
            {
              "area": "legacy",
              "severity": "high",
              "action": "Decide by January 12, 2027 whether to migrate the 31 Windows Server 2016 systems or buy Extended Security Updates for up to 3 years"
            },
            {
              "area": "perimeter",
              "severity": "medium",
              "action": "Put reports-legacy.contoso.example behind the WAF or the CDN"
            },
            {
              "area": "perimeter",
              "severity": "medium",
              "action": "Extend WAF coverage from 75% of internet-facing web applications to all of them"
            },
            {
              "area": "segmentation",
              "severity": "medium",
              "action": "Raise micro-segmentation in Corporate IT and end-user devices from 32% of workloads"
            },
            {
              "area": "isolation",
              "severity": "medium",
              "action": "Test a restore from Backup vault, and consider an offline copy for the systems you cannot rebuild"
            },
            {
              "area": "legacy",
              "severity": "medium",
              "action": "Plan the migration of Windows 10 before extended updates end on October 10, 2028"
            },
            {
              "area": "legacy",
              "severity": "medium",
              "action": "Plan the migration of SQL Server 2016 before extended updates end, about July 2029"
            }
          ]
        },
        "resilience": {
          "asOf": "2026-12-03T00:00:00.000Z",
          "score": 49,
          "target": 70,
          "band": "below",
          "gap": 21,
          "confidence": "medium",
          "confidenceReasons": [
            "Velocity is estimated.",
            "Recoverability has no restore test behind it."
          ],
          "weakest": "recoverability",
          "verdict": "Contoso's resilience is capped by recoverability: disaster recovery site is on the production network.",
          "outlook": "Three moves would lift the score from 49 to 66: record a restore test, turn on hybrid ML-KEM, and take SQL Server off the internet.",
          "pillars": {
            "velocity": {
              "score": 71,
              "measured": false,
              "basis": "Dependency age",
              "headline": "6 of 21 dependencies are behind, end-of-life, or have no fix.",
              "detail": "Estimated from dependency age. Connect a scanner to measure days to fix.",
              "criticalOpen": 1,
              "key": "velocity",
              "label": "Velocity",
              "weakest": false
            },
            "exposure": {
              "score": 47,
              "measured": true,
              "basis": "Perimeter and segmentation",
              "headline": "SQL Server faces the internet. 30% of crown-jewel workloads sit outside enforced segments.",
              "detail": "47% of 646 workloads are segmented.",
              "blastRadiusPct": 30,
              "key": "exposure",
              "label": "Exposure",
              "weakest": false
            },
            "recoverability": {
              "score": 41,
              "measured": true,
              "basis": "Isolation only, no restore tests",
              "headline": "Disaster recovery site is on the production network.",
              "detail": "No restore test on record.",
              "untested": true,
              "connected": [
                "Disaster recovery site"
              ],
              "restoreTests": 0,
              "key": "recoverability",
              "label": "Recoverability",
              "weakest": true
            },
            "durability": {
              "score": 42,
              "measured": true,
              "basis": "Dated runway",
              "headline": "15 systems already run without security updates, and 31 more lose them in 40 days.",
              "detail": "Next cliff: Windows Server 2016, 40 days.",
              "unsafeSystems": 15,
              "nextCliff": {
                "label": "Windows Server 2016",
                "days": 40,
                "endsAt": "2027-01-12",
                "systems": 31
              },
              "key": "durability",
              "label": "Durability",
              "weakest": false
            }
          },
          "plan": {
            "moves": [
              {
                "effort": "low",
                "id": "restore-test",
                "pillar": "recoverability",
                "text": "Run and record a restore test of backup vault and key management",
                "short": "record a restore test",
                "buys": "Turns an assumed recovery time into a measured one (gain assumes it passes within tolerance)",
                "owner": "IT operations",
                "gain": 9,
                "priority": 9
              },
              {
                "effort": "low",
                "id": "hybrid-kem",
                "pillar": "durability",
                "text": "Enable hybrid ML-KEM on the 7 exposed TLS 1.3 endpoints",
                "short": "turn on hybrid ML-KEM",
                "buys": "Protects recorded traffic whose data outlives 2030",
                "owner": "Infrastructure owner",
                "gain": 4,
                "priority": 4
              },
              {
                "effort": "low",
                "id": "perimeter:203.0.113.18:1433",
                "pillar": "exposure",
                "text": "Remove SQL Server (port 1433) from the internet",
                "short": "take SQL Server off the internet",
                "buys": "Closes a critical entry point",
                "owner": "Network security",
                "gain": 3,
                "priority": 3
              },
              {
                "effort": "medium",
                "id": "isolate:Disaster recovery site",
                "pillar": "recoverability",
                "text": "Isolate Disaster recovery site from production",
                "short": "isolate disaster recovery site",
                "buys": "Recovery no longer depends on production surviving",
                "owner": "IT operations",
                "gain": 4,
                "priority": 2
              },
              {
                "effort": "low",
                "id": "upgrade:pkg:npm/node-forge@1.2.1",
                "pillar": "velocity",
                "text": "Upgrade node-forge to 1.3.0",
                "short": "upgrade node-forge",
                "buys": "Clears a critical library vulnerability",
                "owner": "Engineering lead",
                "gain": 2,
                "priority": 2
              },
              {
                "effort": "low",
                "id": "perimeter:sftp.contoso.example:22",
                "pillar": "exposure",
                "text": "Require MFA on the SSH at sftp.contoso.example",
                "short": "require MFA on the SSH at sftp.contoso.example",
                "buys": "Puts a second check in front of remote access",
                "owner": "Network security",
                "gain": 1,
                "priority": 1
              },
              {
                "effort": "high",
                "id": "segment:Client data and portfolio accounting",
                "pillar": "exposure",
                "text": "Raise micro-segmentation in Client data and portfolio accounting to full coverage",
                "short": "segment client data and portfolio accounting",
                "buys": "Shrinks the blast radius around crown-jewel workloads",
                "owner": "Network security",
                "gain": 2,
                "priority": 0.7
              },
              {
                "effort": "medium",
                "id": "platform:Windows Server 2016",
                "pillar": "durability",
                "text": "Extend or migrate 31 systems of Windows Server 2016 before January 12, 2027",
                "short": "decide the Windows Server 2016 path before January 12, 2027",
                "buys": "Up to 36 months of runway (extend) or a closed row (migrate)",
                "owner": "Infrastructure owner",
                "gain": 1,
                "priority": 0.5
              },
              {
                "effort": "medium",
                "id": "successor:pkg:npm/node-uuid@1.4.8",
                "pillar": "durability",
                "text": "Choose a successor for node-uuid",
                "short": "replace node-uuid",
                "buys": "Retires an end-of-life package",
                "owner": "Infrastructure owner",
                "gain": 1,
                "priority": 0.5
              }
            ],
            "projected": 66
          },
          "targets": [
            {
              "id": "score",
              "label": "Resilience at or above 70",
              "status": "not-met",
              "detail": "49 now."
            },
            {
              "id": "fix-days",
              "label": "Critical issues fixed within 14 days",
              "status": "not-measured",
              "detail": "Needs open and close dates from a scanner."
            },
            {
              "id": "isolation",
              "label": "Every recovery environment isolated",
              "status": "not-met",
              "detail": "Disaster recovery site still connected."
            },
            {
              "id": "restore-test",
              "label": "A restore test every 90 days",
              "status": "not-met",
              "detail": "No restore test on record."
            },
            {
              "id": "end-of-support",
              "label": "No system past end of support without extended updates or containment",
              "status": "not-met",
              "detail": "15 systems out of support with no extended updates."
            }
          ],
          "runway": [
            {
              "id": "platform:Windows Server 2012 R2",
              "category": "platform",
              "label": "Windows Server 2012 R2",
              "systems": 2,
              "environment": "Legacy reporting",
              "status": "unsafe-now",
              "detail": "Extended updates ended October 13, 2026",
              "endsAt": "2023-10-10",
              "months": 0,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2023-10-10"
                },
                {
                  "kind": "extended",
                  "from": "2023-10-10",
                  "to": "2026-10-13",
                  "enrolled": true
                },
                {
                  "kind": "unsafe",
                  "from": "2026-10-13",
                  "to": "2026-12-03T00:00:00.000Z"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Retire the problem. Plan 3 to 6 months for 2 systems.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Enrolled until October 13, 2026.",
                  "available": true
                },
                {
                  "kind": "contain",
                  "text": "Isolate or segment Legacy reporting so its exposure stops mattering. Weeks, not months.",
                  "available": true
                },
                {
                  "kind": "retire",
                  "text": "Switch it off if no owner claims it.",
                  "available": true
                }
              ]
            },
            {
              "id": "platform:SQL Server 2014",
              "category": "platform",
              "label": "SQL Server 2014",
              "systems": 1,
              "environment": "Legacy reporting",
              "status": "unsafe-now",
              "detail": "Out of support since July 9, 2024",
              "endsAt": "2024-07-09",
              "months": 0,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2024-07-09"
                },
                {
                  "kind": "extended",
                  "from": "2024-07-09",
                  "to": "2027-07-12",
                  "enrolled": false
                },
                {
                  "kind": "unsafe",
                  "from": "2024-07-09",
                  "to": "2026-12-03T00:00:00.000Z"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Retire the problem. Plan 3 to 6 months for 1 system.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Buy Extended Security Updates through July 12, 2027. Runway decays and costs more each year.",
                  "available": true
                },
                {
                  "kind": "contain",
                  "text": "Isolate or segment Legacy reporting so its exposure stops mattering. Weeks, not months.",
                  "available": true
                },
                {
                  "kind": "retire",
                  "text": "Switch it off if no owner claims it.",
                  "available": true
                }
              ]
            },
            {
              "id": "platform:VMware vSphere 7.0",
              "category": "platform",
              "label": "VMware vSphere 7.0",
              "systems": 12,
              "environment": "Primary data center",
              "status": "unsafe-now",
              "detail": "Out of support since October 2, 2025",
              "endsAt": "2025-10-02",
              "months": 0,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2025-10-02"
                },
                {
                  "kind": "unsafe",
                  "from": "2025-10-02",
                  "to": "2026-12-03T00:00:00.000Z"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Retire the problem. Plan 6 to 9 months for 12 systems.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Not offered by the vendor.",
                  "available": false
                },
                {
                  "kind": "contain",
                  "text": "Isolate or segment Primary data center so its exposure stops mattering. Weeks, not months.",
                  "available": true
                },
                {
                  "kind": "retire",
                  "text": "Switch it off if no owner claims it.",
                  "available": true
                }
              ]
            },
            {
              "id": "package:pkg:npm/node-uuid@1.4.8",
              "category": "supplier",
              "label": "node-uuid 1.4.8",
              "systems": 1,
              "environment": null,
              "status": "unsafe-now",
              "detail": "End-of-life package, no successor chosen",
              "endsAt": null,
              "months": 0,
              "bars": [
                {
                  "kind": "unsafe",
                  "from": null,
                  "to": "2026-12-03T00:00:00.000Z"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Replace it with a supported successor. The owning team decides which.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Pin the version and keep a mirrored copy while the successor is chosen.",
                  "available": true
                },
                {
                  "kind": "contain",
                  "text": "Limit it to internal use and wrap it behind a thin interface.",
                  "available": true
                },
                {
                  "kind": "retire",
                  "text": "Remove it if nothing calls it.",
                  "available": true
                }
              ]
            },
            {
              "id": "certificate:backup.corp.contoso.example",
              "category": "certificate",
              "label": "backup.corp.contoso.example certificate",
              "systems": 1,
              "environment": null,
              "status": "ending",
              "detail": "Expires December 15, 2026",
              "endsAt": "2026-12-15T00:00:00Z",
              "months": 0.4,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2026-12-15T00:00:00Z"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Renew now and automate renewal.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Issue a short-term certificate to cover the gap.",
                  "available": true
                },
                {
                  "kind": "contain",
                  "text": "Not applicable.",
                  "available": false
                },
                {
                  "kind": "retire",
                  "text": "Retire the host name if it is unused.",
                  "available": true
                }
              ]
            },
            {
              "id": "certificate:custody-feed.contoso.example",
              "category": "certificate",
              "label": "custody-feed.contoso.example certificate",
              "systems": 1,
              "environment": null,
              "status": "ending",
              "detail": "Expires December 22, 2026",
              "endsAt": "2026-12-22T00:00:00Z",
              "months": 0.6,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2026-12-22T00:00:00Z"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Renew now and automate renewal.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Issue a short-term certificate to cover the gap.",
                  "available": true
                },
                {
                  "kind": "contain",
                  "text": "Not applicable.",
                  "available": false
                },
                {
                  "kind": "retire",
                  "text": "Retire the host name if it is unused.",
                  "available": true
                }
              ]
            },
            {
              "id": "platform:Windows Server 2016",
              "category": "platform",
              "label": "Windows Server 2016",
              "systems": 31,
              "environment": "Client data and portfolio accounting",
              "status": "ending",
              "detail": "Support ends January 12, 2027",
              "endsAt": "2027-01-12",
              "months": 1.3,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2027-01-12"
                },
                {
                  "kind": "extended",
                  "from": "2027-01-12",
                  "to": "2030-01-12",
                  "enrolled": false
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Retire the problem. Plan 6 to 9 months for 31 systems.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Buy Extended Security Updates for up to 3 years. Runway decays and costs more each year.",
                  "available": true
                },
                {
                  "kind": "contain",
                  "text": "Isolate or segment Client data and portfolio accounting so its exposure stops mattering. Weeks, not months.",
                  "available": true
                },
                {
                  "kind": "retire",
                  "text": "Switch it off if no owner claims it.",
                  "available": true
                }
              ]
            },
            {
              "id": "certificate:reports-legacy.contoso.example",
              "category": "certificate",
              "label": "reports-legacy.contoso.example certificate",
              "systems": 1,
              "environment": null,
              "status": "ending",
              "detail": "Expires January 15, 2027",
              "endsAt": "2027-01-15T00:00:00Z",
              "months": 1.4,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2027-01-15T00:00:00Z"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Renew now and automate renewal.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Issue a short-term certificate to cover the gap.",
                  "available": true
                },
                {
                  "kind": "contain",
                  "text": "Not applicable.",
                  "available": false
                },
                {
                  "kind": "retire",
                  "text": "Retire the host name if it is unused.",
                  "available": true
                }
              ]
            },
            {
              "id": "certificate:vcenter.corp.contoso.example",
              "category": "certificate",
              "label": "vcenter.corp.contoso.example certificate",
              "systems": 1,
              "environment": null,
              "status": "ending",
              "detail": "Expires January 20, 2027",
              "endsAt": "2027-01-20T00:00:00Z",
              "months": 1.6,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2027-01-20T00:00:00Z"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Renew now and automate renewal.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Issue a short-term certificate to cover the gap.",
                  "available": true
                },
                {
                  "kind": "contain",
                  "text": "Not applicable.",
                  "available": false
                },
                {
                  "kind": "retire",
                  "text": "Retire the host name if it is unused.",
                  "available": true
                }
              ]
            },
            {
              "id": "certificate:fix.contoso.example",
              "category": "certificate",
              "label": "fix.contoso.example certificate",
              "systems": 1,
              "environment": null,
              "status": "ending",
              "detail": "Expires January 31, 2027",
              "endsAt": "2027-01-31T00:00:00Z",
              "months": 1.9,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2027-01-31T00:00:00Z"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Renew now and automate renewal.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Issue a short-term certificate to cover the gap.",
                  "available": true
                },
                {
                  "kind": "contain",
                  "text": "Not applicable.",
                  "available": false
                },
                {
                  "kind": "retire",
                  "text": "Retire the host name if it is unused.",
                  "available": true
                }
              ]
            },
            {
              "id": "certificate:docs.contoso.example",
              "category": "certificate",
              "label": "docs.contoso.example certificate",
              "systems": 1,
              "environment": null,
              "status": "ending",
              "detail": "Expires February 11, 2027",
              "endsAt": "2027-02-11T00:00:00Z",
              "months": 2.3,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2027-02-11T00:00:00Z"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Renew now and automate renewal.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Issue a short-term certificate to cover the gap.",
                  "available": true
                },
                {
                  "kind": "contain",
                  "text": "Not applicable.",
                  "available": false
                },
                {
                  "kind": "retire",
                  "text": "Retire the host name if it is unused.",
                  "available": true
                }
              ]
            },
            {
              "id": "certificate:sql-reports.corp.contoso.example",
              "category": "certificate",
              "label": "sql-reports.corp.contoso.example certificate",
              "systems": 1,
              "environment": null,
              "status": "ending",
              "detail": "Expires February 28, 2027",
              "endsAt": "2027-02-28T00:00:00Z",
              "months": 2.9,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2027-02-28T00:00:00Z"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Renew now and automate renewal.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Issue a short-term certificate to cover the gap.",
                  "available": true
                },
                {
                  "kind": "contain",
                  "text": "Not applicable.",
                  "available": false
                },
                {
                  "kind": "retire",
                  "text": "Retire the host name if it is unused.",
                  "available": true
                }
              ]
            },
            {
              "id": "crypto:classical",
              "category": "crypto",
              "label": "Classical key exchange",
              "systems": 21,
              "environment": null,
              "status": "ending",
              "detail": "21 of 24 endpoints. NIST deprecates after 2030",
              "endsAt": "2031-01-01",
              "months": null,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2031-01-01"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Enable hybrid ML-KEM (X25519MLKEM768), starting where TLS 1.3 already runs.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Not available. Classical key exchange has no extended support.",
                  "available": false
                },
                {
                  "kind": "contain",
                  "text": "Shorten the time data must stay confidential, or end TLS at an edge that supports hybrid key exchange.",
                  "available": true
                },
                {
                  "kind": "retire",
                  "text": "Retire endpoints nobody uses.",
                  "available": true
                }
              ]
            },
            {
              "id": "platform:Windows 10",
              "category": "platform",
              "label": "Windows 10",
              "systems": 85,
              "environment": "Corporate IT and end-user devices",
              "status": "extended",
              "detail": "Extended updates until October 10, 2028",
              "endsAt": "2028-10-10",
              "months": 22.2,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2025-10-14"
                },
                {
                  "kind": "extended",
                  "from": "2025-10-14",
                  "to": "2028-10-10",
                  "enrolled": true
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Retire the problem. Plan 9 to 12 months for 85 systems.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Enrolled until October 10, 2028.",
                  "available": true
                },
                {
                  "kind": "contain",
                  "text": "Isolate or segment Corporate IT and end-user devices so its exposure stops mattering. Weeks, not months.",
                  "available": true
                },
                {
                  "kind": "retire",
                  "text": "Switch it off if no owner claims it.",
                  "available": true
                }
              ]
            },
            {
              "id": "platform:SQL Server 2016",
              "category": "platform",
              "label": "SQL Server 2016",
              "systems": 4,
              "environment": "Client data and portfolio accounting",
              "status": "extended",
              "detail": "Extended updates until about July 14, 2029",
              "endsAt": "2029-07-14",
              "months": 31.3,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2026-07-14"
                },
                {
                  "kind": "extended",
                  "from": "2026-07-14",
                  "to": "2029-07-14",
                  "enrolled": true
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Retire the problem. Plan 3 to 6 months for 4 systems.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Enrolled until about July 14, 2029.",
                  "available": true
                },
                {
                  "kind": "contain",
                  "text": "Isolate or segment Client data and portfolio accounting so its exposure stops mattering. Weeks, not months.",
                  "available": true
                },
                {
                  "kind": "retire",
                  "text": "Switch it off if no owner claims it.",
                  "available": true
                }
              ]
            },
            {
              "id": "platform:VMware vSphere 8.0",
              "category": "platform",
              "label": "VMware vSphere 8.0",
              "systems": 4,
              "environment": "Disaster recovery site",
              "status": "safe",
              "detail": "Supported until October 11, 2027",
              "endsAt": "2027-10-11",
              "months": 10.2,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2027-10-11"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Retire the problem. Plan 3 to 6 months for 4 systems.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Not offered by the vendor.",
                  "available": false
                },
                {
                  "kind": "contain",
                  "text": "Isolate or segment Disaster recovery site so its exposure stops mattering. Weeks, not months.",
                  "available": true
                },
                {
                  "kind": "retire",
                  "text": "Switch it off if no owner claims it.",
                  "available": true
                }
              ]
            },
            {
              "id": "platform:Windows Server 2022",
              "category": "platform",
              "label": "Windows Server 2022",
              "systems": 46,
              "environment": "Trading and order management",
              "status": "safe",
              "detail": "Supported until October 14, 2031",
              "endsAt": "2031-10-14",
              "months": 58.3,
              "bars": [
                {
                  "kind": "supported",
                  "from": null,
                  "to": "2031-10-14"
                }
              ],
              "options": [
                {
                  "kind": "migrate",
                  "text": "Retire the problem. Plan 6 to 9 months for 46 systems.",
                  "available": true
                },
                {
                  "kind": "extend",
                  "text": "Not offered by the vendor.",
                  "available": false
                },
                {
                  "kind": "contain",
                  "text": "Isolate or segment Trading and order management so its exposure stops mattering. Weeks, not months.",
                  "available": true
                },
                {
                  "kind": "retire",
                  "text": "Switch it off if no owner claims it.",
                  "available": true
                }
              ]
            }
          ],
          "services": {
            "list": [
              {
                "name": "Client portal and advisor access",
                "toleranceHours": 4,
                "tolerance": "4 hours",
                "hosts": [
                  "clients.contoso.example",
                  "advisors.contoso.example",
                  "onboarding.contoso.example",
                  "docs.contoso.example",
                  "app-api.contoso.example"
                ],
                "environments": [
                  "Client data and portfolio accounting"
                ],
                "platforms": [
                  "Windows Server 2016"
                ],
                "velocity": null,
                "exposure": 83,
                "recoverability": 41,
                "durability": 25,
                "recoverabilityTested": false,
                "shortestRunway": {
                  "label": "Mobile app API",
                  "status": "unsafe-now",
                  "text": "Mobile app API: recorded traffic exposed to future decryption"
                }
              },
              {
                "name": "Trading and order routing",
                "toleranceHours": 2,
                "tolerance": "2 hours",
                "hosts": [
                  "trade.contoso.example",
                  "fix.contoso.example"
                ],
                "environments": [
                  "Trading and order management"
                ],
                "platforms": [],
                "velocity": null,
                "exposure": 96,
                "recoverability": 41,
                "durability": 25,
                "recoverabilityTested": false,
                "shortestRunway": {
                  "label": "FIX sessions with executing brokers",
                  "status": "unsafe-now",
                  "text": "FIX sessions with executing brokers: recorded traffic exposed to future decryption"
                }
              },
              {
                "name": "Money movement and custody feed",
                "toleranceHours": 8,
                "tolerance": "8 hours",
                "hosts": [
                  "pay.contoso.example",
                  "custody-feed.contoso.example"
                ],
                "environments": [
                  "Client data and portfolio accounting"
                ],
                "platforms": [],
                "velocity": null,
                "exposure": 84,
                "recoverability": 41,
                "durability": 18,
                "recoverabilityTested": false,
                "shortestRunway": {
                  "label": "Client money movement",
                  "status": "unsafe-now",
                  "text": "Client money movement: recorded traffic exposed to future decryption"
                }
              },
              {
                "name": "Portfolio accounting and reporting",
                "toleranceHours": 24,
                "tolerance": "1 day",
                "hosts": [
                  "pms.corp.contoso.example",
                  "warehouse.corp.contoso.example",
                  "sql-reports.corp.contoso.example",
                  "reports-legacy.contoso.example"
                ],
                "environments": [
                  "Client data and portfolio accounting",
                  "Legacy reporting"
                ],
                "platforms": [
                  "Windows Server 2012 R2",
                  "SQL Server 2014",
                  "SQL Server 2016"
                ],
                "velocity": null,
                "exposure": 77,
                "recoverability": 41,
                "durability": 25,
                "recoverabilityTested": false,
                "shortestRunway": {
                  "label": "Windows Server 2012 R2",
                  "status": "unsafe-now",
                  "text": "Windows Server 2012 R2: no security updates"
                }
              },
              {
                "name": "Staff access and email",
                "toleranceHours": 24,
                "tolerance": "1 day",
                "hosts": [
                  "vpn.contoso.example",
                  "sso.contoso.example",
                  "mail.contoso.example",
                  "hr.corp.contoso.example"
                ],
                "environments": [
                  "Corporate IT and end-user devices"
                ],
                "platforms": [
                  "Windows 10"
                ],
                "velocity": null,
                "exposure": 63,
                "recoverability": 41,
                "durability": 38,
                "recoverabilityTested": false,
                "shortestRunway": {
                  "label": "HR and payroll",
                  "status": "unsafe-now",
                  "text": "HR and payroll: recorded traffic exposed to future decryption"
                }
              },
              {
                "name": "Virtual infrastructure",
                "toleranceHours": 12,
                "tolerance": "12 hours",
                "hosts": [
                  "vcenter.corp.contoso.example",
                  "backup.corp.contoso.example"
                ],
                "environments": [
                  "Disaster recovery site"
                ],
                "platforms": [
                  "VMware vSphere 7.0",
                  "VMware vSphere 8.0"
                ],
                "velocity": null,
                "exposure": 75,
                "recoverability": 41,
                "durability": 11,
                "recoverabilityTested": false,
                "shortestRunway": {
                  "label": "VMware vSphere 7.0",
                  "status": "unsafe-now",
                  "text": "VMware vSphere 7.0: no security updates"
                }
              }
            ],
            "unmapped": [
              "Windows Server 2022",
              "Client relationship management",
              "Event streaming",
              "Key management and HSM",
              "Internal platform ingress",
              "Public website"
            ],
            "suggested": []
          },
          "drill": {
            "assumed": false,
            "connections": [
              {
                "from": "Corporate IT and end-user devices",
                "to": "Client data and portfolio accounting",
                "state": "filtered"
              },
              {
                "from": "Corporate IT and end-user devices",
                "to": "Trading and order management",
                "state": "filtered"
              },
              {
                "from": "Corporate IT and end-user devices",
                "to": "Disaster recovery site",
                "state": "open"
              },
              {
                "from": "Corporate IT and end-user devices",
                "to": "Backup vault",
                "state": "filtered"
              },
              {
                "from": "Legacy reporting",
                "to": "Client data and portfolio accounting",
                "state": "open"
              },
              {
                "from": "Legacy reporting",
                "to": "Corporate IT and end-user devices",
                "state": "open"
              },
              {
                "from": "Client data and portfolio accounting",
                "to": "Trading and order management",
                "state": "filtered"
              },
              {
                "from": "Client data and portfolio accounting",
                "to": "Disaster recovery site",
                "state": "open"
              },
              {
                "from": "Client data and portfolio accounting",
                "to": "Backup vault",
                "state": "filtered"
              },
              {
                "from": "Disaster recovery site",
                "to": "Backup vault",
                "state": "filtered"
              }
            ],
            "entries": [
              {
                "id": "203.0.113.18:1433",
                "host": "203.0.113.18",
                "port": 1433,
                "service": "SQL Server",
                "product": "Reporting vendor access",
                "severity": "critical",
                "environment": "Client data and portfolio accounting",
                "hops": [
                  {
                    "env": "Client data and portfolio accounting",
                    "via": "internet",
                    "criticality": "high",
                    "workloads": 140,
                    "reachable": 44,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 69
                  },
                  {
                    "env": "Disaster recovery site",
                    "via": "Client data and portfolio accounting",
                    "criticality": "high",
                    "workloads": 60,
                    "reachable": 30,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 50
                  }
                ],
                "crownReached": 74,
                "crownTotal": 260,
                "crownPct": 28,
                "cut": {
                  "from": "Client data and portfolio accounting",
                  "to": "Disaster recovery site",
                  "reduction": 30
                },
                "affected": [
                  {
                    "name": "Client portal and advisor access",
                    "tolerance": "4 hours"
                  },
                  {
                    "name": "Money movement and custody feed",
                    "tolerance": "8 hours"
                  },
                  {
                    "name": "Portfolio accounting and reporting",
                    "tolerance": "1 day"
                  },
                  {
                    "name": "Virtual infrastructure",
                    "tolerance": "12 hours"
                  }
                ],
                "recoveryHit": [
                  "Disaster recovery site"
                ],
                "recoveryHeld": [],
                "untested": true,
                "order": 0
              },
              {
                "id": "sftp.contoso.example:22",
                "host": "sftp.contoso.example",
                "port": 22,
                "service": "SSH",
                "product": "Custodian file drop",
                "severity": "high",
                "environment": "Client data and portfolio accounting",
                "hops": [
                  {
                    "env": "Client data and portfolio accounting",
                    "via": "internet",
                    "criticality": "high",
                    "workloads": 140,
                    "reachable": 44,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 69
                  },
                  {
                    "env": "Disaster recovery site",
                    "via": "Client data and portfolio accounting",
                    "criticality": "high",
                    "workloads": 60,
                    "reachable": 30,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 50
                  }
                ],
                "crownReached": 74,
                "crownTotal": 260,
                "crownPct": 28,
                "cut": {
                  "from": "Client data and portfolio accounting",
                  "to": "Disaster recovery site",
                  "reduction": 30
                },
                "affected": [
                  {
                    "name": "Client portal and advisor access",
                    "tolerance": "4 hours"
                  },
                  {
                    "name": "Money movement and custody feed",
                    "tolerance": "8 hours"
                  },
                  {
                    "name": "Portfolio accounting and reporting",
                    "tolerance": "1 day"
                  },
                  {
                    "name": "Virtual infrastructure",
                    "tolerance": "12 hours"
                  }
                ],
                "recoveryHit": [
                  "Disaster recovery site"
                ],
                "recoveryHeld": [],
                "untested": true,
                "order": 1
              },
              {
                "id": "reports-legacy.contoso.example:443",
                "host": "reports-legacy.contoso.example",
                "port": 443,
                "service": "HTTPS",
                "product": null,
                "severity": "medium",
                "environment": "Legacy reporting",
                "hops": [
                  {
                    "env": "Legacy reporting",
                    "via": "internet",
                    "criticality": "medium",
                    "workloads": 6,
                    "reachable": 6,
                    "status": "reached",
                    "flat": true,
                    "isolation": "connected",
                    "coveragePct": 0
                  },
                  {
                    "env": "Client data and portfolio accounting",
                    "via": "Legacy reporting",
                    "criticality": "high",
                    "workloads": 140,
                    "reachable": 44,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 69
                  },
                  {
                    "env": "Corporate IT and end-user devices",
                    "via": "Legacy reporting",
                    "criticality": "medium",
                    "workloads": 380,
                    "reachable": 260,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 32
                  },
                  {
                    "env": "Disaster recovery site",
                    "via": "Client data and portfolio accounting",
                    "criticality": "high",
                    "workloads": 60,
                    "reachable": 30,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 50
                  }
                ],
                "crownReached": 74,
                "crownTotal": 260,
                "crownPct": 28,
                "cut": {
                  "from": "Legacy reporting",
                  "to": "Client data and portfolio accounting",
                  "reduction": 44
                },
                "affected": [
                  {
                    "name": "Client portal and advisor access",
                    "tolerance": "4 hours"
                  },
                  {
                    "name": "Money movement and custody feed",
                    "tolerance": "8 hours"
                  },
                  {
                    "name": "Portfolio accounting and reporting",
                    "tolerance": "1 day"
                  },
                  {
                    "name": "Staff access and email",
                    "tolerance": "1 day"
                  },
                  {
                    "name": "Virtual infrastructure",
                    "tolerance": "12 hours"
                  }
                ],
                "recoveryHit": [
                  "Disaster recovery site"
                ],
                "recoveryHeld": [],
                "untested": true,
                "order": 2
              },
              {
                "id": "advisors.contoso.example:443",
                "host": "advisors.contoso.example",
                "port": 443,
                "service": "HTTPS",
                "product": null,
                "severity": "low",
                "environment": "Client data and portfolio accounting",
                "hops": [
                  {
                    "env": "Client data and portfolio accounting",
                    "via": "internet",
                    "criticality": "high",
                    "workloads": 140,
                    "reachable": 44,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 69
                  },
                  {
                    "env": "Disaster recovery site",
                    "via": "Client data and portfolio accounting",
                    "criticality": "high",
                    "workloads": 60,
                    "reachable": 30,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 50
                  }
                ],
                "crownReached": 74,
                "crownTotal": 260,
                "crownPct": 28,
                "cut": {
                  "from": "Client data and portfolio accounting",
                  "to": "Disaster recovery site",
                  "reduction": 30
                },
                "affected": [
                  {
                    "name": "Client portal and advisor access",
                    "tolerance": "4 hours"
                  },
                  {
                    "name": "Money movement and custody feed",
                    "tolerance": "8 hours"
                  },
                  {
                    "name": "Portfolio accounting and reporting",
                    "tolerance": "1 day"
                  },
                  {
                    "name": "Virtual infrastructure",
                    "tolerance": "12 hours"
                  }
                ],
                "recoveryHit": [
                  "Disaster recovery site"
                ],
                "recoveryHeld": [],
                "untested": true,
                "order": 3
              },
              {
                "id": "clients.contoso.example:443",
                "host": "clients.contoso.example",
                "port": 443,
                "service": "HTTPS",
                "product": null,
                "severity": "low",
                "environment": "Client data and portfolio accounting",
                "hops": [
                  {
                    "env": "Client data and portfolio accounting",
                    "via": "internet",
                    "criticality": "high",
                    "workloads": 140,
                    "reachable": 44,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 69
                  },
                  {
                    "env": "Disaster recovery site",
                    "via": "Client data and portfolio accounting",
                    "criticality": "high",
                    "workloads": 60,
                    "reachable": 30,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 50
                  }
                ],
                "crownReached": 74,
                "crownTotal": 260,
                "crownPct": 28,
                "cut": {
                  "from": "Client data and portfolio accounting",
                  "to": "Disaster recovery site",
                  "reduction": 30
                },
                "affected": [
                  {
                    "name": "Client portal and advisor access",
                    "tolerance": "4 hours"
                  },
                  {
                    "name": "Money movement and custody feed",
                    "tolerance": "8 hours"
                  },
                  {
                    "name": "Portfolio accounting and reporting",
                    "tolerance": "1 day"
                  },
                  {
                    "name": "Virtual infrastructure",
                    "tolerance": "12 hours"
                  }
                ],
                "recoveryHit": [
                  "Disaster recovery site"
                ],
                "recoveryHeld": [],
                "untested": true,
                "order": 4
              },
              {
                "id": "rdgw.contoso.example:443",
                "host": "rdgw.contoso.example",
                "port": 443,
                "service": "RD Gateway",
                "product": "Administrator access",
                "severity": "low",
                "environment": "Corporate IT and end-user devices",
                "hops": [
                  {
                    "env": "Corporate IT and end-user devices",
                    "via": "internet",
                    "criticality": "medium",
                    "workloads": 380,
                    "reachable": 260,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 32
                  },
                  {
                    "env": "Disaster recovery site",
                    "via": "Corporate IT and end-user devices",
                    "criticality": "high",
                    "workloads": 60,
                    "reachable": 30,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 50
                  }
                ],
                "crownReached": 30,
                "crownTotal": 260,
                "crownPct": 12,
                "cut": {
                  "from": "Corporate IT and end-user devices",
                  "to": "Disaster recovery site",
                  "reduction": 30
                },
                "affected": [
                  {
                    "name": "Staff access and email",
                    "tolerance": "1 day"
                  },
                  {
                    "name": "Virtual infrastructure",
                    "tolerance": "12 hours"
                  }
                ],
                "recoveryHit": [
                  "Disaster recovery site"
                ],
                "recoveryHeld": [],
                "untested": true,
                "order": 5
              },
              {
                "id": "vpn.contoso.example:443",
                "host": "vpn.contoso.example",
                "port": 443,
                "service": "SSL VPN",
                "product": "Staff remote access",
                "severity": "low",
                "environment": "Corporate IT and end-user devices",
                "hops": [
                  {
                    "env": "Corporate IT and end-user devices",
                    "via": "internet",
                    "criticality": "medium",
                    "workloads": 380,
                    "reachable": 260,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 32
                  },
                  {
                    "env": "Disaster recovery site",
                    "via": "Corporate IT and end-user devices",
                    "criticality": "high",
                    "workloads": 60,
                    "reachable": 30,
                    "status": "partial",
                    "flat": false,
                    "isolation": "connected",
                    "coveragePct": 50
                  }
                ],
                "crownReached": 30,
                "crownTotal": 260,
                "crownPct": 12,
                "cut": {
                  "from": "Corporate IT and end-user devices",
                  "to": "Disaster recovery site",
                  "reduction": 30
                },
                "affected": [
                  {
                    "name": "Staff access and email",
                    "tolerance": "1 day"
                  },
                  {
                    "name": "Virtual infrastructure",
                    "tolerance": "12 hours"
                  }
                ],
                "recoveryHit": [
                  "Disaster recovery site"
                ],
                "recoveryHeld": [],
                "untested": true,
                "order": 6
              }
            ],
            "defaultId": "203.0.113.18:1433",
            "crownTotal": 260
          },
          "assumptions": [
            "Velocity is estimated from dependency age until scanner dates arrive.",
            "Recovery times are assumed: no restore test is on record."
          ],
          "formula": "Resilience = 100 × Π (pillar ÷ 100)^weight, equal weights over the measured pillars."
        },
        "qri": {
          "asOf": "2026-12-03T00:00:00.000Z",
          "planningYear": 2030,
          "target": 75,
          "score": 25,
          "band": "exposed",
          "bandLabel": "Exposed",
          "gap": 50,
          "verdict": "Contoso is exposed for quantum: 25 of 100 against a target of 75. The weakest component is library readiness at 0. The best single move is to enable hybrid ML-KEM on 7 endpoints, worth +16.",
          "measuredWeight": 100,
          "confidence": "high",
          "components": [
            {
              "id": "keyEstablishment",
              "score": 13,
              "measured": true,
              "formula": "100 × endpoints on hybrid ML-KEM ÷ all endpoints",
              "detail": "3 of 24 endpoints use hybrid ML-KEM.",
              "numerator": 3,
              "denominator": 24,
              "weight": 30,
              "label": "Key establishment",
              "text": "Endpoints negotiating hybrid ML-KEM, out of all endpoints."
            },
            {
              "id": "harvest",
              "score": 25,
              "measured": true,
              "formula": "100 − 100 × endpoints exposed to harvest-now-decrypt-later ÷ all endpoints",
              "detail": "18 of 24 endpoints carry data that outlives 2030 over classical key exchange.",
              "numerator": 18,
              "denominator": 24,
              "weight": 25,
              "label": "Harvest-now exposure",
              "text": "Endpoints whose data outlives the planning year over classical key exchange, subtracted from all endpoints."
            },
            {
              "id": "libraries",
              "score": 0,
              "measured": true,
              "formula": "100 × implementing libraries with no quantum-vulnerable algorithm ÷ implementing libraries",
              "detail": "0 of 2 libraries that implement cryptography are ready. 6 more follow the runtime and are not scored.",
              "numerator": 0,
              "denominator": 2,
              "weight": 15,
              "label": "Library readiness",
              "text": "Libraries that implement public-key cryptography themselves, with none quantum-vulnerable."
            },
            {
              "id": "authentication",
              "score": 0,
              "measured": true,
              "formula": "100 × certificates on ML-DSA or SLH-DSA ÷ all certificates",
              "detail": "0 of 24 certificates use a post-quantum signature. Public CAs are expected to start issuing them after 2027.",
              "numerator": 0,
              "denominator": 24,
              "weight": 10,
              "label": "Authentication",
              "text": "Certificates and signatures already on ML-DSA or SLH-DSA."
            },
            {
              "id": "agility",
              "score": 46,
              "measured": true,
              "formula": "100 × endpoints on TLS 1.3 ÷ all endpoints",
              "detail": "11 of 24 endpoints run TLS 1.3. 13 cannot negotiate hybrid key exchange until they upgrade.",
              "numerator": 11,
              "denominator": 24,
              "weight": 10,
              "label": "Crypto-agility",
              "text": "Endpoints on TLS 1.3, which hybrid key exchange needs."
            },
            {
              "id": "discovery",
              "score": 100,
              "measured": true,
              "formula": "Mean of: endpoints with a recorded key exchange, with a stated data shelf life, with a named system, and an SBOM present",
              "detail": "24 of 24 record the key exchange group, 24 state a data shelf life, 24 name their system. SBOM present.",
              "recorded": 24,
              "shelf": 24,
              "named": 24,
              "endpoints": 24,
              "sbom": true,
              "weight": 10,
              "label": "Inventory completeness",
              "text": "How much of the inventory is recorded rather than assumed."
            }
          ],
          "weakest": "libraries",
          "endpoints": {
            "total": 24,
            "protected": 3,
            "exposed": 7,
            "blocked": 13,
            "classical": 1,
            "harvestNowDecryptLater": 18,
            "vulnerable": 24,
            "assumedShelfLife": 0
          },
          "waves": [
            {
              "wave": 1,
              "label": "Wave 1",
              "window": "Now to end of 2027",
              "count": 7
            },
            {
              "wave": 2,
              "label": "Wave 2",
              "window": "2028",
              "count": 11
            },
            {
              "wave": 3,
              "label": "Wave 3",
              "window": "2029 to 2030",
              "count": 3
            }
          ],
          "libraries": {
            "rows": [
              {
                "name": "jsonwebtoken",
                "version": "8.5.1",
                "purl": "pkg:npm/jsonwebtoken@8.5.1",
                "supplier": "Auth0 maintainers",
                "role": "implements",
                "use": "JWT signing with HS256, RS256, and ES256",
                "exposure": "internet",
                "algorithms": [
                  "HMAC-SHA-256",
                  "RSA",
                  "ECDSA"
                ],
                "quantumVulnerableAlgorithms": [
                  "RSA",
                  "ECDSA"
                ],
                "status": "vulnerable",
                "guidance": "Keep HS256 for internal tokens. Plan ML-DSA token signing for RS256 and ES256 when your JOSE library ships it."
              },
              {
                "name": "node-forge",
                "version": "1.2.1",
                "purl": "pkg:npm/node-forge@1.2.1",
                "supplier": "Digital Bazaar",
                "role": "implements",
                "use": "X.509 certificates, RSA keys and signatures",
                "exposure": "internet",
                "algorithms": [
                  "RSA",
                  "Ed25519",
                  "AES-256",
                  "SHA-256"
                ],
                "quantumVulnerableAlgorithms": [
                  "RSA",
                  "Ed25519"
                ],
                "status": "vulnerable",
                "guidance": "Move key generation and signing to the platform crypto module or a library with ML-DSA. Pin forge until then."
              },
              {
                "name": "axios",
                "version": "1.7.7",
                "purl": "pkg:npm/axios@1.7.7",
                "supplier": "Matt Zabriskie and contributors",
                "role": "delegates",
                "use": "HTTPS client",
                "exposure": "internal",
                "algorithms": [
                  "ECDH"
                ],
                "quantumVulnerableAlgorithms": [
                  "ECDH"
                ],
                "status": "runtime",
                "guidance": "Follows the runtime. Hybrid ML-KEM needs a runtime built on OpenSSL 3.5 or later."
              },
              {
                "name": "mssql",
                "version": "10.0.4",
                "purl": "pkg:npm/mssql@10.0.4",
                "supplier": "tediousjs maintainers",
                "role": "delegates",
                "use": "TLS to SQL Server",
                "exposure": "internal",
                "algorithms": [
                  "ECDH"
                ],
                "quantumVulnerableAlgorithms": [
                  "ECDH"
                ],
                "status": "runtime",
                "guidance": "Follows the runtime. Hybrid ML-KEM needs a runtime built on OpenSSL 3.5 or later."
              },
              {
                "name": "nodemailer",
                "version": "6.9.16",
                "purl": "pkg:npm/nodemailer@6.9.16",
                "supplier": null,
                "role": "delegates",
                "use": "SMTP over TLS, DKIM signing with RSA keys",
                "exposure": "internal",
                "algorithms": [
                  "ECDH"
                ],
                "quantumVulnerableAlgorithms": [
                  "ECDH"
                ],
                "status": "runtime",
                "guidance": "Follows the runtime. Hybrid ML-KEM needs a runtime built on OpenSSL 3.5 or later. Plan DKIM keys on a post-quantum signature when mail receivers support it."
              },
              {
                "name": "pg",
                "version": "8.13.1",
                "purl": "pkg:npm/pg@8.13.1",
                "supplier": "node-postgres contributors",
                "role": "delegates",
                "use": "TLS to PostgreSQL",
                "exposure": "internal",
                "algorithms": [
                  "ECDH"
                ],
                "quantumVulnerableAlgorithms": [
                  "ECDH"
                ],
                "status": "runtime",
                "guidance": "Follows the runtime. Hybrid ML-KEM needs a runtime built on OpenSSL 3.5 or later."
              },
              {
                "name": "tedious",
                "version": "16.7.1",
                "purl": "pkg:npm/tedious@16.7.1",
                "supplier": "tediousjs maintainers",
                "role": "delegates",
                "use": "TLS to SQL Server",
                "exposure": "internal",
                "algorithms": [
                  "ECDH"
                ],
                "quantumVulnerableAlgorithms": [
                  "ECDH"
                ],
                "status": "runtime",
                "guidance": "Follows the runtime. Hybrid ML-KEM needs a runtime built on OpenSSL 3.5 or later."
              },
              {
                "name": "ws",
                "version": "8.18.0",
                "purl": "pkg:npm/ws@8.18.0",
                "supplier": "ws maintainers",
                "role": "delegates",
                "use": "Secure WebSocket",
                "exposure": "internal",
                "algorithms": [
                  "ECDH"
                ],
                "quantumVulnerableAlgorithms": [
                  "ECDH"
                ],
                "status": "runtime",
                "guidance": "Follows the runtime. Hybrid ML-KEM needs a runtime built on OpenSSL 3.5 or later."
              }
            ],
            "implementing": 2,
            "vulnerable": 2,
            "runtime": 6,
            "pqc": 0
          },
          "inventory": {
            "components": 74,
            "libraries": 8,
            "algorithms": 18,
            "certificates": 24,
            "protocols": 24,
            "quantumVulnerableAlgorithms": 11,
            "derivedFromSbom": 15,
            "observedByScan": 48,
            "dependencies": 56
          },
          "cisa": [
            {
              "id": "automated",
              "source": "CISA ACDI strategy",
              "label": "Cryptographic characteristics collected by automated tools",
              "status": "met",
              "evidence": "48 assets observed by TLS scan and 8 libraries derived from the SBOM. Both feed one CycloneDX document."
            },
            {
              "id": "inventory",
              "source": "CISA ACDI strategy",
              "label": "Inventory of systems and assets with quantum-vulnerable cryptography",
              "status": "met",
              "evidence": "24 endpoints inventoried, 24 with quantum-vulnerable key exchange or signatures. 11 quantum-vulnerable algorithms and 2 libraries that implement them."
            },
            {
              "id": "export",
              "source": "CISA ACDI strategy",
              "label": "Inventory in a standard format, ready for annual reporting",
              "status": "met",
              "evidence": "The QBOM exports as CycloneDX 1.6 JSON. Re-export it each year, or each time the scan runs."
            },
            {
              "id": "priority",
              "source": "Tranche practice",
              "label": "Migration ordered by how long each dataset must stay confidential",
              "status": "met",
              "evidence": "Every endpoint states its shelf life. Waves use Mosca's inequality against 2030."
            }
          ],
          "guidance": {
            "moves": [
              {
                "effort": "low",
                "owner": "Platform engineering",
                "id": "wave1:hybrid",
                "step": "wave1",
                "text": "Enable hybrid ML-KEM on 7 endpoints",
                "buys": "Protects recorded traffic whose data outlives the planning year",
                "endpoints": [
                  "app-api.contoso.example",
                  "crm.corp.contoso.example",
                  "advisors.contoso.example",
                  "onboarding.contoso.example",
                  "pay.contoso.example",
                  "hr.corp.contoso.example",
                  "events.corp.contoso.example"
                ],
                "gain": 16,
                "priority": 16
              },
              {
                "effort": "high",
                "owner": "Infrastructure owner",
                "id": "wave2:hybrid",
                "step": "wave2",
                "text": "Upgrade 11 endpoints to TLS 1.3 where needed, then enable hybrid ML-KEM on 11 endpoints",
                "buys": "Unblocks hybrid key exchange (11 need TLS 1.3 first)",
                "endpoints": [
                  "kms.corp.contoso.example",
                  "docs.contoso.example",
                  "pms.corp.contoso.example",
                  "custody-feed.contoso.example",
                  "mail.contoso.example",
                  "reports-legacy.contoso.example",
                  "sql-reports.corp.contoso.example",
                  "warehouse.corp.contoso.example",
                  "fix.contoso.example",
                  "trade.contoso.example",
                  "vpn.contoso.example"
                ],
                "gain": 29,
                "priority": 9.7
              },
              {
                "effort": "high",
                "owner": "PKI owner",
                "id": "signatures:mldsa",
                "step": "signatures",
                "text": "Move 24 certificates to ML-DSA signatures",
                "buys": "Retires RSA and ECDSA signatures. Needs CA and client support, so most of this lands after 2027.",
                "endpoints": [
                  "www.contoso.example",
                  "clients.contoso.example",
                  "app-api.contoso.example",
                  "advisors.contoso.example",
                  "onboarding.contoso.example",
                  "docs.contoso.example",
                  "trade.contoso.example",
                  "fix.contoso.example",
                  "custody-feed.contoso.example",
                  "sso.contoso.example",
                  "vpn.contoso.example",
                  "mail.contoso.example",
                  "pay.contoso.example",
                  "reports-legacy.contoso.example",
                  "pms.corp.contoso.example",
                  "crm.corp.contoso.example",
                  "warehouse.corp.contoso.example",
                  "sql-reports.corp.contoso.example",
                  "events.corp.contoso.example",
                  "ingress.corp.contoso.example",
                  "hr.corp.contoso.example",
                  "backup.corp.contoso.example",
                  "vcenter.corp.contoso.example",
                  "kms.corp.contoso.example"
                ],
                "gain": 10,
                "priority": 3.3
              },
              {
                "effort": "medium",
                "owner": "Infrastructure owner",
                "id": "wave3:hybrid",
                "step": "wave3",
                "text": "Upgrade 2 endpoints to TLS 1.3 where needed, then enable hybrid ML-KEM on 3 endpoints",
                "buys": "Finishes the key exchange migration before the 2030 deprecation",
                "endpoints": [
                  "backup.corp.contoso.example",
                  "vcenter.corp.contoso.example",
                  "sso.contoso.example"
                ],
                "gain": 4,
                "priority": 2
              }
            ],
            "trajectory": [
              {
                "id": "now",
                "label": "Today",
                "score": 25,
                "gain": 0,
                "window": "Now"
              },
              {
                "id": "wave1",
                "label": "Wave 1 · Hybrid key exchange on exposed endpoints",
                "window": "Now to end of 2027",
                "score": 41,
                "gain": 16,
                "moves": 1
              },
              {
                "id": "wave2",
                "label": "Wave 2 · TLS 1.3, then hybrid key exchange",
                "window": "2028",
                "score": 71,
                "gain": 30,
                "moves": 1
              },
              {
                "id": "wave3",
                "label": "Wave 3 · Remaining classical key exchange",
                "window": "2029 to 2030",
                "score": 75,
                "gain": 4,
                "moves": 1
              },
              {
                "id": "libraries",
                "label": "Libraries · Public-key code moves to post-quantum",
                "window": "2027 to 2029",
                "score": 88,
                "gain": 13,
                "moves": 2
              },
              {
                "id": "signatures",
                "label": "Certificates · ML-DSA signatures",
                "window": "2028 to 2030",
                "score": 100,
                "gain": 12,
                "moves": 1
              }
            ],
            "projectedTop3": 81,
            "gapClosedByTop3": 100,
            "steps": [
              {
                "id": "inventory",
                "label": "Complete the inventory",
                "window": "Now",
                "text": "Record what the scan could not see, so the score stops resting on assumptions.",
                "owner": "Security architecture",
                "moves": 0
              },
              {
                "id": "wave1",
                "label": "Wave 1 · Hybrid key exchange on exposed endpoints",
                "window": "Now to end of 2027",
                "text": "Turn on X25519MLKEM768 where TLS 1.3 already runs and the data outlives the planning year.",
                "owner": "Platform engineering",
                "moves": 1
              },
              {
                "id": "wave2",
                "label": "Wave 2 · TLS 1.3, then hybrid key exchange",
                "window": "2028",
                "text": "Endpoints on TLS 1.2 or older cannot negotiate ML-KEM until the TLS stack is upgraded.",
                "owner": "Infrastructure owner",
                "moves": 1
              },
              {
                "id": "wave3",
                "label": "Wave 3 · Remaining classical key exchange",
                "window": "2029 to 2030",
                "text": "Internal and short-lived data. Finish before NIST deprecates classical key exchange after 2030.",
                "owner": "Infrastructure owner",
                "moves": 1
              },
              {
                "id": "libraries",
                "label": "Libraries · Public-key code moves to post-quantum",
                "window": "2027 to 2029",
                "text": "Replace or wrap each library that implements RSA, ECDSA, or Ed25519 itself.",
                "owner": "Engineering lead",
                "moves": 0
              },
              {
                "id": "signatures",
                "label": "Certificates · ML-DSA signatures",
                "window": "2028 to 2030",
                "text": "Move certificate signatures to ML-DSA (FIPS 204) as CAs and clients support it.",
                "owner": "PKI owner",
                "moves": 1
              }
            ]
          },
          "formula": "QRI = Σ (weight × component) ÷ Σ weight over the measured components. Weights: key establishment 30, harvest-now exposure 25, library readiness 15, authentication 10, crypto-agility 10, inventory completeness 10.",
          "endpointRows": [
            {
              "location": "app-api.contoso.example",
              "system": "Mobile app API",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519",
              "signature": "ECDSA 256",
              "shelfLifeYears": 25,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the load balancer, keeping X25519 as the fallback",
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            },
            {
              "location": "crm.corp.contoso.example",
              "system": "Client relationship management",
              "exposure": "internal",
              "tls": "1.3",
              "keyExchange": "X25519",
              "signature": "RSA 2048",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "advisors.contoso.example",
              "system": "Advisor workstation portal",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519",
              "signature": "RSA 2048",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the load balancer, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "onboarding.contoso.example",
              "system": "Client onboarding and KYC",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519",
              "signature": "RSA 3072",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the load balancer, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "pay.contoso.example",
              "system": "Client money movement",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519",
              "signature": "ECDSA 256",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the load balancer, keeping X25519 as the fallback",
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            },
            {
              "location": "hr.corp.contoso.example",
              "system": "HR and payroll",
              "exposure": "internal",
              "tls": "1.3",
              "keyExchange": "X25519",
              "signature": "RSA 2048",
              "shelfLifeYears": 7,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "events.corp.contoso.example",
              "system": "Event streaming",
              "exposure": "internal",
              "tls": "1.3",
              "keyExchange": "X25519",
              "signature": "ECDSA 256",
              "shelfLifeYears": 2,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "exposed",
              "wave": 1,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            },
            {
              "location": "kms.corp.contoso.example",
              "system": "Key management and HSM",
              "exposure": "internal",
              "tls": "1.2",
              "keyExchange": "ECDHE P-384",
              "signature": "RSA 3072",
              "shelfLifeYears": 30,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "docs.contoso.example",
              "system": "Document vault: statements and tax forms",
              "exposure": "internet",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "signature": "RSA 2048",
              "shelfLifeYears": 30,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "pms.corp.contoso.example",
              "system": "Portfolio management system",
              "exposure": "internal",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "signature": "RSA 2048",
              "shelfLifeYears": 30,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "custody-feed.contoso.example",
              "system": "Custodian position feed",
              "exposure": "internet",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "signature": "RSA 2048",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 with the counterparty. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) with the counterparty, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "mail.contoso.example",
              "system": "Email gateway",
              "exposure": "internet",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "signature": "RSA 2048",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "reports-legacy.contoso.example",
              "system": "Legacy performance reports",
              "exposure": "internet",
              "tls": "1.1",
              "keyExchange": "RSA key transport",
              "signature": "RSA 2048",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Stop RSA key transport now: it has no forward secrecy, so recorded traffic falls to the server key alone",
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "sql-reports.corp.contoso.example",
              "system": "SQL Server reporting",
              "exposure": "internal",
              "tls": "1.2",
              "keyExchange": "RSA key transport",
              "signature": "RSA 2048",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Stop RSA key transport now: it has no forward secrecy, so recorded traffic falls to the server key alone",
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "warehouse.corp.contoso.example",
              "system": "Data warehouse",
              "exposure": "internal",
              "tls": "1.2",
              "keyExchange": "ECDHE P-384",
              "signature": "RSA 4096",
              "shelfLifeYears": 10,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "fix.contoso.example",
              "system": "FIX sessions with executing brokers",
              "exposure": "internet",
              "tls": "1.2",
              "keyExchange": "RSA key transport",
              "signature": "RSA 2048",
              "shelfLifeYears": 7,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Stop RSA key transport now: it has no forward secrecy, so recorded traffic falls to the server key alone",
                "Upgrade to TLS 1.3 with the counterparty. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) with the counterparty, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "trade.contoso.example",
              "system": "Order routing API",
              "exposure": "internet",
              "tls": "1.2",
              "keyExchange": "ECDHE P-384",
              "signature": "RSA 3072",
              "shelfLifeYears": 7,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "vpn.contoso.example",
              "system": "Remote access VPN",
              "exposure": "internet",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "signature": "RSA 2048",
              "shelfLifeYears": 3,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": true,
              "status": "blocked",
              "wave": 2,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "backup.corp.contoso.example",
              "system": "Backup console",
              "exposure": "internal",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "signature": "RSA 2048",
              "shelfLifeYears": 1,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": false,
              "status": "blocked",
              "wave": 3,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "vcenter.corp.contoso.example",
              "system": "Virtualization management",
              "exposure": "internal",
              "tls": "1.2",
              "keyExchange": "ECDHE P-256",
              "signature": "RSA 2048",
              "shelfLifeYears": 1,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": false,
              "status": "blocked",
              "wave": 3,
              "steps": [
                "Upgrade to TLS 1.3 on the server. Hybrid ML-KEM key exchange needs it",
                "Enable hybrid key exchange (X25519MLKEM768) on the server, keeping X25519 as the fallback",
                "Plan the move from RSA certificates to ML-DSA (FIPS 204). NIST deprecates RSA after 2030"
              ]
            },
            {
              "location": "sso.contoso.example",
              "system": "Single sign-on",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519",
              "signature": "ECDSA 256",
              "shelfLifeYears": 1,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": false,
              "status": "classical",
              "wave": 3,
              "steps": [
                "Enable hybrid key exchange (X25519MLKEM768) on the load balancer, keeping X25519 as the fallback",
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            },
            {
              "location": "clients.contoso.example",
              "system": "Client portal",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519MLKEM768",
              "signature": "ECDSA 256",
              "shelfLifeYears": 25,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": false,
              "status": "protected",
              "wave": 0,
              "steps": [
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            },
            {
              "location": "ingress.corp.contoso.example",
              "system": "Internal platform ingress",
              "exposure": "internal",
              "tls": "1.3",
              "keyExchange": "X25519MLKEM768",
              "signature": "ECDSA 256",
              "shelfLifeYears": 2,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": false,
              "status": "protected",
              "wave": 0,
              "steps": [
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            },
            {
              "location": "www.contoso.example",
              "system": "Public website",
              "exposure": "internet",
              "tls": "1.3",
              "keyExchange": "X25519MLKEM768",
              "signature": "ECDSA 256",
              "shelfLifeYears": 1,
              "shelfLifeAssumed": false,
              "harvestNowDecryptLater": false,
              "status": "protected",
              "wave": 0,
              "steps": [
                "Plan the move from ECDSA certificates to ML-DSA (FIPS 204). NIST deprecates ECDSA after 2030"
              ]
            }
          ]
        }
      },
      "sbom": {
        "components": [
          {
            "name": "express",
            "version": "4.21.2",
            "purl": "pkg:npm/express@4.21.2",
            "supplier": "OpenJS Foundation",
            "exposure": "internet",
            "license": "MIT"
          },
          {
            "name": "body-parser",
            "version": "1.20.3",
            "purl": "pkg:npm/body-parser@1.20.3",
            "supplier": "OpenJS Foundation",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "lodash",
            "version": "4.17.21",
            "purl": "pkg:npm/lodash@4.17.21",
            "supplier": "OpenJS Foundation",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "axios",
            "version": "1.7.7",
            "purl": "pkg:npm/axios@1.7.7",
            "supplier": "Matt Zabriskie and contributors",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "jsonwebtoken",
            "version": "8.5.1",
            "purl": "pkg:npm/jsonwebtoken@8.5.1",
            "supplier": "Auth0 maintainers",
            "exposure": "internet",
            "license": "MIT"
          },
          {
            "name": "node-forge",
            "version": "1.2.1",
            "purl": "pkg:npm/node-forge@1.2.1",
            "supplier": "Digital Bazaar",
            "exposure": "internet",
            "license": "(BSD-3-Clause OR GPL-2.0)"
          },
          {
            "name": "pg",
            "version": "8.13.1",
            "purl": "pkg:npm/pg@8.13.1",
            "supplier": "node-postgres contributors",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "mssql",
            "version": "10.0.4",
            "purl": "pkg:npm/mssql@10.0.4",
            "supplier": "tediousjs maintainers",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "tedious",
            "version": "16.7.1",
            "purl": "pkg:npm/tedious@16.7.1",
            "supplier": "tediousjs maintainers",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "moment",
            "version": "2.29.1",
            "purl": "pkg:npm/moment@2.29.1",
            "supplier": "Moment.js maintainers",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "xlsx",
            "version": "0.18.5",
            "purl": "pkg:npm/xlsx@0.18.5",
            "supplier": "SheetJS",
            "exposure": "internal",
            "license": "Apache-2.0"
          },
          {
            "name": "node-uuid",
            "version": "1.4.8",
            "purl": "pkg:npm/node-uuid@1.4.8",
            "supplier": "Community maintainers",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "helmet",
            "version": "8.0.0",
            "purl": "pkg:npm/helmet@8.0.0",
            "supplier": "Helmet maintainers",
            "exposure": "internet",
            "license": "MIT"
          },
          {
            "name": "ws",
            "version": "8.18.0",
            "purl": "pkg:npm/ws@8.18.0",
            "supplier": "ws maintainers",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "pino",
            "version": "9.5.0",
            "purl": "pkg:npm/pino@9.5.0",
            "supplier": "Pino maintainers",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "zod",
            "version": "3.23.8",
            "purl": "pkg:npm/zod@3.23.8",
            "supplier": "Zod maintainers",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "xml2js",
            "version": "0.4.23",
            "purl": "pkg:npm/xml2js@0.4.23",
            "supplier": "Community maintainers",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "nodemailer",
            "version": "6.9.16",
            "purl": "pkg:npm/nodemailer@6.9.16",
            "supplier": null,
            "exposure": "internal",
            "license": "MIT-0"
          },
          {
            "name": "pdfmake",
            "version": "0.2.15",
            "purl": "pkg:npm/pdfmake@0.2.15",
            "supplier": null,
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "@contoso/statements",
            "version": "3.4.0",
            "purl": "pkg:npm/%40contoso/statements@3.4.0",
            "supplier": null,
            "exposure": "internal",
            "license": "UNLICENSED"
          },
          {
            "name": "@contoso/advisor-ui",
            "version": "5.1.2",
            "purl": "pkg:npm/%40contoso/advisor-ui@5.1.2",
            "supplier": null,
            "exposure": "internal",
            "license": "UNLICENSED"
          }
        ]
      },
      "cbom": {
        "cryptoAssets": [
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "www.contoso.example",
            "exposure": "internet",
            "system": "Public website",
            "dataShelfLifeYears": 1,
            "terminator": "cdn"
          },
          {
            "kind": "key-exchange",
            "algorithm": "X25519MLKEM768",
            "location": "www.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "ECDSA",
            "keyBits": 256,
            "expiresAt": "2027-08-30T00:00:00Z",
            "location": "www.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "www.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "clients.contoso.example",
            "exposure": "internet",
            "system": "Client portal",
            "dataShelfLifeYears": 25,
            "terminator": "cdn"
          },
          {
            "kind": "key-exchange",
            "algorithm": "X25519MLKEM768",
            "location": "clients.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "ECDSA",
            "keyBits": 256,
            "expiresAt": "2027-06-14T00:00:00Z",
            "location": "clients.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "clients.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "app-api.contoso.example",
            "exposure": "internet",
            "system": "Mobile app API",
            "dataShelfLifeYears": 25,
            "terminator": "load-balancer"
          },
          {
            "kind": "key-exchange",
            "algorithm": "X25519",
            "location": "app-api.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "ECDSA",
            "keyBits": 256,
            "expiresAt": "2027-05-02T00:00:00Z",
            "location": "app-api.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-128-GCM",
            "location": "app-api.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "CHACHA20-POLY1305",
            "location": "app-api.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "advisors.contoso.example",
            "exposure": "internet",
            "system": "Advisor workstation portal",
            "dataShelfLifeYears": 10,
            "terminator": "load-balancer"
          },
          {
            "kind": "key-exchange",
            "algorithm": "X25519",
            "location": "advisors.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2027-03-20T00:00:00Z",
            "location": "advisors.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "advisors.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "onboarding.contoso.example",
            "exposure": "internet",
            "system": "Client onboarding and KYC",
            "dataShelfLifeYears": 10,
            "terminator": "load-balancer"
          },
          {
            "kind": "key-exchange",
            "algorithm": "X25519",
            "location": "onboarding.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 3072,
            "expiresAt": "2027-09-01T00:00:00Z",
            "location": "onboarding.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "onboarding.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "docs.contoso.example",
            "exposure": "internet",
            "system": "Document vault: statements and tax forms",
            "dataShelfLifeYears": 30,
            "terminator": "server"
          },
          {
            "kind": "key-exchange",
            "algorithm": "ECDHE-P256",
            "location": "docs.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2027-02-11T00:00:00Z",
            "location": "docs.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "docs.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-128-CBC",
            "location": "docs.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "trade.contoso.example",
            "exposure": "internet",
            "system": "Order routing API",
            "dataShelfLifeYears": 7,
            "terminator": "appliance"
          },
          {
            "kind": "key-exchange",
            "algorithm": "ECDHE-P384",
            "location": "trade.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 3072,
            "expiresAt": "2027-04-18T00:00:00Z",
            "location": "trade.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "trade.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "fix.contoso.example",
            "exposure": "internet",
            "system": "FIX sessions with executing brokers",
            "dataShelfLifeYears": 7,
            "terminator": "partner"
          },
          {
            "kind": "key-exchange",
            "algorithm": "RSA",
            "location": "fix.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2027-01-31T00:00:00Z",
            "location": "fix.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-CBC",
            "location": "fix.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "custody-feed.contoso.example",
            "exposure": "internet",
            "system": "Custodian position feed",
            "dataShelfLifeYears": 10,
            "terminator": "partner"
          },
          {
            "kind": "key-exchange",
            "algorithm": "ECDHE-P256",
            "location": "custody-feed.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2026-12-22T00:00:00Z",
            "location": "custody-feed.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "custody-feed.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "sso.contoso.example",
            "exposure": "internet",
            "system": "Single sign-on",
            "dataShelfLifeYears": 1,
            "terminator": "load-balancer"
          },
          {
            "kind": "key-exchange",
            "algorithm": "X25519",
            "location": "sso.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "ECDSA",
            "keyBits": 256,
            "expiresAt": "2027-07-01T00:00:00Z",
            "location": "sso.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "sso.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "vpn.contoso.example",
            "exposure": "internet",
            "system": "Remote access VPN",
            "dataShelfLifeYears": 3,
            "terminator": "appliance"
          },
          {
            "kind": "key-exchange",
            "algorithm": "ECDHE-P256",
            "location": "vpn.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2027-05-30T00:00:00Z",
            "location": "vpn.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "vpn.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "mail.contoso.example",
            "exposure": "internet",
            "system": "Email gateway",
            "dataShelfLifeYears": 10,
            "terminator": "appliance"
          },
          {
            "kind": "key-exchange",
            "algorithm": "ECDHE-P256",
            "location": "mail.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2027-03-05T00:00:00Z",
            "location": "mail.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "mail.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-128-CBC",
            "location": "mail.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "pay.contoso.example",
            "exposure": "internet",
            "system": "Client money movement",
            "dataShelfLifeYears": 10,
            "terminator": "load-balancer"
          },
          {
            "kind": "key-exchange",
            "algorithm": "X25519",
            "location": "pay.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "ECDSA",
            "keyBits": 256,
            "expiresAt": "2027-06-01T00:00:00Z",
            "location": "pay.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "pay.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.1",
            "location": "reports-legacy.contoso.example",
            "exposure": "internet",
            "system": "Legacy performance reports",
            "dataShelfLifeYears": 10,
            "terminator": "server"
          },
          {
            "kind": "key-exchange",
            "algorithm": "RSA",
            "location": "reports-legacy.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2027-01-15T00:00:00Z",
            "location": "reports-legacy.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-128-CBC",
            "location": "reports-legacy.contoso.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "pms.corp.contoso.example",
            "exposure": "internal",
            "system": "Portfolio management system",
            "dataShelfLifeYears": 30,
            "terminator": "server"
          },
          {
            "kind": "key-exchange",
            "algorithm": "ECDHE-P256",
            "location": "pms.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2027-08-09T00:00:00Z",
            "location": "pms.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "pms.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "crm.corp.contoso.example",
            "exposure": "internal",
            "system": "Client relationship management",
            "dataShelfLifeYears": 10,
            "terminator": "server"
          },
          {
            "kind": "key-exchange",
            "algorithm": "X25519",
            "location": "crm.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2027-04-22T00:00:00Z",
            "location": "crm.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "crm.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "warehouse.corp.contoso.example",
            "exposure": "internal",
            "system": "Data warehouse",
            "dataShelfLifeYears": 10,
            "terminator": "server"
          },
          {
            "kind": "key-exchange",
            "algorithm": "ECDHE-P384",
            "location": "warehouse.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 4096,
            "expiresAt": "2027-10-30T00:00:00Z",
            "location": "warehouse.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "warehouse.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "sql-reports.corp.contoso.example",
            "exposure": "internal",
            "system": "SQL Server reporting",
            "dataShelfLifeYears": 10,
            "terminator": "server"
          },
          {
            "kind": "key-exchange",
            "algorithm": "RSA",
            "location": "sql-reports.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2027-02-28T00:00:00Z",
            "location": "sql-reports.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-128-CBC",
            "location": "sql-reports.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "events.corp.contoso.example",
            "exposure": "internal",
            "system": "Event streaming",
            "dataShelfLifeYears": 2,
            "terminator": "server"
          },
          {
            "kind": "key-exchange",
            "algorithm": "X25519",
            "location": "events.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "certificate",
            "algorithm": "ECDSA",
            "keyBits": 256,
            "expiresAt": "2027-11-15T00:00:00Z",
            "location": "events.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-128-GCM",
            "location": "events.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "ingress.corp.contoso.example",
            "exposure": "internal",
            "system": "Internal platform ingress",
            "dataShelfLifeYears": 2,
            "terminator": "load-balancer"
          },
          {
            "kind": "key-exchange",
            "algorithm": "X25519MLKEM768",
            "location": "ingress.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "certificate",
            "algorithm": "ECDSA",
            "keyBits": 256,
            "expiresAt": "2027-09-12T00:00:00Z",
            "location": "ingress.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "ingress.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "hr.corp.contoso.example",
            "exposure": "internal",
            "system": "HR and payroll",
            "dataShelfLifeYears": 7,
            "terminator": "server"
          },
          {
            "kind": "key-exchange",
            "algorithm": "X25519",
            "location": "hr.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2027-05-19T00:00:00Z",
            "location": "hr.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "hr.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "backup.corp.contoso.example",
            "exposure": "internal",
            "system": "Backup console",
            "dataShelfLifeYears": 1,
            "terminator": "appliance"
          },
          {
            "kind": "key-exchange",
            "algorithm": "ECDHE-P256",
            "location": "backup.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2026-12-15T00:00:00Z",
            "location": "backup.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "backup.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "vcenter.corp.contoso.example",
            "exposure": "internal",
            "system": "Virtualization management",
            "dataShelfLifeYears": 1,
            "terminator": "appliance"
          },
          {
            "kind": "key-exchange",
            "algorithm": "ECDHE-P256",
            "location": "vcenter.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2027-01-20T00:00:00Z",
            "location": "vcenter.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "vcenter.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "kms.corp.contoso.example",
            "exposure": "internal",
            "system": "Key management and HSM",
            "dataShelfLifeYears": 30,
            "terminator": "appliance"
          },
          {
            "kind": "key-exchange",
            "algorithm": "ECDHE-P384",
            "location": "kms.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 3072,
            "expiresAt": "2028-03-01T00:00:00Z",
            "location": "kms.corp.contoso.example",
            "exposure": "internal"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "kms.corp.contoso.example",
            "exposure": "internal"
          }
        ]
      }
    }
  ]
};
