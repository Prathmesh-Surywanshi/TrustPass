# TrustPass — Complete Implementation Guide

**Decentralized DID-VC Based Automated Credential Verification and Enrollment System (Without Blockchain)**

> **Current implementation note:** The project now uses role-based sign-in and protected API routes. The original Section 6 code snippets are historical scaffolding and must not be copied as current security guidance. See Sections 7–9 and **Current Security Setup** for the current behavior.

This document is the single source of truth for the team. It explains exactly what to build, in what order, with what tools, and why — from an empty folder to a working demo.

---

## 1. What We Are Actually Building

A web system with three roles:

- **Issuer** — any organization (we'll demo with a college) that creates and digitally signs a credential (e.g., a marksheet) for a person.
- **Holder** — the person who owns the credential (e.g., a student).
- **Verifier** — anyone who checks the credential (e.g., a placement company), applying their own rule (e.g., "PCM ≥ 85").

The system proves authenticity and applies the rule **automatically, in milliseconds**, using cryptography — no blockchain, no manual document checking, no phone calls to the issuer.

The engine is **generic**: the credential can hold any fields, and the verifier can check any rule. We demo it with student marksheets, but nothing is hardcoded to that use case.

---

## 2. Final Tech Stack (Locked — Do Not Deviate Mid-Project)

| Layer | Tool | Install Command |
|---|---|---|
| Frontend | React.js (Vite) | `npm create vite@latest frontend -- --template react` |
| Backend | Node.js + Express | `npm install express cors dotenv` |
| Decentralized Database | GunDB | `npm install gun` |
| Cryptography | Node's built-in `crypto` module | (no install needed) |
| Identity | `did:key` — self-generated, no registry | (built with `crypto`) |
| Credential Format | JSON (W3C VC-style structure) | — |
| Dev Tools | Git, GitHub, Postman, VS Code | — |

**Why each of these, in one line each (for your report/viva):**
- **React** — component-based UI, fastest to build 3 dashboards (Issuer/Holder/Verifier).
- **Node + Express** — same language as frontend, simple REST API, huge crypto/GunDB ecosystem.
- **GunDB** — real peer-to-peer, open-source, decentralized database; explicitly NOT blockchain (no mining, no gas fees, no consensus voting) — this is the core proof point of your comparison study.
- **Node crypto module** — industry-standard, no external dependency risk, supports SHA-256 hashing and RSA/Ed25519 signing out of the box.
- **did:key** — simplest DID method; the DID is derived directly from a public key, requiring no external registry or server lookup.

---

## 3. Project Folder Structure

```
trustpass/
├── backend/
│   ├── server.js                 # Express app entry point
│   ├── db/
│   │   └── gunSetup.js           # GunDB initialization
│   ├── crypto/
│   │   ├── keys.js               # Generate DID + key pairs
│   │   ├── hash.js               # SHA-256 hashing
│   │   └── sign.js               # Sign & verify signatures
│   ├── routes/
│   │   ├── issuer.routes.js      # Issuer endpoints
│   │   ├── holder.routes.js      # Holder endpoints
│   │   └── verifier.routes.js    # Verifier endpoints
│   ├── controllers/
│   │   ├── issuer.controller.js
│   │   ├── holder.controller.js
│   │   └── verifier.controller.js
│   ├── .env
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── IssuerDashboard.jsx
│   │   │   ├── HolderDashboard.jsx
│   │   │   └── VerifierDashboard.jsx
│   │   ├── components/
│   │   ├── api/
│   │   │   └── apiClient.js
│   │   └── App.jsx
│   └── package.json
│
├── docs/
│   ├── architecture-diagram.png
│   ├── db-schema.md
│   └── comparison-report.md
│
└── README.md
```

Everyone on the team should clone this exact structure so file paths in each other's code don't break.

---

## 4. Database Design (GunDB Collections)

GunDB stores data as key-value "nodes." Think of each collection below as a folder of records.

### 4.1 `issuers`
```
issuers/{issuerId} = {
  issuerId: "ISSUER-001",
  name: "ABC College",
  issuerDID: "did:key:z6Mkf...abc",
  publicKey: "04a3f5c9...",
  createdAt: "2026-08-01T10:00:00Z"
}
```
Private key for an issuer is **never** stored in GunDB (which is meant to sync/replicate). It stays only in a local encrypted keystore file on the issuer's own machine/session (explained in Section 6.2).

### 4.2 `holders`
```
holders/{holderId} = {
  holderId: "HOLDER-001",
  name: "Rahul Sharma",
  holderDID: "did:key:z6Mkr...xyz",
  publicKey: "04b7e2a1...",
  createdAt: "2026-08-01T10:05:00Z"
}
```

### 4.3 `credentials`
```
credentials/{credentialId} = {
  credentialId: "CRED-00123",
  issuerId: "ISSUER-001",
  holderId: "HOLDER-001",
  schemaType: "marksheet",          // generic label, not hardcoded logic
  data: { "name": "Rahul", "PCM": 89, "issuedAt": "2026-08-11" },
  dataHash: "9f8a3c2e1b7d4f6a...",
  signature: "MEUCIQCx7f2a...",
  status: "active"                  // or "revoked"
}
```

### 4.4 `transactions` (the transparency log)
```
transactions/{transactionId} = {
  transactionId: "TXN-000456",
  credentialId: "CRED-00123",
  verifierName: "XYZ Company",
  ruleApplied: "PCM >= 85",
  signatureValid: true,
  result: "eligible",               // or "not_eligible"
  checkedAt: "2026-08-11T11:30:00Z"
}
```

Every verification attempt is written here — pass or fail — so nothing is hidden.

---

## 5. Build Order (Follow This Sequence — Don't Skip Ahead)

1. **Backend skeleton** — Express server running, GunDB connected.
2. **Crypto module** — key generation, hashing, signing, verifying (test with plain scripts first, no UI needed yet).
3. **Issuer API** — register issuer, issue a credential.
4. **Holder API** — register holder, view own credentials.
5. **Verifier API** — fetch credential, verify, apply rule, log transaction.
6. **Frontend: Issuer Dashboard** — form to issue a credential.
7. **Frontend: Holder Dashboard** — list of owned credentials.
8. **Frontend: Verifier Dashboard** — enter rule, check a credential, see result.
9. **End-to-end test** — issue → hold → verify → log, using the student/PCM example.
10. **Polish + report writing** — screenshots, comparison table, final docs.

Assign these as 4 milestones across your 4 team members (see Section 10).

---

## 6. Backend Implementation — Step by Step

### 6.1 Server Setup

```js
// backend/server.js
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const issuerRoutes = require('./routes/issuer.routes');
const holderRoutes = require('./routes/holder.routes');
const verifierRoutes = require('./routes/verifier.routes');

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api/issuer', issuerRoutes);
app.use('/api/holder', holderRoutes);
app.use('/api/verifier', verifierRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`TrustPass backend running on port ${PORT}`));
```

### 6.2 Key Generation & DID Creation

```js
// backend/crypto/keys.js
const crypto = require('crypto');

function generateKeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const pubKeyDER = publicKey.export({ type: 'spki', format: 'der' });
  const did = 'did:key:z' + pubKeyDER.toString('hex').slice(0, 40); // simplified did:key encoding
  return {
    did,
    publicKey: publicKey.export({ type: 'spki', format: 'pem' }),
    privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }), // keep this local & secret
  };
}

module.exports = { generateKeyPair };
```

> The snippet above illustrates the original prototype. New profiles encode the complete Ed25519 public key with the Ed25519 multicodec prefix and base58btc. Previously registered profiles keep their saved identifiers. See [the current implementation](backend/crypto/keys.js).

**Private key handling rule for the whole team:** private keys are generated once per issuer/holder and stored in a local `keystore.json` file on the backend server (or encrypted in browser storage for a more advanced version) — **never** pushed to GunDB or GitHub. Add `keystore.json` to `.gitignore` immediately.

### 6.3 Hashing

```js
// backend/crypto/hash.js
const crypto = require('crypto');

function hashData(dataObject) {
  const json = JSON.stringify(dataObject);
  return crypto.createHash('sha256').update(json).digest('hex');
}

module.exports = { hashData };
```

### 6.4 Signing & Verifying

```js
// backend/crypto/sign.js
const crypto = require('crypto');

function signHash(hashHex, privateKeyPem) {
  const sign = crypto.sign(null, Buffer.from(hashHex), privateKeyPem);
  return sign.toString('base64');
}

function verifySignature(hashHex, signatureBase64, publicKeyPem) {
  return crypto.verify(
    null,
    Buffer.from(hashHex),
    publicKeyPem,
    Buffer.from(signatureBase64, 'base64')
  );
}

module.exports = { signHash, verifySignature };
```

### 6.5 GunDB Setup

```js
// backend/db/gunSetup.js
const Gun = require('gun');
const http = require('http');

const server = http.createServer().listen(8765);
const gun = Gun({ web: server });

module.exports = gun;
```

Every controller imports this single `gun` instance to read/write.

### 6.6 Issuer Controller (Issue a Credential)

```js
// backend/controllers/issuer.controller.js
const gun = require('../db/gunSetup');
const { hashData } = require('../crypto/hash');
const { signHash } = require('../crypto/sign');
const { v4: uuidv4 } = require('uuid');

async function issueCredential(req, res) {
  const { issuerId, holderId, schemaType, data, issuerPrivateKey } = req.body;

  const credentialId = 'CRED-' + uuidv4().slice(0, 8).toUpperCase();
  const dataHash = hashData(data);
  const signature = signHash(dataHash, issuerPrivateKey);

  const credential = {
    credentialId,
    issuerId,
    holderId,
    schemaType,
    data,
    dataHash,
    signature,
    status: 'active',
  };

  gun.get('credentials').get(credentialId).put(credential);

  res.json({ success: true, credentialId, credential });
}

module.exports = { issueCredential };
```

### 6.7 Verifier Controller (Verify + Apply Rule + Log)

```js
// backend/controllers/verifier.controller.js
const gun = require('../db/gunSetup');
const { hashData } = require('../crypto/hash');
const { verifySignature } = require('../crypto/sign');
const { v4: uuidv4 } = require('uuid');

async function verifyCredential(req, res) {
  const { credentialId, verifierName, ruleField, ruleOperator, ruleValue } = req.body;

  gun.get('credentials').get(credentialId).once(async (credential) => {
    gun.get('issuers').get(credential.issuerId).once((issuer) => {
      const recomputedHash = hashData(credential.data);
      const tampered = recomputedHash !== credential.dataHash;
      const sigValid = !tampered && verifySignature(credential.dataHash, credential.signature, issuer.publicKey);

      let result = 'not_eligible';
      if (sigValid) {
        const actual = credential.data[ruleField];
        if (ruleOperator === '>=' && actual >= ruleValue) result = 'eligible';
        if (ruleOperator === '==' && actual === ruleValue) result = 'eligible';
        // extend with more operators as needed
      }

      const transactionId = 'TXN-' + uuidv4().slice(0, 8).toUpperCase();
      const transaction = {
        transactionId,
        credentialId,
        verifierName,
        ruleApplied: `${ruleField} ${ruleOperator} ${ruleValue}`,
        signatureValid: sigValid,
        result,
        checkedAt: new Date().toISOString(),
      };

      gun.get('transactions').get(transactionId).put(transaction);

      res.json({ success: true, transaction });
    });
  });
}

module.exports = { verifyCredential };
```

This one function is the **heart of the whole project** — make sure every team member understands this flow before moving to frontend work.

---

## 7. API Endpoints and Access

Authentication uses an HTTP-only, same-site session cookie. Every state-changing request must also include the application request header. API role checks are enforced on the server.

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` | Public; Holder signup is open; Issuer and Verifier signup require invite codes |
| POST | `/api/auth/login` | Public; email, password, and selected role must match |
| GET | `/api/auth/me` | Signed-in account |
| POST | `/api/auth/logout` | Signed-in account |
| POST | `/api/issuer/register`, `/issue`, `/revoke` | Issuer; actions limited to the linked issuer profile |
| GET | `/api/issuer/list` | Public issuer directory fields only |
| GET | `/api/issuer/profile`, `/api/issuer/credentials` | Linked issuer profile, group ID, and the issuer’s credential history |
| POST | `/api/verifier/verify-group` | Verifier-only aggregate rule check for an issuer group |
| GET | `/api/verifier/credentials/:credentialId/fields` | Verifier-only list of selectable claim names |
| POST | `/api/holder/register` | Holder; one profile linked to the signed-in account |
| GET | `/api/holder/:holderId/credentials` | Holder; only the account's linked holder ID |
| DELETE | `/api/holder/credential/:credentialId` | Holder; only credentials owned by that account |
| POST | `/api/verifier/verify` | Verifier; returns only the selected claim |
| GET | `/api/verifier/transactions/:credentialId` | Verifier; only that account's own verification history |
| GET | `/api/audit/mine` | Signed-in account; only that account's activity |
| POST | `/api/holder/tamper-demo` | Development only, only when explicitly enabled, Verifier role |

The database dump endpoint is not part of the HTTP API. Do not expose GunDB peer storage to a public network without adding peer authentication and a deployment security review.

---

## 8. Frontend Implementation

The existing dashboard styling is retained. Users sign in once, then see only the workspace for their role. Direct URL access is checked in both the frontend and backend.

### 8.1 Issuer Dashboard
- Issuer accounts require an invitation code.
- The signed-in account creates and is permanently linked to one issuer identity.
- Issuers can issue credentials and revoke only credentials from their linked issuer identity.

### 8.2 Holder Dashboard
- A Holder account creates and is linked to one Holder identity.
- The wallet lists only credentials for that account; the user can copy a credential ID to share it.
- Credential deletion is restricted to the owning Holder account.

### 8.3 Verifier Dashboard
- Verifier accounts require an invitation code.
- The verifier enters a credential ID, selects one claim and rule, and receives the result for that claim.
- Verification history and account activity are private to the signed-in verifier.

---

## 9. End-to-End Demo Script

1. Create a Holder account, sign in, and register the Holder identity.
2. Create an Issuer account with its invitation code, sign in, and register the Issuer identity.
3. Issue a credential to the Holder ID and save the credential ID to share.
4. Create a Verifier account with its invitation code and sign in.
5. Verify the credential with a rule such as `PCM >= 85`. Only the selected claim should be returned to the Verifier.
6. Use the issuer’s **Issued credentials** table to select a record for revocation. Refresh the holder wallet and verify again to see the updated status.
7. Search issuer history and wallet by ID and filter by schema or status. In the verifier ledger, filter by result or target. In My Activity, filter by action. In the issuer directory, search by name, ID or DID and change the sort order.

### Run the checks

Run `npm ci` in both `backend` and `frontend` first. Run `npm test` in `backend` for API and cryptography tests. In `frontend`, run `npx playwright install chromium` once and then `npm run test:e2e` for the production-build browser workflow. Set `TRUSTPASS_BROWSER_CHANNEL=chrome` to use an installed Chrome. The browser test uses temporary storage and its own local server.

---

## 10. Suggested Task Split (4 Members)

| Member | Owns |
|---|---|
| Member 1 | Backend core: server setup, GunDB integration, crypto module (Sections 6.1–6.5) |
| Member 2 | Backend controllers + routes: issuer/holder/verifier logic (Sections 6.6–6.7, Section 7) |
| Member 3 | Frontend: Issuer + Holder dashboards (Section 8.1–8.2) |
| Member 4 | Frontend: Verifier dashboard + transaction history + end-to-end testing (Section 8.3–9) |

Everyone contributes to the report/comparison study regardless of code role.

---

## 11. What to Screenshot for the Report

- Issuer Dashboard after issuing a credential (showing hash + signature)
- Holder Dashboard showing owned credentials
- Verifier Dashboard: one "Eligible" result, one "Not Eligible" result
- Transaction history table (proves the audit trail)
- Postman screenshots of raw JSON responses (proves the credential structure matches W3C VC style)

---

## 12. Security Rules for Contributors

- Never commit `.env`, local account data, GunDB data, or keystore files.
- Never accept a role, account ID, issuer ID, or holder ID from the browser as proof of authorization; check the signed-in account and ownership on the backend.
- Never send private signing keys to the browser or put them in API requests.
- Do not make the demo tampering route available in production.
- Treat the audit history as private per-account activity, not a global view of holder data.

## 13. Before a Real Deployment

The current account and session stores are designed for a local classroom demo. Before a public deployment, replace them with a shared transactional account database and shared session store, add email verification and account recovery, configure secret management and backups, review GunDB peer access, and complete an independent security review. Previously committed secrets or database records must be rotated or treated as exposed; deleting them from the current branch does not erase Git history.

## Current Security Setup

1. Copy `backend/.env.example` to `backend/.env` and set separate random values for the Issuer and Verifier invitation codes. Keep `.env` local; it is ignored by Git.
2. For local development, the backend creates ignored local encryption keys automatically. For deployment, set `TRUSTPASS_KEYSTORE_KEY` and `TRUSTPASS_DATA_KEY` to separate cryptographically random 32-byte values encoded as 64 hex characters. Store them in the deployment secret manager.
3. Set `TRUSTPASS_ALLOWED_ORIGINS` to the exact frontend origins. Production also requires the encryption keys.
4. Run the backend and frontend, create the three role accounts, and follow the demo sequence above.
5. Verifiers can open Demo Test Lab from their workspace to test a marksheet and review edge cases. Keep `ENABLE_DEMO_TAMPERING=false` except in an isolated development demo. The matching frontend option enables the data-changing controls in that demo.

Passwords are stored as scrypt hashes; sessions use HTTP-only, SameSite cookies; private signing keys and credential claims are encrypted before local persistence. Credential signatures cover both the claims and the credential identity metadata, and revocation records carry an issuer signature. Role and ownership checks run on the API. Each account can read only its own activity history.

This remains a classroom prototype: account records use a local JSON store and sessions are held in process memory. Use a shared transactional account database and shared session store, verified email and account recovery, key backup/rotation procedures, and a deployment review before using real personal data or running multiple backend instances. Previously committed `.env`, signing keys, or database files remain present in Git history; rotate any real secrets and do not reuse old demo identities.
