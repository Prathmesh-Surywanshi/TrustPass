# PROJECT_CONTEXT.md — TrustPass Source of Truth

> **Current status update:** This document contains older architecture notes that assume unauthenticated dashboards and a global audit ledger. The current code on `codex/role-based-security` uses signed-in role-specific workspaces, server-side ownership checks, encrypted local persistence, and per-account activity. The update at the end supersedes older status claims.

**Project Name:** TrustPass  
**Domain:** Decentralized Verifiable Credentials (VC) & Decentralized Identifiers (DID) without Blockchain  
**Target Goal:** Automated, sub-10ms, zero-gas-fee credential verification and enrollment engine.

---

## 1. Executive Summary & Vision

TrustPass eliminates manual, slow (2-3 week) document verification and high-cost blockchain infrastructure by combining W3C-style Verifiable Credentials, `did:key` self-sovereign identifiers, Ed25519 digital signatures, SHA-256 data hashing, and GunDB peer-to-peer graph storage.

### The 3 Core Roles:
1. **Issuer (e.g. University/College):** Registers an identity (`did:key`), generates an Ed25519 keypair, signs credential claims, and writes the VC to GunDB.
2. **Holder (e.g. Student):** Owns the VC in a local wallet and shares the unique Credential ID with verifiers.
3. **Verifier (e.g. Employer/Placement Company):** Fetches the VC and Issuer public key from GunDB, verifies digital signatures & data integrity, evaluates dynamic business rules (e.g. `PCM >= 85`), and records transparent audit logs in GunDB.

---

## 2. Architecture & Tech Stack

| Layer | Technology | Primary File / Responsibility |
|---|---|---|
| **Frontend UI** | React.js (Vite, React Router v6, Lucide Icons) | `frontend/src/` — Dashboards for Issuer, Holder, Verifier, Audit |
| **Backend API** | Node.js + Express (Port 5000) | `backend/server.js` — REST controllers and routes |
| **Decentralized Database** | GunDB (Port 8765, P2P Graph DB) | `backend/db/gunSetup.js` — Peer storage in `backend/radata` |
| **Cryptography** | Node `crypto` Module (Ed25519 & SHA-256) | `backend/crypto/` — Key generation, hashing, sign & verify |
| **Identity Standard** | `did:key` (Hex-DER simplified encoding) | `backend/crypto/keys.js` — Self-sovereign DID generation |
| **Keystore** | Local JSON Store (`keystore.json`, git-ignored) | `backend/db/keystore.js` — Private key isolation |

---

## 3. Directory Structure

```
TrustPass/
├── backend/
│   ├── controllers/
│   │   ├── holder.controller.js      # Register holder, query wallet credentials
│   │   ├── issuer.controller.js      # Register issuer, issue signed VC credentials
│   │   └── verifier.controller.js    # Verify signature/hash, evaluate rules, log audit
│   ├── crypto/
│   │   ├── hash.js                   # SHA-256 canonical JSON string hashing
│   │   ├── keys.js                   # Ed25519 keypair & did:key generation
│   │   └── sign.js                   # crypto.sign and crypto.verify wrappers
│   ├── db/
│   │   ├── gunSetup.js               # GunDB HTTP server & P2P graph helpers
│   │   └── keystore.js               # Local disk private key keystore
│   ├── routes/
│   │   ├── holder.routes.js          # /api/holder/*
│   │   ├── issuer.routes.js          # /api/issuer/*
│   │   └── verifier.routes.js        # /api/verifier/*
│   ├── .env                          # PORT=5000, GUN_PORT=8765
│   ├── dump-db.js                    # CLI database dump utility
│   ├── server.js                     # Express app entry point & /api/db-dump
│   └── test-backend.js               # Crypto integration unit test script
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   │   └── apiClient.js          # Axios API client wrapper targeting /api
│   │   ├── components/
│   │   │   └── Navbar.jsx            # Top tab navigation bar
│   │   ├── pages/
│   │   │   ├── AuditLedgerPage.jsx   # Global transaction audit trail & metrics
│   │   │   ├── HolderDashboard.jsx   # Holder identity registration & wallet view
│   │   │   ├── IssuerDashboard.jsx   # Issuer identity registration & VC creation
│   │   │   └── VerifierDashboard.jsx # Rule builder, verification result & history
│   │   ├── App.jsx                   # React Router route definitions
│   │   ├── index.css                 # Glassmorphic CSS styling system
│   │   └── main.jsx                  # React application entry point
│   ├── package.json
│   └── vite.config.js                # Vite dev server & proxy setup
│
├── docs/
│   ├── db-schema.md                  # GunDB node collection schema documentation
│   └── comparison-report.md          # Technical analysis (Blockchain vs. Non-Blockchain)
│
├── IMPLEMENTATION_PLAN.md            # Detailed build order & API contracts
├── PROJECT_CONTEXT.md                # Standalone source of truth context file
└── README.md                         # Locked specification guide
```

