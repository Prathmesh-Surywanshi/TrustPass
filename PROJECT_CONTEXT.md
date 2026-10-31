# PROJECT_CONTEXT.md — TrustPass Source of Truth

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
| **Identity Standard** | `did:key` (Ed25519 multicodec + base58btc) | `backend/crypto/keys.js` — Self-sovereign DID generation |
| **Keystore** | AES-256-GCM encrypted local JSON Store (`keystore.json`, git-ignored) | `backend/db/keystore.js` — Signing keys and access-token hashes |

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
- **Keystore Isolation:** AES-256-GCM encrypted `keystore.json`; production keys are derived from `KEYSTORE_MASTER_KEY`, and development creates an ignored local master-key file.
- **Identity Access:** One-time bearer tokens protect issuer issuance/revocation and holder wallet/deletion operations. Token hashes stay in the encrypted keystore.
- **Backend REST API:** Fully functional endpoints for `/api/issuer/*`, `/api/holder/*`, and `/api/verifier/*`.
- **Frontend Dashboard:** Fully wired React frontend consuming backend APIs with live status badges.

### Mocked / Simplified Aspects:
- **Credential Hash Versioning:** New credentials use recursive canonical JSON hashing (`hashVersion: 2`). Unversioned historical credentials retain the original top-level serialization for compatibility.
- **Network Peers:** GunDB accepts comma-separated peer URLs from `GUN_PEERS`; production startup requires HTTPS peer URLs.

---

## 6. Remaining Scope Before Production

| Gap / Area | Current State | Target State / Proposed Fix |
|---|---|---|
| **Identity governance** | Bearer tokens protect issuer and holder operations, but registration is open and identity claims are not reviewed. | Add account lifecycle and issuer/holder verification appropriate to the deployment. |
| **Key management** | Encrypted local keystore, per-identity bearer token rotation, and production master key via environment. | Use managed secret storage and validate backup, recovery, and master-key rotation procedures. |
| **GunDB operations** | Configurable outgoing peer URLs; read operations still use bounded timeouts. | Deploy and monitor peer health, replication, backups, and recovery. |
| **Schema validation** | Built-in checks for marksheet and degree; other types accept generic objects. | Adopt published JSON Schemas and version them with credential types. |
| **Operational verification** | Backend syntax check and frontend production build are available. | Add automated API and browser integration coverage in CI. |
