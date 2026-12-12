# IMPLEMENTATION_PLAN.md — TrustPass Technical Build Plan

> **Current status:** The API contracts and examples below were written before role-based authentication. They are historical planning material and must not be used as current API instructions. The implementation summary at the end describes the current code and supersedes those examples.

## 1. Executive Goal & Scope

This document defines the comprehensive technical implementation plan for **TrustPass**. It details backend architectures, complete API contracts, GunDB graph schemas, frontend wiring, and step-by-step refinement tasks.

---

## 2. API Contracts & Endpoints

### 2.1 Issuer API (`/api/issuer`)

#### 1. Register Issuer
- **Method:** `POST /api/issuer/register`
- **Request Payload:**
  ```json
  {
    "name": "ABC College",
    "customId": "ISSUER-001" // Optional
  }
  ```
- **Response Payload:**
  ```json
  {
    "success": true,
    "message": "Issuer registered successfully",
    "issuer": {
      "issuerId": "ISSUER-001",
      "name": "ABC College",
      "issuerDID": "did:key:z302a30...",
      "publicKey": "-----BEGIN PUBLIC KEY-----\n...",
      "createdAt": "2026-08-24T15:00:00.000Z"
    }
  }
  ```

#### 2. Issue Credential
- **Method:** `POST /api/issuer/issue`
- **Request Payload:**
  ```json
  {
    "issuerId": "ISSUER-001",
    "holderId": "HOLDER-001",
    "schemaType": "marksheet",
    "data": {
      "name": "Rahul Sharma",
      "PCM": 89,
      "rollNo": "2026-CS-101"
    },
    "issuerPrivateKey": "..." // Optional (defaults to keystore lookup)
  }
  ```
- **Response Payload:**
  ```json
  {
    "success": true,
    "credentialId": "CRED-A1B2C3D4",
    "credential": {
      "credentialId": "CRED-A1B2C3D4",
      "issuerId": "ISSUER-001",
      "holderId": "HOLDER-001",
      "schemaType": "marksheet",
      "data": { "name": "Rahul Sharma", "PCM": 89 },
      "dataHash": "cc0d61cc07e2...",
      "signature": "/UpwINWsdisJ...",
      "status": "active",
      "issuedAt": "2026-08-24T15:05:00.000Z"
    }
  }
  ```

#### 3. List Issuers
- **Method:** `GET /api/issuer/list`
- **Response Payload:**
  ```json
  {
    "success": true,
    "issuers": [ /* Array of issuer objects */ ]
  }
  ```

#### 4. Revoke Credential (Refinement Step)
- **Method:** `POST /api/issuer/revoke`
- **Request Payload:**
  ```json
  {
    "credentialId": "CRED-A1B2C3D4",
    "issuerId": "ISSUER-001"
  }
  ```
- **Response Payload:**
  ```json
  {
    "success": true,
    "message": "Credential CRED-A1B2C3D4 revoked successfully",
    "status": "revoked"
  }
  ```

---

### 2.2 Holder API (`/api/holder`)

#### 1. Register Holder
- **Method:** `POST /api/holder/register`
- **Request Payload:**
  ```json
  {
    "name": "Rahul Sharma",
    "customId": "HOLDER-001"
  }
  ```
- **Response Payload:**
  ```json
  {
    "success": true,
    "holder": {
      "holderId": "HOLDER-001",
      "name": "Rahul Sharma",
      "holderDID": "did:key:z302a30...",
      "publicKey": "-----BEGIN PUBLIC KEY-----\n...",
      "createdAt": "2026-08-24T15:10:00.000Z"
    }
  }
  ```

#### 2. Get Holder Credentials
- **Method:** `GET /api/holder/:holderId/credentials`
- **Response Payload:**
  ```json
  {
    "success": true,
    "holderId": "HOLDER-001",
    "credentials": [ /* Array of credential objects owned by holder */ ]
  }
  ```

---

### 2.3 Verifier API (`/api/verifier`)

#### 1. Verify Credential
- **Method:** `POST /api/verifier/verify`
- **Request Payload:**
  ```json
  {
    "credentialId": "CRED-A1B2C3D4",
    "verifierName": "XYZ Tech Company",
    "ruleField": "PCM",
    "ruleOperator": ">=",
    "ruleValue": "85"
  }
  ```
- **Response Payload:**
  ```json
  {
    "success": true,
    "transaction": {
      "transactionId": "TXN-B7F72645",
      "credentialId": "CRED-A1B2C3D4",
      "verifierName": "XYZ Tech Company",
      "ruleApplied": "PCM >= 85",
      "signatureValid": true,
      "tampered": false,
      "actualValue": "89",
      "result": "eligible", // or "not_eligible", "revoked", "tampered_data", "invalid_signature"
      "checkedAt": "2026-08-24T15:15:00.000Z"
    },
    "verificationDetails": {
      "credentialId": "CRED-A1B2C3D4",
      "issuerId": "ISSUER-001",
      "issuerName": "ABC College",
      "holderId": "HOLDER-001",
      "schemaType": "marksheet",
      "originalDataHash": "cc0d61cc...",
      "recomputedHash": "cc0d61cc...",
      "tampered": false,
      "signatureValid": true,
      "data": { "name": "Rahul Sharma", "PCM": 89 }
    }
  }
  ```

