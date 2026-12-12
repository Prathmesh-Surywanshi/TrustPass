const test = require('node:test');
const assert = require('node:assert/strict');
const { checkCredentialProof } = require('../crypto/credentialProof');
const { generateKeyPair } = require('../crypto/keys');
const { signHash } = require('../crypto/sign');
const { hashData } = require('../crypto/hash');

test('legacy signatures resolve to the original issuer key and revocation resolves its own version', () => {
  const first = generateKeyPair();
  const second = generateKeyPair();
  const keys = [
    { version: 1, status: 'retired', publicKey: first.publicKey },
    { version: 2, status: 'active', publicKey: second.publicKey },
  ];
  const data = { score: 91 };
  const payload = { credentialId: 'CRED-OLD', issuerId: 'ISSUER-ONE', holderId: 'HOLDER-ONE', issuedAt: '2026-01-01', schemaType: 'marksheet', data };
  const dataHash = hashData(payload);
  const record = { ...payload, dataHash, signature: signHash(dataHash, first.privateKey) };
  const proof = () => checkCredentialProof(record, data, keys);
  assert.equal(proof().signatureValid, true);
  record.signingKeyVersion = 2;
  assert.equal(proof().signatureValid, false);
  delete record.signingKeyVersion;
  const revocation = { credentialId: payload.credentialId, issuerId: payload.issuerId, status: 'revoked', revokedAt: '2026-02-01' };
  Object.assign(record, { status: 'revoked', revokedAt: revocation.revokedAt, revocationIssuerId: payload.issuerId,
    revocationSignature: signHash(hashData(revocation), first.privateKey) });
  assert.equal(proof().revocationValid, true);
  record.revocationKeyVersion = 2;
  assert.equal(proof().revocationValid, false);
  record.revocationSignature = signHash(hashData({ ...revocation, revocationKeyVersion: 2 }), second.privateKey);
  assert.equal(proof().revocationValid, true);
  keys[1].status = 'compromised';
  assert.equal(proof().signatureValid, true);
  assert.equal(proof().revocationValid, false);
});