---

## 4. Frontend Component & Page Audit

| Page / Component | Classification | Justification & Alignment with Specification |
|---|---|---|
| **`Navbar.jsx`** | **(a) Needed and matches spec** | Provides seamless navigation between Issuer, Holder, Verifier, and Audit views for viva and demo flows. |
| **`IssuerDashboard.jsx`** | **(a) Needed and matches spec** | Implements Section 8.1: Form fields for Holder ID, Schema Type, dynamic JSON payload builder, sample presets, and signature/hash visualization. |
| **`HolderDashboard.jsx`** | **(a) Needed and matches spec** | Implements Section 8.2: Identity registration, GunDB wallet lookup by Holder ID, credential card rendering, raw JSON modal, and copyable Credential ID. |
| **`VerifierDashboard.jsx`** | **(a) Needed and matches spec** | Implements Section 8.3: Credential ID input, Rule Engine Builder (Field, Operator, Threshold), instant cryptographic verification badges (Signature, Hash, Eligibility), and transaction history table. |
| **`AuditLedgerPage.jsx`** | **(b) Needed but needs refinement** | Enhances Section 8.3 by providing a dedicated global ledger view (`/audit`) with aggregate metrics (Total Verifications, Pass Rate, Valid Signatures) and query search. Serves as the primary transparency proof point. |

*No pages are classified as (c) flagged for removal.*

---

## 5. Current Implementation Status (Real vs. Mocked)

### Real Implementations (100% Functional):
- **Crypto Subsystem:** Native Node.js `crypto.generateKeyPairSync('ed25519')`, canonical SHA-256 hashing, `crypto.sign`, and `crypto.verify`.
- **Decentralized Storage:** Real GunDB instance running on port 8765 persisting graph nodes into `backend/radata/`.
- **Keystore Isolation:** Disk-backed `keystore.json` storing issuer and holder private keys locally without network leakage.
- **Backend REST API:** Fully functional endpoints for `/api/issuer/*`, `/api/holder/*`, and `/api/verifier/*`.
- **Frontend Dashboard:** Fully wired React frontend consuming backend APIs with live status badges.

### Mocked / Simplified Aspects:
- **`did:key` Encoding:** Uses a simplified hex DER slice (`did:key:z302a3...`) rather than full multicodec/multibase Base58 encoding. (Documented in Section 6.2 of `README.md` as acceptable for demo).
- **Network Peers:** GunDB is configured as a single local peer node; additional network peers can be attached via GunDB configuration.

---

## 6. Gap Analysis & Future Extensions

| Gap / Area | Current State | Target State / Proposed Fix |
|---|---|---|
| **Credential Revocation** | Schema contains `status: "active"`. | Add `POST /api/issuer/revoke` endpoint to set `status: "revoked"` and enforce status check in `verifier.controller.js`. |
| **GunDB Async Timeout** | Helper `getGunCollection` uses a 1.5s timeout buffer. | Replace fixed timer with event listener or indexed graph references for instant resolution on cold starts. |
| **Strict JSON Schema Validation** | Accepts arbitrary JSON payloads. | Optional schema validator (AJV or JSON Schema) to enforce required fields for `marksheet` or `degree` types. |
| **Error Handling UI** | Basic badge alerts in frontend. | Add Toast notifications and field-level form validation. |


## 7. Current Role-Based Security Implementation

- Accounts have one immutable role: `holder`, `issuer`, or `verifier`. Issuer and Verifier registration is invitation-gated.
- The browser uses an HTTP-only, SameSite session cookie. Role middleware and entity ownership are checked by the API; frontend guards are for navigation only.
- Holder reads/deletes are limited to the Holder identity linked to that account. Issuers can issue/revoke only with their linked issuer identity. Verifiers can check credentials and read only their own verification history.
- Credential data and private keys are encrypted at rest. Verification returns only the selected claim. Audit events are filtered by account.
- Credential signatures bind the claims to the issuer, holder, schema, credential ID, and issuance time; revocation records are issuer-signed.
- Database dump routes are removed. GunDB binds to localhost by default. Demo tampering requires an explicit development-only setting.
- UI styling remains based on the existing TrustPass component and color system.

### Known prototype limits

The account store is local JSON and sessions are in memory; there is no email verification, password recovery, MFA, admin approval workflow, or multi-instance session sharing. Do not use real personal data or expose a deployment publicly until those items and GunDB peer security are reviewed. Rotate any secrets or data that were committed in Git history.
