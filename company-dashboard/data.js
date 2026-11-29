window.TRANCHE_DATA = {
  "generatedAt": "2026-11-29T00:00:00.000Z",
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
        ]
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
        "vulnerablePurls": []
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
