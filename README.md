# TrustPass

TrustPass is a demo application for issuing, holding, and verifying digitally signed credentials. Issuers sign JSON claims with Ed25519 keys, the verifier checks the signature and SHA-256 data hash, and optional field rules evaluate claims such as `PCM >= 85`. The app stores registry records, credentials, and verification history in GunDB. It does not use a blockchain.

## Features

- Issuer and holder DID registration with standard Ed25519 `did:key` identifiers.
- Credential issuance with schema checks for marksheets and degrees, plus generic JSON credentials.
- Ed25519 signatures and recursively canonicalized SHA-256 hashes.
- Verification outcomes for valid, ineligible, revoked, tampered, and malformed credentials.
- Verification history and issuer directory pages.
- Token-protected issuer issuance/revocation and holder wallet/deletion APIs.
- AES-256-GCM encrypted local keystore, one-time access tokens, and token rotation.
- Configurable GunDB peer replication through `GUN_PEERS`.
- Demo tools for demonstrating tamper detection.

## Requirements

- Node.js 18 or newer and npm.
- Two free local ports: 3000 (Vite) and 5000 (API). GunDB uses port 8765 by default.

## Run locally

Open two terminals from the repository root.

### 1. Backend

```powershell
cd backend
Copy-Item .env.example .env
npm ci
npm run dev
```

The API runs at `http://localhost:5000`; the GunDB peer listens on `http://localhost:8765`.

### 2. Frontend

```powershell
cd frontend
npm ci
npm run dev
```

Open `http://localhost:3000`. Vite proxies `/api` requests to the backend.

The backend encrypts private signing keys and access-token hashes in `backend/keystore.json`; GunDB data lives in `backend/radata/`. In development it creates a local master-key file at `backend/.keystore-master-key`. Both paths are ignored by Git. Back up the encrypted keystore and its master key together in a secure location; losing either prevents issuer operations. In production, set a unique `KEYSTORE_MASTER_KEY` in a secret manager and back it up separately from the keystore.

Issuer and holder registration returns a one-time access token. The dashboards keep tokens in the current browser session and show them for copying. Save the token when it is issued; rotation requires the existing token. Identities created before token protection have no access token, so register a fresh identity for the updated demo.

## Demo flow

1. On **Issuer Portal**, register an issuer with a new ID.
2. On **Holder Wallet**, register a holder with a new ID.
3. Issue a sample marksheet for that holder from the Issuer Portal.
4. Copy its credential ID into **Verifier Engine**, apply `PCM >= 85`, and verify.
5. Use **Audit Ledger** to review the check. A failed eligibility rule is logged too.
6. Optionally use **Demo Test Lab** to change a credential claim without re-signing and show that verification detects the changed hash.

Custom IDs are unique. Re-registering an ID returns `409`; use a fresh ID for a new demo identity. For a clean local demo, stop the backend and back up or remove its local GunDB data and keystore before starting over.

## API overview

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | API health check |
| `POST` | `/api/issuer/register` | Register issuer and generate keys |
| `GET` | `/api/issuer/list` | List public issuer records |
| `POST` | `/api/issuer/issue` | Issue a signed credential |
| `POST` | `/api/issuer/revoke` | Revoke an issuer credential |
| `POST` | `/api/issuer/token/rotate` | Rotate the issuer access token |
| `POST` | `/api/holder/register` | Register holder identity |
| `GET` | `/api/holder/list` | List public holder records |
| `GET` | `/api/holder/:holderId/credentials` | List credentials in a holder wallet |
| `DELETE` | `/api/holder/credential/:credentialId` | Delete a credential |
| `POST` | `/api/holder/token/rotate` | Rotate the holder access token |
| `POST` | `/api/verifier/verify` | Verify credential and optionally evaluate a rule |
| `GET` | `/api/verifier/transactions/:credentialId` | Read per-credential history; use `all` for global history |

Example verification request:

```json
{
  "credentialId": "CRED-...",
  "verifierName": "Example Employer",
  "ruleField": "PCM",
  "ruleOperator": ">=",
  "ruleValue": "85"
}
```

Supported operators are `>=`, `<=`, `>`, `<`, `==`, and `!=`. Ordered comparisons require numeric values. Omit the rule fields to perform signature and integrity verification only.

## Configuration

Copy `backend/.env.example` to `backend/.env` and adjust `PORT` or `GUN_PORT` if needed. Local development can use the automatically generated local keystore master key. Production requires a unique `KEYSTORE_MASTER_KEY` of at least 32 characters, one or more comma-separated HTTPS GunDB peer URLs in `GUN_PEERS`, and explicit comma-separated browser origins in `CORS_ORIGIN`. The frontend proxy target is configured in `frontend/vite.config.js`.

## Verification commands

```powershell
cd backend
npm run check
cd ..\frontend
npm run build
```

## Security and scope

This repository is still a classroom/demo implementation. Issuer and holder operations now require identity access tokens, and the local keystore is encrypted at rest. Registration remains open and does not verify issuer organizations or holder identities; token storage in the browser is session-scoped. Production still needs an organization trust/approval process, a managed secret store and tested backup/recovery procedure, peer health monitoring, request rate limits, TLS termination, and automated API/browser coverage. The demo tamper endpoint and database dump return 404 when `NODE_ENV=production`.

Older credentials without a `hashVersion` field are verified using the original hash serialization for compatibility. Newly issued credentials use recursive canonicalization (`hashVersion: 2`).
