// The four sources self-serve onboarding offers: three cloud providers for infrastructure, and ServiceNow for business context.
// The wider connector catalog (registry.mjs) stays available to the Tranche team, but a new customer starts here.
//
// Nothing in this file is secret. Provider credentials stay on the machine that runs the agent; the workspace only
// ever receives the mapped TLS and certificate facts (and ServiceNow service records), over a revocable sync token.

import { mapAws, mapAzure, mapGcp, mapServiceNow } from "./cloud.mjs";

export const ONBOARDING_IDS = ["aws", "azure", "gcp", "servicenow"];

const AGENT = (id, extra = "") => `node customer-agents/tranche-agent.mjs ${id} --url <WORKSPACE_URL>${extra}`;

export const ONBOARDING = [
  {
    id: "aws", name: "AWS", kind: "cloud", category: "Cloud infrastructure",
    summary: "Load balancers, CloudFront, and the certificates attached to them.",
    reads: ["ACM certificates: domain, key algorithm, expiry, what uses them", "Application and Network Load Balancer listeners: security policy and certificate", "CloudFront distributions: aliases, viewer certificate, minimum protocol"],
    doesNotRead: ["Private keys", "Traffic or logs", "Storage contents", "Anything that can change your account"],
    access: [
      { text: "Create a read-only identity for the agent with exactly these actions. This is the whole policy:", command: '{\n  "Version": "2012-10-17",\n  "Statement": [{\n    "Effect": "Allow",\n    "Action": ["acm:ListCertificates", "acm:DescribeCertificate", "elasticloadbalancing:DescribeLoadBalancers", "elasticloadbalancing:DescribeListeners", "cloudfront:ListDistributions"],\n    "Resource": "*"\n  }]\n}' },
      { text: "Sign in to the AWS CLI as that identity on the machine that will run the agent (an SSO profile or a role is best). Provider credentials never leave that machine." },
    ],
    agent: AGENT("aws"), secrets: "AWS credentials stay on the agent machine.",
  },
  {
    id: "azure", name: "Microsoft Azure", kind: "cloud", category: "Cloud infrastructure",
    summary: "Application Gateways and the Key Vault certificates they serve.",
    reads: ["Application Gateway listeners, SSL policy, and certificate references", "Key Vault certificate attributes: key type, size or curve, expiry"],
    doesNotRead: ["Certificate private keys or secret values", "Traffic or logs", "Anything that can change your subscription"],
    access: [
      { text: "Give the agent's identity the built-in Reader role on each subscription in scope:", command: "az role assignment create --assignee <AGENT_OBJECT_ID> --role Reader --scope /subscriptions/<SUBSCRIPTION_ID>" },
      { text: "Allow it to list and read certificate metadata in each Key Vault that holds a gateway certificate:", command: "az keyvault set-policy --name <VAULT_NAME> --object-id <AGENT_OBJECT_ID> --certificate-permissions get list" },
      { text: "Sign in with az login on the agent machine." },
    ],
    agent: AGENT("azure"), secrets: "Azure sign-in stays on the agent machine.",
  },
  {
    id: "gcp", name: "Google Cloud", kind: "cloud", category: "Cloud infrastructure",
    summary: "HTTPS load balancers, SSL policies, and certificates.",
    reads: ["Target HTTPS proxies and forwarding rules: which are internet-facing", "SSL policies: minimum TLS version", "SSL certificates: domains, expiry, and the key type of self-managed certificates"],
    doesNotRead: ["Private keys", "Traffic or logs", "Anything that can change your project"],
    access: [
      { text: "Give the agent's service account the Compute Viewer role on each project in scope:", command: "gcloud projects add-iam-policy-binding <PROJECT_ID> --member=serviceAccount:<AGENT_SA_EMAIL> --role=roles/compute.viewer" },
      { text: "Use gcloud auth on the agent machine. Prefer workload identity or impersonation to a downloaded key." },
    ],
    agent: AGENT("gcp", " --project <PROJECT_ID>"), secrets: "Google credentials stay on the agent machine.",
  },
  {
    id: "servicenow", name: "ServiceNow", kind: "itsm", category: "ITSM",
    summary: "Business services, their owners and data classification, so each endpoint gets a name, an owner, and a data shelf life.",
    reads: ["cmdb_ci_service: name, business criticality, owner", "The field that lists each service's hostnames (url by default)", "The data classification field, if you keep one (data_classification by default)"],
    doesNotRead: ["Incidents, changes, or tickets", "User records beyond the owner's display name", "Attachments"],
    access: [
      { text: "Create an integration user with a read-only role on the cmdb_ci_service table. No write or admin roles." },
      { text: "Tell the agent which fields your instance uses if they differ from the defaults:", command: "export SERVICENOW_HOST_FIELD=u_hostnames\nexport SERVICENOW_CLASS_FIELD=u_data_classification" },
      { text: "Set the instance URL and the integration user on the agent machine:", command: "export SERVICENOW_INSTANCE=https://<instance>.service-now.com\nexport SERVICENOW_USER=<integration user>\nexport SERVICENOW_PASSWORD=<password>" },
    ],
    agent: AGENT("servicenow"), secrets: "The ServiceNow password stays on the agent machine.",
  },
];

