const { gun, getGunData, getGunCollection } = require('../db/gunSetup');
const { generateKeyPair } = require('../crypto/keys');
const { hashData } = require('../crypto/hash');
const { signHash } = require('../crypto/sign');
const { savePrivateKey, getPrivateKey } = require('../db/keystore');
const { v4: uuidv4 } = require('uuid');

async function registerIssuer(req, res) {
  try {
    const { name, customId } = req.body;
    const issuerId = customId || 'ISSUER-' + uuidv4().slice(0, 6).toUpperCase();
    const { did, publicKey, privateKey } = generateKeyPair();

    savePrivateKey(issuerId, privateKey);

    const issuerObj = {
      issuerId,
      name: name || 'Default University',
      issuerDID: did,
      publicKey,
      createdAt: new Date().toISOString(),
    };

    gun.get('issuers').get(issuerId).put(issuerObj);

    return res.json({
      success: true,
      message: 'Issuer registered successfully',
      issuer: issuerObj,
    });
  } catch (err) {
    console.error('Error registering issuer:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function issueCredential(req, res) {
  try {
    const { issuerId, holderId, schemaType, data, issuerPrivateKey } = req.body;

    if (!issuerId || !holderId || !data) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: issuerId, holderId, data',
      });
    }

    const parsedData = typeof data === 'string' ? JSON.parse(data) : data;
    const resolvedSchema = schemaType || 'marksheet';

    // Strict Schema Validation
    if (resolvedSchema === 'marksheet') {
      if (!parsedData.name || typeof parsedData.name !== 'string') {
        return res.status(400).json({ success: false, error: 'Schema validation failed: marksheet requires a string "name" field.' });
      }
      if (parsedData.PCM === undefined || typeof Number(parsedData.PCM) !== 'number' || isNaN(Number(parsedData.PCM))) {
        return res.status(400).json({ success: false, error: 'Schema validation failed: marksheet requires a numeric "PCM" field.' });
      }
    } else if (resolvedSchema === 'degree') {
      if (!parsedData.degreeName || !parsedData.year) {
        return res.status(400).json({ success: false, error: 'Schema validation failed: degree requires "degreeName" and "year" fields.' });
      }
    }

    // Resolve private key
    const privKey = issuerPrivateKey || getPrivateKey(issuerId);
    if (!privKey) {
      return res.status(400).json({
        success: false,
        error: `Private key for issuer '${issuerId}' not found in local keystore and not provided in request.`,
      });
    }

    const credentialId = 'CRED-' + uuidv4().slice(0, 8).toUpperCase();

    const dataHash = hashData(parsedData);
    const signature = signHash(dataHash, privKey);

    const credentialRecord = {
      credentialId,
      issuerId,
      holderId,
      schemaType: schemaType || 'marksheet',
      data: JSON.stringify(parsedData),
      dataHash,
      signature,
      status: 'active',
      issuedAt: new Date().toISOString(),
    };

    gun.get('credentials').get(credentialId).put(credentialRecord);
    gun.get('holder_credentials').get(holderId).get(credentialId).put(credentialId);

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
    if (!credentialId) {
      return res.status(400).json({ success: false, error: 'credentialId is required for revocation' });
    }

    const credential = await getGunData('credentials', credentialId);
    if (!credential) {
      return res.status(404).json({ success: false, error: `Credential '${credentialId}' not found.` });
    }

    if (issuerId && credential.issuerId !== issuerId) {
      return res.status(403).json({ success: false, error: 'Unauthorized: issuerId does not match credential issuer.' });
    }

    gun.get('credentials').get(credentialId).get('status').put('revoked');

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

module.exports = { registerIssuer, issueCredential, getIssuers, revokeCredential };

