# TrustPass — Complete Code Explanation

> **Your Role**: Architecture, Crypto Engine, DB Schema, Verification Logic, Testing Strategy

---

## 1. What Is TrustPass?

TrustPass is a **Decentralized Verifiable Credential (VC) Verification Engine** — built *without* blockchain. It lets universities issue digitally signed certificates, students hold them in a wallet, and employers verify them instantly — all using cryptography, not a central database.

**The 3 actors (the "Trust Triangle"):**

```mermaid
graph LR
    A["🏛️ Issuer<br/>(University)"] -->|Issues signed credential| B["🧑‍🎓 Holder<br/>(Student)"]
    B -->|Shares credential ID| C["🏢 Verifier<br/>(Employer)"]
    C -->|Checks signature + rules| A
```

- **Issuer** = University/College. Registers identity, generates cryptographic keys, issues signed credentials.
- **Holder** = Student. Receives credentials in a "wallet", can share the credential ID with anyone.
- **Verifier** = Employer/Company. Takes a credential ID, verifies the cryptographic signature, applies business rules (e.g., "PCM ≥ 85"), logs the result.

---

## 2. System Architecture (YOUR ROLE #1)

```mermaid
graph TB
    subgraph "Frontend (React + Vite, Port 3000)"
        LP[Landing Page]
        IP[Issuer Portal]
        HW[Holder Wallet]
        VE[Verifier Engine]
        AL[Audit Ledger]
        DT[Demo Test Lab]
        API[apiClient.js<br/>Axios HTTP calls]
    end
    
    subgraph "Backend (Express.js, Port 5000)"
        SRV[server.js<br/>Express Server]
        IR[issuer.routes.js]
        HR[holder.routes.js]
        VR[verifier.routes.js]
        IC[issuer.controller.js]
        HC[holder.controller.js]
        VC[verifier.controller.js]
    end

    subgraph "Crypto Engine (Node.js crypto)"
        KG[keys.js<br/>Ed25519 KeyPair]
        HH[hash.js<br/>SHA-256 Hashing]
        SG[sign.js<br/>Sign + Verify]
    end

    subgraph "Database Layer"
        GDB[GunDB P2P<br/>Port 8765]
        KS[keystore.json<br/>Private Keys]
    end

    LP & IP & HW & VE & AL & DT --> API
    API -->|HTTP via Vite proxy| SRV
    SRV --> IR & HR & VR
    IR --> IC
    HR --> HC
    VR --> VC
    IC & HC --> KG
    IC --> HH & SG
    VC --> HH & SG
    IC & HC & VC --> GDB
    IC & HC --> KS
```

### How the pieces connect:

| Layer | Technology | Port | Purpose |
|-------|-----------|------|---------|
| Frontend | React + Vite | 3000 | UI for all 3 actors + audit + demo tests |
| Backend | Express.js | 5000 | REST API server |
| GunDB Peer | GunDB P2P | 8765 | Decentralized data storage (graph database) |
| Proxy | Vite dev proxy | — | Routes `/api/*` from port 3000 → port 5000 |

