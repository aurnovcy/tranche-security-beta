window.TRANCHE_DATA = {
  "generatedAt": "2026-11-29T00:00:00.000Z",
  "connectors": [
    {
      "id": "github",
      "name": "GitHub",
      "category": "Code",
      "status": "code-ready",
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
    }
  ],
  "companies": [
    {
      "assessment": {
        "companyId": "pc-001",
        "name": "Acme Health",
        "sector": "Healthcare",
        "generatedAt": "2026-11-29T00:00:00.000Z",
        "scores": {
          "software": 34.3,
          "crypto": 80.5,
          "overall": 55,
          "band": "high"
        },
        "actions": [
          {
            "id": "sw-vuln:pkg:npm/axios@0.21.1",
            "area": "software",
            "title": "axios 0.21.1 has 1 known vulnerability",
            "action": "Upgrade axios to 0.21.4",
            "effort": "low",
            "scoreReduction": 6.6,
            "priority": 6.6
          },
          {
            "id": "cr-broken:api.acme-health.example:3DES",
            "area": "crypto",
            "title": "3DES is offered at api.acme-health.example",
            "action": "Disable 3DES on api.acme-health.example",
            "effort": "low",
            "scoreReduction": 4.3,
            "priority": 4.3
          },
          {
            "id": "cr-tls:api.acme-health.example",
            "area": "crypto",
            "title": "TLS 1.0 is enabled at api.acme-health.example",
            "action": "Disable TLS 1.0 on api.acme-health.example",
            "effort": "low",
            "scoreReduction": 3.5,
            "priority": 3.5
          },
          {
            "id": "cr-expired:internal.acme-health.example",
            "area": "crypto",
            "title": "Certificate at internal.acme-health.example expired 28 days ago",
            "action": "Replace the expired certificate at internal.acme-health.example",
            "effort": "low",
            "scoreReduction": 2.7,
            "priority": 2.7
          },
          {
            "id": "sw-vuln:pkg:npm/lodash@4.17.20",
            "area": "software",
            "title": "lodash 4.17.20 has 1 known vulnerability",
            "action": "Upgrade lodash to 4.17.21",
            "effort": "low",
            "scoreReduction": 2.5,
            "priority": 2.5
          },
          {
            "id": "sw-vuln:pkg:npm/express@4.17.1",
            "area": "software",
            "title": "express 4.17.1 has 1 known vulnerability",
            "action": "Upgrade express to 4.18.2",
            "effort": "low",
            "scoreReduction": 2,
            "priority": 2
          },
          {
            "id": "cr-expiring:api.acme-health.example",
            "area": "crypto",
            "title": "Certificate at api.acme-health.example expires in 11 days",
            "action": "Renew the certificate at api.acme-health.example before it expires",
            "effort": "low",
            "scoreReduction": 1.9,
            "priority": 1.9
          },
          {
            "id": "cr-weak-key:api.acme-health.example",
            "area": "crypto",
            "title": "RSA key of 1024 bits at api.acme-health.example",
            "action": "Re-issue the api.acme-health.example certificate with an RSA key of at least 2048 bits",
            "effort": "medium",
            "scoreReduction": 3.5,
            "priority": 1.7
          },
          {
            "id": "sw-eol:pkg:npm/request@2.88.2",
            "area": "software",
            "title": "request 2.88.2 is end-of-life",
            "action": "Replace request with a supported package",
            "effort": "high",
            "scoreReduction": 3.8,
            "priority": 1.3
          },
          {
            "id": "sw-supplier:pkg:npm/%40acme/logger@2.1.0",
            "area": "software",
            "title": "No supplier recorded for @acme/logger",
            "action": "Confirm who supplies @acme/logger",
            "effort": "low",
            "scoreReduction": 1.2,
            "priority": 1.2
          },
          {
            "id": "cr-pqc:portal.acme-health.example",
            "area": "crypto",
            "title": "RSA key at portal.acme-health.example is vulnerable to future quantum attacks",
            "action": "Add portal.acme-health.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.4,
            "priority": 0.1
          },
          {
            "id": "cr-pqc:api.acme-health.example",
            "area": "crypto",
            "title": "RSA key at api.acme-health.example is vulnerable to future quantum attacks",
            "action": "Add api.acme-health.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.4,
            "priority": 0.1
          },
          {
            "id": "cr-pqc:internal.acme-health.example",
            "area": "crypto",
            "title": "ECDSA key at internal.acme-health.example is vulnerable to future quantum attacks",
            "action": "Add internal.acme-health.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.2,
            "priority": 0.1
          }
        ],
        "vulnerablePurls": [
          "pkg:npm/axios@0.21.1"
        ],
        "dependencies": {
          "total": 5,
          "clean": 1,
          "fixable": 3,
          "noFixPath": 0,
          "eol": 1,
          "readyPct": 20
        },
        "vendors": [
          {
            "vendor": "Community maintainers",
            "components": [
              "request@2.88.2"
            ],
            "componentCount": 1,
            "criticalComponents": 0,
            "tier": "act",
            "options": [
              {
                "kind": "end-of-life",
                "text": "End of life: request. Choose a supported successor. The owning team decides which."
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
              "axios@0.21.1"
            ],
            "componentCount": 1,
            "criticalComponents": 1,
            "tier": "watch",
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
              "express@4.17.1",
              "lodash@4.17.20"
            ],
            "componentCount": 2,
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
            "vendor": "Unknown supplier",
            "components": [
              "@acme/logger@2.1.0"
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
          "endpointCount": 3,
          "ready": 0,
          "partial": 1,
          "remediate": 2,
          "readyPct": 0,
          "pqcPlanned": 3,
          "endpoints": [
            {
              "location": "portal.acme-health.example",
              "exposure": "internet",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2027-06-01T00:00:00Z"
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
              "location": "api.acme-health.example",
              "exposure": "internet",
              "tls": "1.0",
              "key": {
                "algorithm": "RSA",
                "bits": 1024,
                "expiresAt": "2026-12-10T00:00:00Z"
              },
              "ciphers": [
                "3DES"
              ],
              "readiness": "remediate",
              "steps": [
                "Disable TLS 1.0 and require TLS 1.2 or higher",
                "Re-issue the certificate with an RSA key of at least 2048 bits (3072 preferred)",
                "Renew the certificate; it expires in 11 days",
                "Remove broken ciphers such as 3DES from the cipher list",
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            },
            {
              "location": "internal.acme-health.example",
              "exposure": "internal",
              "tls": "1.3",
              "key": {
                "algorithm": "ECDSA",
                "bits": 256,
                "expiresAt": "2026-11-01T00:00:00Z"
              },
              "ciphers": [
                "AES-128-GCM"
              ],
              "readiness": "remediate",
              "steps": [
                "Replace the expired certificate"
              ]
            }
          ]
        }
      },
      "sbom": {
        "components": [
          {
            "name": "express",
            "version": "4.17.1",
            "purl": "pkg:npm/express@4.17.1",
            "supplier": "OpenJS Foundation",
            "exposure": "internet",
            "license": "MIT"
          },
          {
            "name": "lodash",
            "version": "4.17.20",
            "purl": "pkg:npm/lodash@4.17.20",
            "supplier": "OpenJS Foundation",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "axios",
            "version": "0.21.1",
            "purl": "pkg:npm/axios@0.21.1",
            "supplier": "Matt Zabriskie and contributors",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "request",
            "version": "2.88.2",
            "purl": "pkg:npm/request@2.88.2",
            "supplier": "Community maintainers",
            "exposure": "internal",
            "license": "Apache-2.0"
          },
          {
            "name": "@acme/logger",
            "version": "2.1.0",
            "purl": "pkg:npm/%40acme/logger@2.1.0",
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
            "version": "1.2",
            "location": "portal.acme-health.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2027-06-01T00:00:00Z",
            "location": "portal.acme-health.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "portal.acme-health.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.0",
            "location": "api.acme-health.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 1024,
            "expiresAt": "2026-12-10T00:00:00Z",
            "location": "api.acme-health.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "3DES",
            "location": "api.acme-health.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "internal.acme-health.example",
            "exposure": "internal"
          },
          {
            "kind": "certificate",
            "algorithm": "ECDSA",
            "keyBits": 256,
            "expiresAt": "2026-11-01T00:00:00Z",
            "location": "internal.acme-health.example",
            "exposure": "internal"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-128-GCM",
            "location": "internal.acme-health.example",
            "exposure": "internal"
          }
        ]
      }
    },
    {
      "assessment": {
        "companyId": "pc-003",
        "name": "Harbor Financial Services",
        "sector": "Financial services",
        "generatedAt": "2026-11-29T00:00:00.000Z",
        "scores": {
          "software": 17,
          "crypto": 18.1,
          "overall": 18,
          "band": "low"
        },
        "actions": [
          {
            "id": "sw-vuln:pkg:npm/jsonwebtoken@8.5.1",
            "area": "software",
            "title": "jsonwebtoken 8.5.1 has 1 known vulnerability",
            "action": "Upgrade jsonwebtoken to 9.0.0",
            "effort": "low",
            "scoreReduction": 6.5,
            "priority": 6.5
          },
          {
            "id": "cr-expiring:batch.harbor-financial.example",
            "area": "crypto",
            "title": "Certificate at batch.harbor-financial.example expires in 19 days",
            "action": "Renew the certificate at batch.harbor-financial.example before it expires",
            "effort": "low",
            "scoreReduction": 3.9,
            "priority": 3.9
          },
          {
            "id": "sw-vuln:pkg:npm/express@4.17.1",
            "area": "software",
            "title": "express 4.17.1 has 1 known vulnerability",
            "action": "Upgrade express to 4.18.2",
            "effort": "low",
            "scoreReduction": 2.5,
            "priority": 2.5
          },
          {
            "id": "cr-pqc:online.harbor-financial.example",
            "area": "crypto",
            "title": "RSA key at online.harbor-financial.example is vulnerable to future quantum attacks",
            "action": "Add online.harbor-financial.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 1.5,
            "priority": 0.5
          },
          {
            "id": "cr-pqc:payments.harbor-financial.example",
            "area": "crypto",
            "title": "ECDSA key at payments.harbor-financial.example is vulnerable to future quantum attacks",
            "action": "Add payments.harbor-financial.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 1.5,
            "priority": 0.5
          },
          {
            "id": "cr-pqc:batch.harbor-financial.example",
            "area": "crypto",
            "title": "RSA key at batch.harbor-financial.example is vulnerable to future quantum attacks",
            "action": "Add batch.harbor-financial.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.7,
            "priority": 0.2
          }
        ],
        "vulnerablePurls": [],
        "dependencies": {
          "total": 4,
          "clean": 2,
          "fixable": 2,
          "noFixPath": 0,
          "eol": 0,
          "readyPct": 50
        },
        "vendors": [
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
            "vendor": "node-postgres contributors",
            "components": [
              "pg@8.11.3"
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
              "express@4.17.1",
              "lodash@4.17.21"
            ],
            "componentCount": 2,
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
          }
        ],
        "crypto": {
          "endpointCount": 3,
          "ready": 1,
          "partial": 2,
          "remediate": 0,
          "readyPct": 33,
          "pqcPlanned": 3,
          "endpoints": [
            {
              "location": "online.harbor-financial.example",
              "exposure": "internet",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2027-02-10T00:00:00Z"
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
              "location": "payments.harbor-financial.example",
              "exposure": "internet",
              "tls": "1.3",
              "key": {
                "algorithm": "ECDSA",
                "bits": 256,
                "expiresAt": "2027-05-01T00:00:00Z"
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
              "location": "batch.harbor-financial.example",
              "exposure": "internal",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2026-12-18T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3",
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal",
                "Renew the certificate; it expires in 19 days"
              ]
            }
          ]
        }
      },
      "sbom": {
        "components": [
          {
            "name": "express",
            "version": "4.17.1",
            "purl": "pkg:npm/express@4.17.1",
            "supplier": "OpenJS Foundation",
            "exposure": "internet",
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
            "name": "jsonwebtoken",
            "version": "8.5.1",
            "purl": "pkg:npm/jsonwebtoken@8.5.1",
            "supplier": "Auth0 maintainers",
            "exposure": "internet",
            "license": "MIT"
          },
          {
            "name": "pg",
            "version": "8.11.3",
            "purl": "pkg:npm/pg@8.11.3",
            "supplier": "node-postgres contributors",
            "exposure": "internal",
            "license": "MIT"
          }
        ]
      },
      "cbom": {
        "cryptoAssets": [
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "online.harbor-financial.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2027-02-10T00:00:00Z",
            "location": "online.harbor-financial.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "online.harbor-financial.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-128-CBC",
            "location": "online.harbor-financial.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "payments.harbor-financial.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "ECDSA",
            "keyBits": 256,
            "expiresAt": "2027-05-01T00:00:00Z",
            "location": "payments.harbor-financial.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "payments.harbor-financial.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "batch.harbor-financial.example",
            "exposure": "internal"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2026-12-18T00:00:00Z",
            "location": "batch.harbor-financial.example",
            "exposure": "internal"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "batch.harbor-financial.example",
            "exposure": "internal"
          }
        ]
      }
    },
    {
      "assessment": {
        "companyId": "pc-004",
        "name": "Lumen Retail",
        "sector": "Retail",
        "generatedAt": "2026-11-29T00:00:00.000Z",
        "scores": {
          "software": 33,
          "crypto": 7.7,
          "overall": 22,
          "band": "low"
        },
        "actions": [
          {
            "id": "sw-vuln:pkg:npm/axios@0.21.1",
            "area": "software",
            "title": "axios 0.21.1 has 1 known vulnerability",
            "action": "Upgrade axios to 0.21.4",
            "effort": "low",
            "scoreReduction": 14.6,
            "priority": 14.6
          },
          {
            "id": "sw-vuln:pkg:npm/lodash@4.17.20",
            "area": "software",
            "title": "lodash 4.17.20 has 1 known vulnerability",
            "action": "Upgrade lodash to 4.17.21",
            "effort": "low",
            "scoreReduction": 2.5,
            "priority": 2.5
          },
          {
            "id": "cr-pqc:shop.lumen-retail.example",
            "area": "crypto",
            "title": "ECDSA key at shop.lumen-retail.example is vulnerable to future quantum attacks",
            "action": "Add shop.lumen-retail.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 1.7,
            "priority": 0.6
          },
          {
            "id": "cr-pqc:checkout.lumen-retail.example",
            "area": "crypto",
            "title": "ECDSA key at checkout.lumen-retail.example is vulnerable to future quantum attacks",
            "action": "Add checkout.lumen-retail.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 1.7,
            "priority": 0.6
          }
        ],
        "vulnerablePurls": [
          "pkg:npm/axios@0.21.1"
        ],
        "dependencies": {
          "total": 4,
          "clean": 2,
          "fixable": 2,
          "noFixPath": 0,
          "eol": 0,
          "readyPct": 50
        },
        "vendors": [
          {
            "vendor": "Matt Zabriskie and contributors",
            "components": [
              "axios@0.21.1"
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
            "vendor": "OpenJS Foundation",
            "components": [
              "express@4.18.2",
              "lodash@4.17.20"
            ],
            "componentCount": 2,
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
            "vendor": "Stripe, Inc.",
            "components": [
              "stripe@12.0.0"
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
          "endpointCount": 2,
          "ready": 2,
          "partial": 0,
          "remediate": 0,
          "readyPct": 100,
          "pqcPlanned": 2,
          "endpoints": [
            {
              "location": "shop.lumen-retail.example",
              "exposure": "internet",
              "tls": "1.3",
              "key": {
                "algorithm": "ECDSA",
                "bits": 256,
                "expiresAt": "2027-08-01T00:00:00Z"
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
              "location": "checkout.lumen-retail.example",
              "exposure": "internet",
              "tls": "1.3",
              "key": {
                "algorithm": "ECDSA",
                "bits": 256,
                "expiresAt": "2027-08-01T00:00:00Z"
              },
              "ciphers": [
                "AES-256-GCM"
              ],
              "readiness": "ready",
              "steps": [
                "Plan a hybrid post-quantum key exchange (ML-KEM, FIPS 203) once the endpoint's TLS stack supports it"
              ]
            }
          ]
        }
      },
      "sbom": {
        "components": [
          {
            "name": "express",
            "version": "4.18.2",
            "purl": "pkg:npm/express@4.18.2",
            "supplier": "OpenJS Foundation",
            "exposure": "internet",
            "license": "MIT"
          },
          {
            "name": "lodash",
            "version": "4.17.20",
            "purl": "pkg:npm/lodash@4.17.20",
            "supplier": "OpenJS Foundation",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "axios",
            "version": "0.21.1",
            "purl": "pkg:npm/axios@0.21.1",
            "supplier": "Matt Zabriskie and contributors",
            "exposure": "internet",
            "license": "MIT"
          },
          {
            "name": "stripe",
            "version": "12.0.0",
            "purl": "pkg:npm/stripe@12.0.0",
            "supplier": "Stripe, Inc.",
            "exposure": "internal",
            "license": "MIT"
          }
        ]
      },
      "cbom": {
        "cryptoAssets": [
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "shop.lumen-retail.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "ECDSA",
            "keyBits": 256,
            "expiresAt": "2027-08-01T00:00:00Z",
            "location": "shop.lumen-retail.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "shop.lumen-retail.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.3",
            "location": "checkout.lumen-retail.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "ECDSA",
            "keyBits": 256,
            "expiresAt": "2027-08-01T00:00:00Z",
            "location": "checkout.lumen-retail.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "checkout.lumen-retail.example",
            "exposure": "internet"
          }
        ]
      }
    },
    {
      "assessment": {
        "companyId": "pc-002",
        "name": "Northwind Logistics",
        "sector": "Logistics",
        "generatedAt": "2026-11-29T00:00:00.000Z",
        "scores": {
          "software": 4.6,
          "crypto": 14.8,
          "overall": 9,
          "band": "low"
        },
        "actions": [
          {
            "id": "cr-expiring:ops.northwind-logistics.example",
            "area": "crypto",
            "title": "Certificate at ops.northwind-logistics.example expires in 21 days",
            "action": "Renew the certificate at ops.northwind-logistics.example before it expires",
            "effort": "low",
            "scoreReduction": 4,
            "priority": 4
          },
          {
            "id": "sw-supplier:pkg:npm/%40northwind/tracking-sdk@1.4.2",
            "area": "software",
            "title": "No supplier recorded for @northwind/tracking-sdk",
            "action": "Confirm who supplies @northwind/tracking-sdk",
            "effort": "low",
            "scoreReduction": 1.8,
            "priority": 1.8
          },
          {
            "id": "sw-vuln:pkg:npm/fastify@4.26.0",
            "area": "software",
            "title": "fastify 4.26.0 has 1 known vulnerability",
            "action": "Upgrade fastify to 4.28.0",
            "effort": "low",
            "scoreReduction": 0.7,
            "priority": 0.7
          },
          {
            "id": "cr-pqc:track.northwind-logistics.example",
            "area": "crypto",
            "title": "RSA key at track.northwind-logistics.example is vulnerable to future quantum attacks",
            "action": "Add track.northwind-logistics.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 1.6,
            "priority": 0.5
          },
          {
            "id": "cr-pqc:ops.northwind-logistics.example",
            "area": "crypto",
            "title": "RSA key at ops.northwind-logistics.example is vulnerable to future quantum attacks",
            "action": "Add ops.northwind-logistics.example to the post-quantum migration plan",
            "effort": "high",
            "scoreReduction": 0.8,
            "priority": 0.3
          }
        ],
        "vulnerablePurls": [],
        "dependencies": {
          "total": 3,
          "clean": 2,
          "fixable": 1,
          "noFixPath": 0,
          "eol": 0,
          "readyPct": 67
        },
        "vendors": [
          {
            "vendor": "Fastify maintainers",
            "components": [
              "fastify@4.26.0"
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
            "vendor": "node-postgres contributors",
            "components": [
              "pg@8.11.3"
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
            "vendor": "Unknown supplier",
            "components": [
              "@northwind/tracking-sdk@1.4.2"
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
          "endpointCount": 2,
          "ready": 1,
          "partial": 1,
          "remediate": 0,
          "readyPct": 50,
          "pqcPlanned": 2,
          "endpoints": [
            {
              "location": "track.northwind-logistics.example",
              "exposure": "internet",
              "tls": "1.3",
              "key": {
                "algorithm": "RSA",
                "bits": 4096,
                "expiresAt": "2027-03-15T00:00:00Z"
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
              "location": "ops.northwind-logistics.example",
              "exposure": "internal",
              "tls": "1.2",
              "key": {
                "algorithm": "RSA",
                "bits": 2048,
                "expiresAt": "2026-12-20T00:00:00Z"
              },
              "ciphers": [
                "AES-128-CBC"
              ],
              "readiness": "partial",
              "steps": [
                "Enable TLS 1.3 next to TLS 1.2, then retire 1.2 once clients support 1.3",
                "Move to an RSA 3072-bit or ECDSA P-256 key at the next renewal",
                "Renew the certificate; it expires in 21 days",
                "Replace CBC-mode ciphers with AES-GCM or ChaCha20-Poly1305"
              ]
            }
          ]
        }
      },
      "sbom": {
        "components": [
          {
            "name": "fastify",
            "version": "4.26.0",
            "purl": "pkg:npm/fastify@4.26.0",
            "supplier": "Fastify maintainers",
            "exposure": "internet",
            "license": "MIT"
          },
          {
            "name": "pg",
            "version": "8.11.3",
            "purl": "pkg:npm/pg@8.11.3",
            "supplier": "node-postgres contributors",
            "exposure": "internal",
            "license": "MIT"
          },
          {
            "name": "@northwind/tracking-sdk",
            "version": "1.4.2",
            "purl": "pkg:npm/%40northwind/tracking-sdk@1.4.2",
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
            "location": "track.northwind-logistics.example",
            "exposure": "internet"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 4096,
            "expiresAt": "2027-03-15T00:00:00Z",
            "location": "track.northwind-logistics.example",
            "exposure": "internet"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-256-GCM",
            "location": "track.northwind-logistics.example",
            "exposure": "internet"
          },
          {
            "kind": "protocol",
            "algorithm": "TLS",
            "version": "1.2",
            "location": "ops.northwind-logistics.example",
            "exposure": "internal"
          },
          {
            "kind": "certificate",
            "algorithm": "RSA",
            "keyBits": 2048,
            "expiresAt": "2026-12-20T00:00:00Z",
            "location": "ops.northwind-logistics.example",
            "exposure": "internal"
          },
          {
            "kind": "cipher",
            "algorithm": "AES-128-CBC",
            "location": "ops.northwind-logistics.example",
            "exposure": "internal"
          }
        ]
      }
    }
  ]
};