#### 2. Get Transaction Audit Logs
- **Method:** `GET /api/verifier/transactions/:credentialId`  
  *(Use `:credentialId = all` for complete global ledger)*
- **Response Payload:**
  ```json
  {
    "success": true,
    "transactions": [ /* Array of transaction objects sorted by checkedAt descending */ ]
  }
  ```

---

## 3. Database Schema (GunDB Nodes)

```
issuers/
  {issuerId} -> { issuerId, name, issuerDID, publicKey, createdAt }

holders/
  {holderId} -> { holderId, name, holderDID, publicKey, createdAt }

credentials/
  {credentialId} -> { credentialId, issuerId, holderId, schemaType, data (JSON string), dataHash, signature, status, issuedAt }

transactions/
  {transactionId} -> { transactionId, credentialId, verifierName, ruleApplied, signatureValid, tampered, actualValue, result, checkedAt }
```

---

## 4. Frontend Component Wiring Map

```
[ Navbar.jsx ]
  ├── /issuer    ──> [ IssuerDashboard.jsx ]  ──> Calls registerIssuerApi, issueCredentialApi, getIssuersApi
  ├── /holder    ──> [ HolderDashboard.jsx ]  ──> Calls registerHolderApi, getHoldersApi, getHolderCredentialsApi
  ├── /verifier  ──> [ VerifierDashboard.jsx ]──> Calls verifyCredentialApi, getTransactionsApi
  └── /audit     ──> [ AuditLedgerPage.jsx ]  ──> Calls getTransactionsApi('all')
```

---

## 5. Step-by-Step Refinement Build Order

### Task 1: Add Credential Revocation Support
- Update `issuer.controller.js` to add `revokeCredential`.
- Add route `POST /api/issuer/revoke` in `issuer.routes.js`.
- Update `verifier.controller.js` to check if `credential.status === 'revoked'` and mark result as `'revoked_credential'`.
- Wire Revoke action button on `IssuerDashboard.jsx`.

### Task 2: Standardize DID Format Option
- Enhance `backend/crypto/keys.js` with optional standard `did:key` multicodec prefix (`z6Mk...`) alongside simplified hex DER format.

### Task 3: Optimization & Error Handling
- Optimize GunDB collection queries in `db/gunSetup.js`.
- Add form validation and error handling across frontend forms.

### Task 4: Automated End-to-End Test Suite
- Run `backend/test-backend.js` crypto test.
- Run `frontend/npm run build` static verification.

---

## 6. Open Questions & Ambiguities

1. **Multicodec vs Hex `did:key`**: The project guide notes simplified hex `did:key` is sufficient for viva presentation. Should standard multicodec Base58 `did:key` be added as an optional flag?
2. **Credential Revocation Flow**: Should revoked credentials be soft-deleted or marked with `status: "revoked"` in GunDB? (Recommendation: Use `status: "revoked"` for auditability).


## Current Implementation — Role and Security Update

### What is implemented on `codex/role-based-security`

- Role-based signup and sign-in for Holder, Issuer, and Verifier; Issuer and Verifier signup requires invitation codes.
- HTTP-only, SameSite session cookie; logout revokes the in-memory session. Frontend route gates are backed by server-side role middleware.
- One Holder or Issuer identity is linked to its signed-in account. Holder wallet reads/deletes and Issuer issue/revoke actions enforce ownership on the API.
- Credential payloads and private signing keys are AES-256-GCM encrypted at rest. The verifier receives only the selected claim; verification history and activity are scoped to the signed-in account.
- Credential signatures cover claims plus issuer, holder, schema, credential ID, and issuance time. Revocation records are issuer-signed, so status changes are checked during verification.
- API request size limits, CORS allowlist, security headers, request-header CSRF check, and rate limits are enabled. The database dump endpoint was removed; GunDB binds to loopback by default; demo tampering is opt-in and development-only.
- Existing dashboard styling is preserved; navigation and dashboard choices are role specific.

### Local configuration

Copy `backend/.env.example` to `backend/.env`; set private invite codes. For production, configure separate 32-byte hexadecimal values for `TRUSTPASS_KEYSTORE_KEY` and `TRUSTPASS_DATA_KEY`, and set exact frontend origins in `TRUSTPASS_ALLOWED_ORIGINS`. Keep environment files and the ignored `backend/data/` directory out of Git.

### Remaining before real users or multi-instance deployment

Replace the JSON account file and in-memory sessions with a shared transactional account/session store; add email verification, account recovery, admin-controlled organization approval, account lockout/MFA policy, key backup and rotation operations, and an independent privacy/security review. Review GunDB peer authentication and retention before storing real personal data. Rotate any real keys or credentials that appeared in repository history.