The Vite config ([vite.config.js](file:///d:/DEV/TrustPass/frontend/vite.config.js)) proxies all `/api` calls to the backend — this is why the frontend can call `/api/issuer/register` and it reaches Express on port 5000.

---

## 3. The Crypto Engine (YOUR ROLE #2)

This is the **heart** of TrustPass. Three files, each doing one job:

### 3a. Key Generation — [keys.js](file:///d:/DEV/TrustPass/backend/crypto/keys.js)

```javascript
const crypto = require('crypto');

function generateKeyPair() {
  // Ed25519 = elliptic curve algorithm, considered more secure than RSA
  // generateKeyPairSync creates a PUBLIC + PRIVATE key pair
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  
  // Export public key in DER format (binary), then take first 40 hex chars as DID
  const pubKeyDER = publicKey.export({ type: 'spki', format: 'der' });
  const did = 'did:key:z' + pubKeyDER.toString('hex').slice(0, 40);
  
  return {
    did,         // Decentralized Identifier — like a username but cryptographic
    publicKey: publicKey.export({ type: 'spki', format: 'pem' }),   // shareable
    privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }), // SECRET
  };
}
```

**What is Ed25519?**
- It's an **elliptic-curve digital signature algorithm** (EdDSA family).
- Unlike RSA (which uses huge 2048-bit keys), Ed25519 uses 256-bit keys — much faster, equally secure.
- Node.js has it built-in via the `crypto` module — no extra library needed.

**What is a DID (Decentralized Identifier)?**
- Traditional IDs: username → stored in a central database (Google, Facebook own your identity).
- DID: `did:key:z302a300506...` → derived from your **public key**. No central authority controls it. Anyone can verify it by checking the math.

**How the key pair works:**
- **Private key**: Only the issuer keeps this. Used to **sign** data.
- **Public key**: Stored in GunDB, visible to everyone. Used to **verify** signatures.
- Think of it like: private key = your personal seal stamp, public key = everyone knows what your seal looks like.

### 3b. Hashing — [hash.js](file:///d:/DEV/TrustPass/backend/crypto/hash.js)

```javascript
function hashData(dataObject) {
  // Step 1: Sort the keys alphabetically to ensure consistent ordering
  const canonicalJson = JSON.stringify(dataObject, Object.keys(dataObject || {}).sort());
  
  // Step 2: Run SHA-256 hash on the JSON string
  return crypto.createHash('sha256').update(canonicalJson).digest('hex');
}
```

**What is SHA-256?**
- A **one-way function** that takes ANY input and produces a fixed 64-character hex string.
- Example: `{ name: "Rahul", PCM: 89 }` → `a3f2b8c1...` (64 chars)
- Even changing PCM from 89 to 90 produces a **completely different** hash. This is how we detect tampering.

**Why sort the keys?**
- `{ name: "Rahul", PCM: 89 }` and `{ PCM: 89, name: "Rahul" }` are the same data but different JSON strings.
- Sorting ensures both produce the **exact same hash** — this is called **canonical serialization**.

### 3c. Signing & Verification — [sign.js](file:///d:/DEV/TrustPass/backend/crypto/sign.js)

```javascript
// SIGNING: Issuer uses their PRIVATE key to sign the hash
function signHash(hashHex, privateKeyPem) {
  const sign = crypto.sign(null, Buffer.from(hashHex), privateKeyPem);
  return sign.toString('base64');  // base64 encoding for storage
}

// VERIFICATION: Anyone uses the issuer's PUBLIC key to verify
function verifySignature(hashHex, signatureBase64, publicKeyPem) {
  return crypto.verify(
    null,
    Buffer.from(hashHex),
    publicKeyPem,
    Buffer.from(signatureBase64, 'base64')
  );
  // Returns: true (valid) or false (tampered/wrong key)
}
```

**The complete crypto flow (what happens when a credential is issued):**

```
1. Issuer enters data: { name: "Rahul", PCM: 89 }
2. hash.js creates SHA-256 hash: "a3f2b8c1..."
3. sign.js signs that hash with issuer's PRIVATE key → produces signature
4. Everything stored: { data, dataHash, signature } → GunDB
```

**The complete crypto flow (what happens during verification):**

```
1. Verifier enters credential ID → fetches credential from GunDB
2. Re-compute SHA-256 hash of the stored data
3. Compare re-computed hash with stored hash
   → If different: DATA WAS TAMPERED (someone changed the marks!)
4. If hashes match: verify signature using issuer's PUBLIC key
   → If valid: the issuer really signed this (authenticity proven)
   → If invalid: signature was forged
```

---

## 4. DB Schema & Storage (YOUR ROLE #3)

### 4a. GunDB — [gunSetup.js](file:///d:/DEV/TrustPass/backend/db/gunSetup.js)

GunDB is a **peer-to-peer graph database**. Unlike MySQL/MongoDB (central server), GunDB syncs data between peers automatically.

```javascript
// Create an HTTP server on port 8765 — this IS the GunDB peer relay
const server = http.createServer().listen(GUN_PORT);
gunInstance = Gun({ web: server, file: 'radata' });
// 'radata' = the folder where GunDB persists data to disk
```

**Why GunDB instead of MongoDB?**
- **Decentralized**: No single point of failure. Data lives on multiple nodes.
- **GDPR compliant**: Unlike blockchain, data CAN be deleted (right-to-erasure).
- **Zero cost**: No gas fees, no transaction costs (unlike Ethereum).
- **P2P sync**: If you run multiple instances, they sync automatically via multicast.

**The 4 collections (our DB schema):**

```mermaid
erDiagram
    ISSUERS {
        string issuerId PK "e.g. ISSUER-001"
        string name "e.g. ABC College"
        string issuerDID "did:key:z302a..."
        string publicKey "PEM format"
        string createdAt "ISO timestamp"
    }
    
    HOLDERS {
        string holderId PK "e.g. HOLDER-001"
        string name "e.g. Rahul Sharma"
        string holderDID "did:key:z..."
        string publicKey "PEM format"
        string createdAt "ISO timestamp"
    }
    
    CREDENTIALS {
        string credentialId PK "e.g. CRED-A1B2C3D4"
        string issuerId FK "links to ISSUERS"
        string holderId FK "links to HOLDERS"
        string schemaType "marksheet/degree/work_experience"
        string data "JSON stringified payload"
        string dataHash "SHA-256 hex hash"
        string signature "Ed25519 base64 signature"
        string status "active or revoked"
        string issuedAt "ISO timestamp"
    }
    
    TRANSACTIONS {
        string transactionId PK "e.g. TXN-A1B2C3D4"
        string credentialId FK "which credential was verified"
        string verifierName "e.g. XYZ Tech Corp"
        string ruleApplied "e.g. PCM >= 85"
        boolean signatureValid "true/false"
        boolean tampered "true/false"
        boolean isRevoked "true/false"
        string actualValue "the value found in data"
        string result "eligible/not_eligible/tampered_data/revoked"
        string checkedAt "ISO timestamp"
    }
    
    ISSUERS ||--o{ CREDENTIALS : "issues"
    HOLDERS ||--o{ CREDENTIALS : "owns"
    CREDENTIALS ||--o{ TRANSACTIONS : "verified by"
```

**How data is stored in GunDB (graph structure):**
```
gun.get('issuers').get('ISSUER-001').put({...})     // key-value under 'issuers' node
gun.get('credentials').get('CRED-A1B2C3D4').put({...})
gun.get('holder_credentials').get('HOLDER-001').get('CRED-A1B2C3D4').put('CRED-A1B2C3D4')
```

GunDB is a **graph database** — each `.get()` traverses a node in the graph. Unlike SQL tables, there are no fixed schemas; it's more like a giant nested JSON tree synced across peers.

### 4b. Keystore — [keystore.js](file:///d:/DEV/TrustPass/backend/db/keystore.js)

Private keys are stored **locally** in `keystore.json`, NOT in GunDB:

```javascript
// Private keys never leave the server — they're in a local JSON file
function savePrivateKey(id, privateKeyPem) {
  const store = readKeystore();
  store[id] = privateKeyPem;        // e.g. store["ISSUER-001"] = "-----BEGIN PRIVATE KEY-----\n..."
  fs.writeFileSync(KEYSTORE_PATH, JSON.stringify(store, null, 2));
}
```

> [!IMPORTANT]
> Private keys are NEVER stored in GunDB (which is shared/public). They stay in `keystore.json` on the server filesystem. Only public keys go into GunDB. This is critical for security.

---

## 5. Verification Logic (YOUR ROLE #4)

This is the most complex controller — [verifier.controller.js](file:///d:/DEV/TrustPass/backend/controllers/verifier.controller.js). Here's the complete 6-step verification pipeline:

```mermaid
flowchart TD
    A[Verifier submits Credential ID + Rule] --> B{Step 1: Fetch Credential from GunDB}
    B -->|Not found| X1[❌ 404: Credential not found]
    B -->|Found| C{Step 2: Fetch Issuer's public key}
    C -->|Not found| X2[❌ Issuer public key missing]
    C -->|Found| D[Step 3: Parse the JSON data payload]
    D --> E{Step 4a: Re-compute SHA-256 hash}
    E -->|Hash mismatch| X3[❌ TAMPERED DATA]
    E -->|Hash matches| F{Step 4b: Verify Ed25519 signature}
    F -->|Invalid signature| X4[❌ INVALID SIGNATURE]
    F -->|Valid| G{Step 4c: Check revocation status}
    G -->|Revoked| X5[🚫 CREDENTIAL REVOKED]
    G -->|Active| H{Step 5: Evaluate business rule}
    H -->|Rule field not in data| R1[field_not_found]
    H -->|No rule specified| R2[valid_credential_no_rule]
    H -->|Rule passes| R3[✅ ELIGIBLE]
    H -->|Rule fails| R4[❌ NOT ELIGIBLE]
    R1 & R2 & R3 & R4 & X3 & X4 & X5 --> I[Step 6: Log transaction to GunDB audit trail]
```

### The Rule Engine (Step 5) — explained line by line:

```javascript
// The verifier submits: ruleField="PCM", ruleOperator=">=", ruleValue="85"
// The credential data has: { name: "Rahul", PCM: 89 }

actualValue = parsedData[ruleField];  // actualValue = 89 (from credential)
const numActual = Number(actualValue); // 89
const numRule = Number(ruleValue);     // 85

switch (ruleOperator) {
  case '>=': ruleEvaluated = 89 >= 85;  // true → ELIGIBLE
  case '==': ruleEvaluated = 89 == 85;  // false
  case '<=': ruleEvaluated = 89 <= 85;  // false
  // ... etc
}

result = ruleEvaluated ? 'eligible' : 'not_eligible';
```

This is a **generic rule engine** — it works on ANY field in ANY credential schema:
- Marksheet: `PCM >= 85`
- Degree: `CGPA >= 8.0`
- Work Experience: `yearsExperience >= 2`
- Custom: `company == "TCS"`

### Tamper Detection — the MOST CRITICAL concept:

```javascript
// Step 4a: Re-compute the hash from the CURRENT data
const recomputedHash = hashData(parsedData);

// Step 4b: Compare with the hash that was stored when the credential was issued
const tampered = recomputedHash !== credential.dataHash;
// If someone changed PCM from 89 to 99 in GunDB directly,
// the recomputed hash will NOT match the original hash → tampered = true
```

This is how the system **detects fraud**. Even if someone hacks into GunDB and changes a student's marks from 89 to 99, the SHA-256 hash won't match, and verification will FAIL with "tampered_data".

---

## 6. Testing Strategy (YOUR ROLE #5)

### 6a. Unit-Level Crypto Test — [test-backend.js](file:///d:/DEV/TrustPass/backend/test-backend.js)

```javascript
// Test 1: Generate keys → must produce valid DID
const issuerKeys = generateKeyPair();

// Test 2: Hash data → must be deterministic
const hash = hashData({ name: 'Rahul Sharma', PCM: 89, rollNo: '2026-CS-101' });

// Test 3: Sign hash → must produce a base64 signature
const signature = signHash(hash, issuerKeys.privateKey);

// Test 4: Verify with correct public key → MUST return true
const isValid = verifySignature(hash, signature, issuerKeys.publicKey);  // PASS

// Test 5: ANTI-TAMPER — change PCM from 89 to 95, hash again, verify with SAME signature
const tamperedHash = hashData({ name: 'Rahul Sharma', PCM: 95, rollNo: '2026-CS-101' });
const isTamperedValid = verifySignature(tamperedHash, signature, issuerKeys.publicKey);
// isTamperedValid = false → TAMPER DETECTED → PASS
```

Run this with: `node test-backend.js`

### 6b. Integration Tests via Demo Test Lab — [DemoTestPage.jsx](file:///d:/DEV/TrustPass/frontend/src/pages/DemoTestPage.jsx)

The Demo Test Lab has **three test sections**:

| Test | What It Proves | How |
|------|---------------|-----|
| **Part B — Tamper Detection** | Data integrity via SHA-256 | Step 1: Tamper a credential's data WITHOUT re-signing. Step 2: Verify → hash mismatch detected |
| **GDPR Right-to-Erasure** | Data can be deleted (unlike blockchain) | Delete a credential from GunDB → verify it's gone |
| **Part D — Edge Cases** | System handles bad input gracefully | 9 edge cases: fake IDs, missing fields, empty payloads, wrong operators |

### 6c. Edge Case Test Matrix (Part D):

| ID | Test | Expected Behavior |
|----|------|------------------|
| D1 | Fake Credential ID | 404 error, no crash |
| D2 | Rule on missing field | "field_not_found", no crash |
| D3 | Empty data payload `{}` | Schema validation rejects with clear message |
| D4 | Duplicate issuer ID | GunDB overwrites (intentional upsert) |
| D5 | Fake holder ID | Empty wallet shown, no crash |
| D6 | Wrong operator `=>` | Returns "not_eligible", no crash |
| F1 | Work Experience schema | Issues successfully (generic engine proof) |
| F2 | Rule on Work Experience | `yearsExperience >= 2` works → eligible |
| F3 | String field rule | `company == "TCS"` works with == operator |

---

## 7. Backend API Routes — Complete Reference

### Issuer Routes ([issuer.routes.js](file:///d:/DEV/TrustPass/backend/routes/issuer.routes.js))

| Method | Endpoint | What It Does |
|--------|----------|-------------|
| `POST` | `/api/issuer/register` | Generate Ed25519 keypair, create DID, store issuer in GunDB |
| `POST` | `/api/issuer/issue` | Hash payload → Sign hash → Store credential in GunDB |
| `POST` | `/api/issuer/revoke` | Set credential status to "revoked" in GunDB |
| `GET` | `/api/issuer/list` | Fetch all registered issuers from GunDB |

### Holder Routes ([holder.routes.js](file:///d:/DEV/TrustPass/backend/routes/holder.routes.js))

| Method | Endpoint | What It Does |
|--------|----------|-------------|
| `POST` | `/api/holder/register` | Register holder identity with DID |
| `GET` | `/api/holder/list` | List all registered holders |
| `GET` | `/api/holder/:holderId/credentials` | Fetch all credentials for a holder |
| `DELETE` | `/api/holder/credential/:credentialId` | GDPR erasure — permanently delete credential |
| `POST` | `/api/holder/tamper-demo` | DEMO ONLY — tamper data without re-signing |

### Verifier Routes ([verifier.routes.js](file:///d:/DEV/TrustPass/backend/routes/verifier.routes.js))

| Method | Endpoint | What It Does |
|--------|----------|-------------|
| `POST` | `/api/verifier/verify` | Full 6-step verification pipeline |
| `GET` | `/api/verifier/transactions/:credentialId` | Fetch audit trail (all or filtered) |

---

## 8. Frontend Pages — What Each Page Does

### [App.jsx](file:///d:/DEV/TrustPass/frontend/src/App.jsx) — Root Component
- Sets up `BrowserRouter` for client-side routing
- Manages the global toast notification system
- Routes: `/` → Landing, `/issuer` → IssuerDashboard, `/holder` → HolderDashboard, `/verifier` → VerifierDashboard, `/audit` → AuditLedger, `/demo-test` → DemoTestLab

### [Navbar.jsx](file:///d:/DEV/TrustPass/frontend/src/components/Navbar.jsx) — Navigation Bar
- Shows "TrustPass" brand with shield icon
- 4 navigation pill buttons: Issuer Portal, Holder Wallet, Verifier Engine, Audit Ledger
- Active tab is highlighted with gradient background

### [LandingPage.jsx](file:///d:/DEV/TrustPass/frontend/src/pages/LandingPage.jsx) — Home Page
- Hero section with TrustPass branding and badges (Sub-10ms Verification, Ed25519 Signatures, etc.)
- 6 role cards (3 primary + 3 utility) — each navigates to its portal
- Cards have hover effects with colored borders

### [IssuerDashboard.jsx](file:///d:/DEV/TrustPass/frontend/src/pages/IssuerDashboard.jsx) — Issue Credentials
- **Left panel**: Register issuer (generates keypair + DID) + Revoke credentials
- **Right panel**: Issue credential form (select issuer, enter holder ID, choose schema, enter JSON payload)
- Sample data buttons for marksheet/degree/work-experience presets
- Shows issued credential details (ID, hash, signature)

### [HolderDashboard.jsx](file:///d:/DEV/TrustPass/frontend/src/pages/HolderDashboard.jsx) — Student Wallet
- Register identity (generates holder DID)
- Browse credentials by holder ID
- Credential cards show: ID, schema type, status (active/revoked), payload data
- Expandable details showing SHA-256 hash and Ed25519 signature
- "Share ID" button to copy credential ID to clipboard

### [VerifierDashboard.jsx](file:///d:/DEV/TrustPass/frontend/src/pages/VerifierDashboard.jsx) — Verify Credentials
- Rule builder: Field + Operator (>=, ==, <=, >, <, !=) + Value
- Quick-fill buttons for common rules (PCM >= 85, CGPA >= 8.0)
- Result display: ELIGIBLE (green) or NOT ELIGIBLE/TAMPERED (red)
- Shows signature validity, tamper check, rule evaluation
- Transaction history table (audit trail)

### [AuditLedgerPage.jsx](file:///d:/DEV/TrustPass/frontend/src/pages/AuditLedgerPage.jsx) — Transparency Log
- 3 metric cards: Total Verifications, Eligible Passes, Valid Signatures
- Searchable audit trail table synced from GunDB

### [DemoTestPage.jsx](file:///d:/DEV/TrustPass/frontend/src/pages/DemoTestPage.jsx) — Test Lab
- Part B: Tamper detection test (2-step: tamper → verify → should catch)
- GDPR: Delete credential test
- Part D: Edge case reference table (9 test scenarios)

### [apiClient.js](file:///d:/DEV/TrustPass/frontend/src/api/apiClient.js) — HTTP Client
- Wraps all backend API calls using `axios`
- Base URL: `/api` (proxied to port 5000 by Vite)
- Each function maps to one backend route

---

## 9. Complete Data Flow — Issue → Verify (End-to-End)

```mermaid
sequenceDiagram
    participant I as Issuer Portal
    participant BE as Backend (Express)
    participant CE as Crypto Engine
    participant DB as GunDB P2P
    participant KS as keystore.json
    participant V as Verifier Engine

    Note over I,V: ── STEP A: REGISTRATION ──
    I->>BE: POST /api/issuer/register {name, customId}
    BE->>CE: generateKeyPair() → Ed25519
    CE-->>BE: {did, publicKey, privateKey}
    BE->>KS: savePrivateKey(issuerId, privateKey)
    BE->>DB: gun.get('issuers').get(id).put({...publicKey, did})
    BE-->>I: {issuerId, issuerDID, publicKey}

    Note over I,V: ── STEP B: ISSUE CREDENTIAL ──
    I->>BE: POST /api/issuer/issue {issuerId, holderId, data}
    BE->>BE: Schema validation (marksheet needs name+PCM)
    BE->>KS: getPrivateKey(issuerId)
    KS-->>BE: privateKeyPem
    BE->>CE: hashData(data) → SHA-256 hex
    BE->>CE: signHash(hash, privateKey) → Base64 signature
    BE->>DB: gun.get('credentials').get(credId).put({data, dataHash, signature, status:'active'})
    BE-->>I: {credentialId, credential}

    Note over I,V: ── STEP C: VERIFICATION ──
    V->>BE: POST /api/verifier/verify {credentialId, ruleField, ruleOperator, ruleValue}
    BE->>DB: Fetch credential by ID
    DB-->>BE: {data, dataHash, signature, issuerId, status}
    BE->>DB: Fetch issuer by issuerId
    DB-->>BE: {publicKey}
    BE->>CE: hashData(data) → recomputedHash
    BE->>BE: Compare recomputedHash vs stored dataHash → tampered?
    BE->>CE: verifySignature(hash, signature, publicKey) → true/false
    BE->>BE: Check status === 'revoked'?
    BE->>BE: Evaluate rule: data[ruleField] operator ruleValue
    BE->>DB: Log transaction to audit trail
    BE-->>V: {result: 'eligible'/'not_eligible'/'tampered_data', verificationDetails}
```

---

## 10. Key Design Decisions (Why This Architecture)

| Decision | Why |
|----------|-----|
| **Ed25519 over RSA** | 256-bit keys vs 2048-bit. Faster sign/verify. Equally secure. Built into Node.js `crypto`. |
| **GunDB over MongoDB** | P2P decentralized. No central server dependency. GDPR-compliant (data deletable, unlike blockchain). Zero cost (no gas fees). |
| **SHA-256 canonical hashing** | Sorting keys before hashing ensures deterministic output regardless of JSON key order. |
| **Private keys in local file** | Never in GunDB (shared/public). Security isolation — if GunDB is compromised, keys are safe. |
| **Generic rule engine** | `field + operator + value` pattern works on ANY credential schema — not hardcoded to marksheets. |
| **Audit trail as separate collection** | Every verification is logged permanently. Enables transparency and accountability. |
| **Vite proxy** | Frontend at :3000, backend at :5000 — proxy avoids CORS issues in development. |

---

## 11. Your Role Summary — What You Built

### 🏗️ Architecture
- Designed the 3-layer stack: React frontend → Express REST API → GunDB P2P storage
- Defined the MVC pattern: Routes → Controllers → Crypto + DB modules
- Chose the Vite proxy pattern for seamless frontend-backend communication

### 🔐 Crypto Engine
- Implemented Ed25519 key generation with DID derivation (`did:key:z...`)
- Built SHA-256 canonical hashing with key-sorted JSON for deterministic output
- Created the sign/verify pipeline using Node.js native `crypto` module

### 📊 DB Schema
- Designed 4 GunDB collections: Issuers, Holders, Credentials, Transactions
- Separated private key storage (local `keystore.json`) from public data (GunDB)
- Implemented the holder-credential linking via `holder_credentials` graph node

### ✅ Verification Logic
- Built the 6-step verification pipeline: Fetch → Parse → Hash-check → Signature-verify → Revocation-check → Rule-evaluate
- Designed the generic rule engine supporting 6 operators on any field
- Implemented tamper detection via hash recomputation

### 🧪 Testing Strategy
- Wrote the crypto integration test (`test-backend.js`) covering keygen → hash → sign → verify → anti-tamper
- Designed the Demo Test Lab for live examiner demonstrations
- Created the 9-case edge-case test matrix (Part D) covering fake IDs, missing fields, schema validation, and operator edge cases
