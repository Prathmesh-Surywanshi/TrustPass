# TrustPass — GunDB Database Schema Documentation

## 1. Overview
GunDB stores data in a decentralized, peer-to-peer graph node structure using key-value pairs. This document defines the exact node structures for `issuers`, `holders`, `credentials`, and `transactions`.

---

## 2. Collections (Graph Nodes)

### 2.1 `issuers`
Stores public identity and Ed25519 verification keys of issuing organizations.

```json
issuers/{issuerId} = {
  "issuerId": "ISSUER-001",
  "name": "ABC College",
  "issuerDID": "did:key:z6Mkf...abc",
  "publicKey": "-----BEGIN PUBLIC KEY-----\n...",
  "createdAt": "2026-08-01T10:00:00.000Z"
}
```

> **Security Note:** Issuer private keys are stored **only** on the issuer's local disk keystore (`keystore.json`) and are never written to GunDB.

---

### 2.2 `holders`
Stores identity details and public keys of holders (e.g. students).

```json
holders/{holderId} = {
  "holderId": "HOLDER-001",
  "name": "Rahul Sharma",
  "holderDID": "did:key:z6Mkr...xyz",
  "publicKey": "-----BEGIN PUBLIC KEY-----\n...",
  "createdAt": "2026-08-01T10:05:00.000Z"
}
```

---

### 2.3 `credentials`
Stores W3C-style Verifiable Credentials issued by an Issuer to a Holder.

```json
credentials/{credentialId} = {
  "credentialId": "CRED-00123456",
  "issuerId": "ISSUER-001",
  "holderId": "HOLDER-001",
  "schemaType": "marksheet",
  "data": "{\"name\":\"Rahul Sharma\",\"PCM\":89,\"rollNo\":\"2026-CS-101\"}",
  "dataHash": "9f8a3c2e1b7d4f6a...",
  "signature": "MEUCIQCx7f2a...",
  "status": "active",
  "issuedAt": "2026-08-11T10:00:00.000Z"
}
```

---

### 2.4 `transactions` (Audit Trail Ledger)
Stores transparent record of every credential verification attempt.

```json
transactions/{transactionId} = {
  "transactionId": "TXN-00045678",
  "credentialId": "CRED-00123456",
  "verifierName": "XYZ Tech Company",
  "ruleApplied": "PCM >= 85",
  "signatureValid": true,
  "tampered": false,
  "actualValue": "89",
  "result": "eligible",
  "checkedAt": "2026-08-11T11:30:00.000Z"
}
```
