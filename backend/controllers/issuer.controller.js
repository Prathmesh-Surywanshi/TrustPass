const { getGunData, getGunCollection, putGunData, putGunField } = require('../db/gunSetup');
const { generateKeyPair } = require('../crypto/keys');
const { hashData } = require('../crypto/hash');
const { signHash } = require('../crypto/sign');
const { savePrivateKey, getPrivateKey, createAccessToken } = require('../db/keystore');
const { randomUUID } = require('crypto');
const { isValidId } = require('../utils/validation');

async function registerIssuer(req, res) {
  try {
    const { name } = req.body;
    const customId = typeof req.body.customId === 'string' ? req.body.customId.trim() : '';
    const issuerId = customId || `ISSUER-${randomUUID().toUpperCase()}`;
    if (!isValidId(issuerId)) {
      return res.status(400).json({ success: false, error: 'Issuer ID may contain letters, numbers, dot, underscore, colon, or hyphen (up to 64 characters).' });
    }
    if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 120)) {
      return res.status(400).json({ success: false, error: 'Issuer name must be between 1 and 120 characters.' });
    }
    if (await getGunData('issuers', issuerId)) {
      return res.status(409).json({ success: false, error: `Issuer '${issuerId}' already exists.` });
    }
    if (getPrivateKey(issuerId)) {
      return res.status(409).json({ success: false, error: `Issuer '${issuerId}' already has a local signing key.` });
    }
    const { did, publicKey, privateKey } = generateKeyPair();

    savePrivateKey(issuerId, privateKey);
    const accessToken = createAccessToken('issuer', issuerId);

    const issuerObj = {
      issuerId,
      name: name?.trim() || 'Default University',
      issuerDID: did,
      publicKey,
      createdAt: new Date().toISOString(),
    };

    await putGunData('issuers', issuerId, issuerObj);

    return res.json({
      success: true,
      message: 'Issuer registered successfully',
      issuer: issuerObj,
      accessToken,
    });
  } catch (err) {
    console.error('Error registering issuer:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function issueCredential(req, res) {
  try {
    const { issuerId, holderId, schemaType, data } = req.body;

    if (!issuerId || !holderId || !data) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: issuerId, holderId, data',
      });
    }
    if (!isValidId(issuerId) || !isValidId(holderId)) {
      return res.status(400).json({ success: false, error: 'issuerId and holderId must be valid IDs.' });
    }

    const issuer = await getGunData('issuers', issuerId);
    if (!issuer) {
      return res.status(404).json({ success: false, error: `Issuer '${issuerId}' is not registered.` });
    }
    if (!await getGunData('holders', holderId)) {
      return res.status(404).json({ success: false, error: `Holder '${holderId}' is not registered.` });
    }

    const parsedData = typeof data === 'string' ? JSON.parse(data) : data;
    const resolvedSchema = typeof schemaType === 'string' && schemaType.trim() ? schemaType.trim() : 'marksheet';
    if (resolvedSchema.length > 80) {
      return res.status(400).json({ success: false, error: 'schemaType must be at most 80 characters.' });
    }

    if (!parsedData || typeof parsedData !== 'object' || Array.isArray(parsedData)) {
      return res.status(400).json({ success: false, error: 'Credential data must be a JSON object.' });
    }

    // Strict Schema Validation
    if (resolvedSchema === 'marksheet') {
      if (typeof parsedData.name !== 'string' || !parsedData.name.trim()) {
        return res.status(400).json({ success: false, error: 'Schema validation failed: marksheet requires a string "name" field.' });
      }
      const pcm = typeof parsedData.PCM === 'string' ? parsedData.PCM.trim() : parsedData.PCM;
      if (pcm === undefined || pcm === null || pcm === '' || !Number.isFinite(Number(pcm)) || Number(pcm) < 0 || Number(pcm) > 100) {
        return res.status(400).json({ success: false, error: 'Schema validation failed: marksheet requires a numeric "PCM" value from 0 to 100.' });
      }
    } else if (resolvedSchema === 'degree') {
      const year = typeof parsedData.year === 'string' ? parsedData.year.trim() : parsedData.year;
      if (typeof parsedData.degreeName !== 'string' || !parsedData.degreeName.trim() || year === undefined || year === null || year === '' || !Number.isInteger(Number(year))) {
        return res.status(400).json({ success: false, error: 'Schema validation failed: degree requires "degreeName" and "year" fields.' });
      }
    }

    // Resolve private key
    const privKey = getPrivateKey(issuerId);
    if (!privKey) {
      return res.status(400).json({
        success: false,
        error: `Private key for issuer '${issuerId}' was not found in the local keystore. Re-register the issuer or restore its keystore backup.`,
      });
    }

    const credentialId = `CRED-${randomUUID().toUpperCase()}`;

    const dataHash = hashData(parsedData);
    const signature = signHash(dataHash, privKey);

    const credentialRecord = {
      credentialId,
      issuerId,
      holderId,
      schemaType: resolvedSchema,
      data: JSON.stringify(parsedData),
      dataHash,
      signature,
      hashVersion: 2,
      status: 'active',
      issuedAt: new Date().toISOString(),
    };

    await Promise.all([
      putGunData('credentials', credentialId, credentialRecord),
      putGunField('holder_credentials', holderId, credentialId, credentialId),
    ]);

    return res.json({
      success: true,
      credentialId,
      credential: {
        ...credentialRecord,
        data: parsedData,
      },
    });
  } catch (err) {
    console.error('Error issuing credential:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function getIssuers(req, res) {
  try {
    const issuers = await getGunCollection('issuers');
    return res.json({ success: true, issuers });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function revokeCredential(req, res) {
  try {
    const { credentialId, issuerId } = req.body;
    if (!credentialId || !issuerId) {
      return res.status(400).json({ success: false, error: 'credentialId and issuerId are required for revocation' });
    }
    if (!isValidId(credentialId) || !isValidId(issuerId)) {
      return res.status(400).json({ success: false, error: 'credentialId and issuerId must be valid IDs.' });
    }

    const credential = await getGunData('credentials', credentialId);
    if (!credential) {
      return res.status(404).json({ success: false, error: `Credential '${credentialId}' not found.` });
    }

    if (credential.issuerId !== issuerId || !getPrivateKey(issuerId)) {
      return res.status(403).json({ success: false, error: 'Unauthorized: issuerId does not match credential issuer.' });
    }

    if (credential.status === 'revoked') {
      return res.json({ success: true, message: `Credential ${credentialId} is already revoked.`, credentialId, status: 'revoked' });
    }

    await putGunField('credentials', credentialId, 'status', 'revoked');

    return res.json({
      success: true,
      message: `Credential ${credentialId} revoked successfully`,
      credentialId,
      status: 'revoked',
    });
  } catch (err) {
    console.error('Error revoking credential:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function rotateIssuerToken(req, res) {
  const { issuerId } = req.body;
  const accessToken = createAccessToken('issuer', issuerId);
  return res.json({ success: true, accessToken, message: 'Save this token now; the previous token is no longer valid.' });
}

module.exports = { registerIssuer, issueCredential, getIssuers, revokeCredential, rotateIssuerToken };

