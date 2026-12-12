const { hashData } = require('./hash');
const { verifySignature } = require('./sign');

function proofKey(keys, version) {
  const key = keys.find((item) => item.version === (version === undefined ? 1 : version));
  return key?.status === 'compromised' ? undefined : key;
}

function checkCredentialProof(record, data, keys) {
  const { credentialId, issuerId, holderId, schemaType, issuedAt, signingKeyVersion, revocationKeyVersion } = record;
  const payload = { credentialId, issuerId, holderId, schemaType, issuedAt, data };
  // Pre-rotation records used a different signed payload and the original issuer key.
  if (signingKeyVersion !== undefined) payload.signingKeyVersion = signingKeyVersion;
  const tampered = hashData(payload) !== record.dataHash;
  const signer = proofKey(keys, signingKeyVersion);
  const signatureValid = Boolean(signer && !tampered && verifySignature(record.dataHash, record.signature, signer.publicKey));
  const isRevoked = record.status === 'revoked' || Boolean(record.revocationSignature);
  const revocation = { credentialId, issuerId: record.revocationIssuerId, status: 'revoked', revokedAt: record.revokedAt };
  if (revocationKeyVersion !== undefined) revocation.revocationKeyVersion = revocationKeyVersion;
  const revoker = proofKey(keys, revocationKeyVersion);
  const revocationValid = Boolean(isRevoked && revoker && record.revocationIssuerId === issuerId && record.revocationSignature &&
    verifySignature(hashData(revocation), record.revocationSignature, revoker.publicKey));
  const compromised = keys.some((key) => key.version === (signingKeyVersion === undefined ? 1 : signingKeyVersion) && key.status === 'compromised');
  return { tampered, signatureValid, compromised, isRevoked, revocationValid };
}

module.exports = { checkCredentialProof };