// ---- Sample data -----------------------------------------------------------------
// Provider-shaped stub responses for a fictional company. The sample button maps these through the real mappers,
// so it exercises the same code a live sync does. Hostnames are on a reserved .example domain.

const D = "nimbus-sample.example";
export const SAMPLE_STUBS = {
  aws: {
    certificates: [
      { CertificateArn: "arn:aws:acm:sample:cert/www", DomainName: `www.${D}`, KeyAlgorithm: "EC_prime256v1", NotAfter: "2027-06-30T00:00:00Z" },
      { CertificateArn: "arn:aws:acm:sample:cert/app", DomainName: `app.${D}`, KeyAlgorithm: "EC_prime256v1", NotAfter: "2027-04-12T00:00:00Z" },
      { CertificateArn: "arn:aws:acm:sample:cert/api", DomainName: `api.${D}`, KeyAlgorithm: "RSA_2048", NotAfter: "2027-02-20T00:00:00Z" },
      { CertificateArn: "arn:aws:acm:sample:cert/pay", DomainName: `pay.${D}`, KeyAlgorithm: "RSA_2048", NotAfter: "2026-12-28T00:00:00Z" },
      { CertificateArn: "arn:aws:acm:sample:cert/admin", DomainName: `admin.${D}`, KeyAlgorithm: "RSA_2048", NotAfter: "2027-09-01T00:00:00Z" },
      { CertificateArn: "arn:aws:acm:sample:cert/unused", DomainName: `old.${D}`, KeyAlgorithm: "RSA_2048", NotAfter: "2026-12-30T00:00:00Z" },
    ],
    loadBalancers: [
      { arn: "lb-app", name: "app-prod", dnsName: "app-prod.elb.sample", scheme: "internet-facing", listeners: [{ protocol: "HTTPS", sslPolicy: "ELBSecurityPolicy-TLS13-1-2-PQ-2025-09", certificateArn: "arn:aws:acm:sample:cert/app" }] },
      { arn: "lb-api", name: "api-prod", dnsName: "api-prod.elb.sample", scheme: "internet-facing", listeners: [{ protocol: "HTTPS", sslPolicy: "ELBSecurityPolicy-TLS13-1-2-2021-06", certificateArn: "arn:aws:acm:sample:cert/api" }] },
      { arn: "lb-pay", name: "payments-prod", dnsName: "pay-prod.elb.sample", scheme: "internet-facing", listeners: [{ protocol: "HTTPS", sslPolicy: "ELBSecurityPolicy-TLS-1-2-2017-01", certificateArn: "arn:aws:acm:sample:cert/pay" }] },
      { arn: "lb-admin", name: "admin-internal", dnsName: "admin.elb.sample", scheme: "internal", listeners: [{ protocol: "HTTPS", sslPolicy: "ELBSecurityPolicy-TLS-1-2-2017-01", certificateArn: "arn:aws:acm:sample:cert/admin" }] },
    ],
    distributions: [
      { Id: "E1SAMPLE", DomainName: "d111.cloudfront.sample", Aliases: { Items: [`www.${D}`] }, ViewerCertificate: { ACMCertificateArn: "arn:aws:acm:sample:cert/www", MinimumProtocolVersion: "TLSv1.2_2021" } },
    ],
  },
  azure: {
    gateways: [
      { name: "agw-corporate", frontendIPConfigurations: [{ publicIPAddress: { id: "pip" } }], sslPolicy: { policyType: "Predefined", policyName: "AppGwSslPolicy20170401S" },
        sslCertificates: [{ name: "crm-cert", keyVaultSecretId: "https://kv-sample.vault.azure.net/secrets/crm-cert/1" }, { name: "docs-cert", keyVaultSecretId: "https://kv-sample.vault.azure.net/secrets/docs-cert/1" }],
        httpListeners: [{ protocol: "Https", hostNames: [`crm.${D}`], sslCertificate: { id: "crm-cert" } }, { protocol: "Https", hostNames: [`docs.${D}`], sslCertificate: { id: "docs-cert" } }] },
      { name: "agw-internal", frontendIPConfigurations: [{ privateIPAddress: "10.0.0.4" }], sslPolicy: { policyType: "Predefined", policyName: "AppGwSslPolicy20220101" },
        sslCertificates: [{ name: "hr-cert", keyVaultSecretId: "https://kv-sample.vault.azure.net/secrets/hr-cert/1" }],
        httpListeners: [{ protocol: "Https", hostNames: [`hr.corp.${D}`], sslCertificate: { id: "hr-cert" } }] },
    ],
    certificates: [
      { name: "crm-cert", keyType: "RSA", keySize: 3072, expires: "2027-03-18T00:00:00Z" },
      { name: "docs-cert", keyType: "RSA", keySize: 2048, expires: "2027-01-22T00:00:00Z" },
      { name: "hr-cert", keyType: "EC", curve: "P-256", expires: "2027-08-05T00:00:00Z" },
    ],
  },
  gcp: {
    certificates: [
      { name: "reports-cert", type: "SELF_MANAGED", keyAlgorithm: "RSA", keyBits: 2048, expireTime: "2027-05-09T00:00:00Z", subjectAlternativeNames: [`reports.${D}`] },
      { name: "data-cert", type: "MANAGED", managed: { domains: [`data.${D}`] }, expireTime: "2027-02-11T00:00:00Z" },
    ],
    proxies: [{ name: "reports-proxy", sslCertificates: ["x/reports-cert"], sslPolicy: "x/modern" }, { name: "data-proxy", sslCertificates: ["x/data-cert"] }],
    policies: [{ name: "modern", minTlsVersion: "TLS_1_2", profile: "MODERN" }],
    forwardingRules: [{ target: "x/reports-proxy", loadBalancingScheme: "EXTERNAL_MANAGED" }, { target: "x/data-proxy", loadBalancingScheme: "INTERNAL_MANAGED" }],
  },
  servicenow: [
    { name: "Public website", url: `https://www.${D}`, business_criticality: "3 - somewhat critical", owned_by: "Marketing", data_classification: "Public" },
    { name: "Customer app", url: `https://app.${D}`, business_criticality: "1 - most critical", owned_by: "Product engineering", data_classification: "Confidential" },
    { name: "Public API", url: `https://api.${D}`, business_criticality: "1 - most critical", owned_by: "Platform engineering", data_classification: "Confidential" },
    { name: "Client payments", url: `https://pay.${D}`, business_criticality: "1 - most critical", owned_by: "Payments", data_classification: "Restricted" },
    { name: "Admin console", url: `https://admin.${D}`, business_criticality: "2 - very critical", owned_by: "Platform engineering", data_classification: "Internal" },
    { name: "CRM", url: `https://crm.${D}`, business_criticality: "2 - very critical", owned_by: "Sales operations", data_classification: "Confidential" },
    { name: "Document vault", url: `https://docs.${D}`, business_criticality: "2 - very critical", owned_by: "Operations", data_classification: "Restricted" },
    { name: "HR system", url: `https://hr.corp.${D}`, business_criticality: "3 - somewhat critical", owned_by: "People", data_classification: "Restricted" },
    { name: "Reporting", url: `https://reports.${D}`, business_criticality: "3 - somewhat critical", owned_by: "Finance" },
  ],
};

/** The mapped payload for a source, built from the stub responses. Returns what an agent would send. */
export function sampleFor(id) {
  if (id === "aws") return mapAws(SAMPLE_STUBS.aws);
  if (id === "azure") return mapAzure(SAMPLE_STUBS.azure);
  if (id === "gcp") return mapGcp(SAMPLE_STUBS.gcp);
  if (id === "servicenow") return mapServiceNow(SAMPLE_STUBS.servicenow);
  return null;
}
