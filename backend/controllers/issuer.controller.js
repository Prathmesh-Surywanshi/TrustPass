const { gun, getGunData, getGunCollection } = require('../db/gunSetup');
const { generateKeyPair } = require('../crypto/keys');
const { hashData } = require('../crypto/hash');
const { signHash } = require('../crypto/sign');
const { encryptCredentialData } = require('../crypto/credentialData');
const { savePrivateKey, signingKey, publicIssuer, publicDirectory, changeIssuerKey } = require('../db/keystore');
const { createHash, randomUUID } = require('crypto');
const { setAccountEntity, authenticate } = require('../auth/authStore');
const { recordAuditEvent } = require('../audit/auditLog');

async function registerIssuer(req, res) {
  try {
    if (req.user.entityId) return res.status(409).json({ success: false, error: 'This account already has an issuer profile.' });
    const customId = String(req.body?.customId || '').trim().toUpperCase();
    if (customId && !/^ISSUER-[A-Z0-9]{3,24}$/.test(customId)) {
      return res.status(400).json({ success: false, error: 'Issuer ID must use the format ISSUER-XXXXXXXX.' });
    }
    const issuerId = customId || 'ISSUER-' + randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase();
    if (await getGunData('issuers', issuerId)) return res.status(409).json({ success: false, error: 'That Issuer ID is already in use.' });
    const { did, publicKey, privateKey } = generateKeyPair();

    savePrivateKey(issuerId, privateKey);

    const issuerObj = {
      issuerId,
      groupCredentialId: `GROUP-${randomUUID().replace(/-/g, '').toUpperCase()}`,
      name: req.user.name,
      issuerDID: did,
      publicKey,
      createdAt: new Date().toISOString(),
    };

    gun.get('issuers').get(issuerId).put(issuerObj);
    const account = setAccountEntity(req.user.id, issuerId);
    recordAuditEvent(req.user, 'issuer_profile_created', 'issuer', issuerId);

    return res.json({
      success: true,
      message: 'Issuer registered successfully',
      issuer: publicIssuer(issuerObj),
      account,
    });
  } catch (err) {
    console.error('Error registering issuer:', err);
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

async function getIssuerProfile(req, res) {
  try {
    if (!req.user.entityId) return res.status(404).json({ success: false, error: 'Register an issuer profile first.' });
    const issuer = await getGunData('issuers', req.user.entityId);
    if (!issuer) return res.status(404).json({ success: false, error: 'Issuer profile was not found.' });

    // Concurrent first reads of a legacy profile must return the same shareable ID.
    if (!issuer.groupCredentialId) {
      const suffix = createHash('sha256').update(`issuer-group:${req.user.id}:${issuer.issuerId}`).digest('hex').slice(0, 32);
      const groupCredentialId = `GROUP-${suffix.toUpperCase()}`;
      await new Promise((resolve, reject) => {
        gun.get('issuers').get(issuer.issuerId).put({ groupCredentialId }, (ack) => {
          if (ack.err) reject(new Error(String(ack.err)));
          else resolve();
        });
      });
      return res.json({ success: true, issuer: publicIssuer({ ...issuer, groupCredentialId }) });
    }
    return res.json({ success: true, issuer: publicIssuer(issuer) });
  } catch (err) {
    console.error('Error fetching issuer profile:', err);
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

async function rotateKey(req, res) {
  const { version, reason, password } = req.body || {};
  if (!Number.isSafeInteger(version) || version < 1 || !['retire', 'compromised'].includes(reason)) {
    return res.status(400).json({ success: false, error: 'Select a valid signing key and rotation reason.' });
  }
  try {
    if (!req.user.entityId || !authenticate(req.user.email, password)) {
      return res.status(403).json({ success: false, error: 'A linked issuer and your current password are required.' });
    }
    const issuer = await getGunData('issuers', req.user.entityId);
    if (!issuer) return res.status(404).json({ success: false, error: 'Issuer profile is unavailable.' });
    const profile = changeIssuerKey(issuer, version, reason);
    recordAuditEvent(req.user, reason === 'retire' ? 'issuer_key_rotated' : 'issuer_key_compromised', 'issuer_key', issuer.issuerId + '/v' + version);
    return res.json({ success: true, issuer: profile });
  } catch (error) {
    return res.status(error.status || 500).json({ success: false, error: error.status ? error.message : 'Key update failed.' });
  }
}

async function issueCredential(req, res) {
  try {
    const { issuerId, holderId, schemaType, data } = req.body || {};

    if (!issuerId || !holderId || !data) {
      return res.status(400).json({
        success: false,
        error: 'Missing required fields: issuerId, holderId, data',
      });
    }

    if (!req.user.entityId || req.user.entityId !== issuerId) {
      return res.status(403).json({ success: false, error: 'You can only issue credentials for your linked issuer profile.' });
    }
    if (!(await getGunData('holders', holderId))) {
      return res.status(404).json({ success: false, error: 'The selected holder profile was not found.' });
    }

    let parsedData = data;
    if (typeof data === 'string') {
      try { parsedData = JSON.parse(data); } catch {
        return res.status(400).json({ success: false, error: 'Credential data must be valid JSON.' });
      }
    }
    if (!parsedData || typeof parsedData !== 'object' || Array.isArray(parsedData) || Object.keys(parsedData).length > 40) {
      return res.status(400).json({ success: false, error: 'Credential data must be an object with no more than 40 fields.' });
    }
    const hasUnsafeKey = (value, depth = 0) => {
      if (depth > 10) return true;
      if (!value || typeof value !== 'object') return false;
      return Object.keys(value).some((key) => ['__proto__', 'prototype', 'constructor'].includes(key) || hasUnsafeKey(value[key], depth + 1));
    };
    if (hasUnsafeKey(parsedData)) return res.status(400).json({ success: false, error: 'Credential data contains a reserved field name.' });
    const resolvedSchema = schemaType || 'marksheet';

    // Strict Schema Validation
    if (resolvedSchema === 'marksheet') {
      if (!parsedData.name || typeof parsedData.name !== 'string') {
        return res.status(400).json({ success: false, error: 'Schema validation failed: marksheet requires a string "name" field.' });
      }
      const pcmValue = parsedData.PCM;
      const score = Number(pcmValue);
      const validScoreType = typeof pcmValue === 'number' || (typeof pcmValue === 'string' && pcmValue.trim() !== '');
      if (!validScoreType || !Number.isFinite(score) || score < 0 || score > 100) {
        return res.status(400).json({ success: false, error: 'Schema validation failed: marksheet requires a numeric "PCM" field.' });
      }
    } else if (resolvedSchema === 'degree') {
      if (!parsedData.degreeName || !parsedData.year) {
        return res.status(400).json({ success: false, error: 'Schema validation failed: degree requires "degreeName" and "year" fields.' });
      }
    }

    // Resolve private key
    const { privateKey: privKey, version: signingKeyVersion } = signingKey(issuerId);
    if (!privKey) {
      return res.status(400).json({
        success: false,
        error: 'Signing key is unavailable. Contact the issuer administrator.',
      });
    }

    const credentialId = 'CRED-' + randomUUID().replace(/-/g, '').toUpperCase();
    const issuedAt = new Date().toISOString();
    const signedPayload = { credentialId, issuerId, holderId, schemaType: resolvedSchema, issuedAt, data: parsedData, signingKeyVersion };
    const dataHash = hashData(signedPayload);
    const signature = signHash(dataHash, privKey);

    const credentialRecord = {
      credentialId, signingKeyVersion,
      issuerId,
      holderId,
      schemaType: resolvedSchema,
      data: JSON.stringify(encryptCredentialData(parsedData)),
      dataHash,
      signature,
      status: 'active',
      issuedAt,
    };

    gun.get('credentials').get(credentialId).put(credentialRecord);
    gun.get('holder_credentials').get(holderId).get(credentialId).put(credentialId);
    recordAuditEvent(req.user, 'credential_issued', 'credential', credentialId);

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
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

async function getIssuedCredentials(req, res) {
  if (!req.user.entityId) return res.json({ success: true, credentials: [] });
  try {
    const records = await getGunCollection('credentials');
    const credentials = records.filter((record) => record.issuerId === req.user.entityId)
      .map(({ credentialId, holderId, schemaType, status, revocationSignature, issuedAt, signingKeyVersion = 1 }) => ({
        credentialId, holderId, schemaType, signingKeyVersion, status: revocationSignature ? 'revoked' : status, issuedAt,
      }))
      .sort((a, b) => (b.issuedAt || '').localeCompare(a.issuedAt || ''));
    return res.json({ success: true, credentials });
  } catch (error) {
    return res.status(503).json({ success: false, error: 'Issued credentials could not be loaded.' });
  }
}

async function getIssuers(req, res) {
  try {
    const issuers = await getGunCollection('issuers');
    const directory = publicDirectory(issuers);
    return res.json({ success: true, issuers: directory });
  } catch (err) {
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

async function revokeCredential(req, res) {
  try {
    const { credentialId } = req.body || {};
    if (typeof credentialId !== 'string' || !/^CRED-[A-Z0-9]+$/i.test(credentialId)) {
      return res.status(400).json({ success: false, error: 'credentialId is required for revocation' });
    }

    const credential = await getGunData('credentials', credentialId);
    if (!credential) {
      return res.status(404).json({ success: false, error: `Credential '${credentialId}' not found.` });
    }

    if (!req.user.entityId || credential.issuerId !== req.user.entityId) {
      return res.status(403).json({ success: false, error: 'You can only revoke credentials issued by your linked issuer profile.' });
    }
    const { privateKey: issuerPrivateKey, version: revocationKeyVersion } = signingKey(req.user.entityId);
    if (!issuerPrivateKey) return res.status(503).json({ success: false, error: 'Signing key is unavailable. Contact the issuer administrator.' });

    const revokedAt = new Date().toISOString();
    const revocationHash = hashData({ credentialId, issuerId: req.user.entityId, status: 'revoked', revokedAt, revocationKeyVersion });
    const revocationSignature = signHash(revocationHash, issuerPrivateKey);
    gun.get('credentials').get(credentialId).put({
      status: 'revoked',
      revocationIssuerId: req.user.entityId,
      revocationKeyVersion,
      revokedAt,
      revocationSignature,
    });
    recordAuditEvent(req.user, 'credential_revoked', 'credential', credentialId);

    return res.json({
      success: true,
      message: `Credential ${credentialId} revoked successfully`,
      credentialId,
      status: 'revoked',
    });
  } catch (err) {
    console.error('Error revoking credential:', err);
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

module.exports = { registerIssuer, getIssuerProfile, getIssuedCredentials, issueCredential, getIssuers, revokeCredential, rotateKey };

