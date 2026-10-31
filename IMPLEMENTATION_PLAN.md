# TrustPass Implementation Plan

**Status (2026-10-31):** the three-role flows are implemented. Issuer and holder API tokens, encrypted key storage, and configurable GunDB peers are now included. This file tracks remaining production work.

## Completed demo flows

- Issuers register an Ed25519 identity, issue signed credentials, and revoke credentials.
- Holders register an identity, list their credentials, share credential IDs, and delete credentials.
- Verifiers recompute credential hashes, validate issuer signatures, apply field rules, and record each verification attempt in GunDB.
- The issuer directory, role dashboards, verifier history, global audit ledger, and tamper demonstration are wired to the API.
- New identifiers use standard Ed25519 `did:key` multicodec and base58btc encoding.
- Newly issued credentials use recursive canonical JSON hashing (`hashVersion: 2`). Historical records without a version use the original serialization for compatibility.
- IDs and built-in credential types are validated; ordered rules require numeric values.
- Local data paths are ignored by Git. The demo tamper and database dump endpoints return 404 in production mode.
- Issuer issuance/revocation and holder wallet/deletion endpoints require bearer tokens; token hashes and private keys are stored in the encrypted local keystore.
- Production configuration requires a master encryption key and HTTPS GunDB peer URLs.
- Backend syntax check and frontend production build pass. Dependency audits are clean.

## API contract

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | API status |
| `POST` | `/api/issuer/register` | Create issuer identity and local signing key |
| `GET` | `/api/issuer/list` | List public issuers |
| `POST` | `/api/issuer/issue` | Sign and store a credential (issuer bearer token required) |
| `POST` | `/api/issuer/revoke` | Revoke an issuer credential (issuer bearer token required) |
| `POST` | `/api/issuer/token/rotate` | Rotate an issuer bearer token |
| `POST` | `/api/holder/register` | Create holder identity |
| `GET` | `/api/holder/list` | List public holders |
| `GET` | `/api/holder/:holderId/credentials` | List holder credentials (holder bearer token required) |
| `DELETE` | `/api/holder/credential/:credentialId` | Permanently remove a credential (holder bearer token required) |
| `POST` | `/api/holder/token/rotate` | Rotate a holder bearer token |
| `POST` | `/api/verifier/verify` | Verify signature/hash and optional eligibility rule |
| `GET` | `/api/verifier/transactions/:credentialId` | Read audit history; use `all` for all records |

## Data flow

```text
Issuer ──register──> Ed25519 keypair + did:key
Issuer ──issue─────> canonical claim hash + signature ──> GunDB credential
Holder ──lookup────> credentials by holderId
Verifier ─verify───> issuer key + hash + signature + optional rule
Verifier ──────────> append verification transaction to GunDB
```

## Remaining production hardening

1. Add an issuer governance process so registration alone does not imply trust.
2. Use a managed secret store and validate master-key backup, rotation, and recovery.
3. Monitor GunDB peers and exercise replication and recovery procedures.
4. Add automated API and browser integration coverage in CI.
5. Publish versioned JSON Schemas and retention rules for credential types.
