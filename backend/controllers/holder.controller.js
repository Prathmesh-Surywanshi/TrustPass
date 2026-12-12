const { gun, getGunData, getGunCollection } = require('../db/gunSetup');
const { generateKeyPair } = require('../crypto/keys');
const { savePrivateKey } = require('../db/keystore');
const { randomUUID } = require('crypto');
const { setAccountEntity } = require('../auth/authStore');
const { decryptCredentialData, encryptCredentialData } = require('../crypto/credentialData');
const { recordAuditEvent } = require('../audit/auditLog');

async function registerHolder(req, res) {
  try {
    if (req.user.entityId) return res.status(409).json({ success: false, error: 'This account already has a holder profile.' });
    const customId = String(req.body?.customId || '').trim().toUpperCase();
    if (customId && !/^HOLDER-[A-Z0-9]{3,24}$/.test(customId)) {
      return res.status(400).json({ success: false, error: 'Holder ID must use the format HOLDER-XXXXXXXX.' });
    }
    const holderId = customId || 'HOLDER-' + randomUUID().replace(/-/g, '').slice(0, 6).toUpperCase();
    if (await getGunData('holders', holderId)) return res.status(409).json({ success: false, error: 'That Holder ID is already in use.' });
    const { did, publicKey, privateKey } = generateKeyPair();

    savePrivateKey(holderId, privateKey);

    const holderObj = {
      holderId,
      name: req.user.name,
      holderDID: did,
      publicKey,
      createdAt: new Date().toISOString(),
    };

    gun.get('holders').get(holderId).put(holderObj);
    const account = setAccountEntity(req.user.id, holderId);
    recordAuditEvent(req.user, 'holder_profile_created', 'holder', holderId);

    return res.json({
      success: true,
      message: 'Holder registered successfully',
      holder: holderObj,
      account,
    });
  } catch (err) {
    console.error('Error registering holder:', err);
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

async function getHolderCredentials(req, res) {
  try {
    const { holderId } = req.params;
    if (!req.user.entityId || req.user.entityId !== holderId) {
      return res.status(403).json({ success: false, error: 'You can only access credentials linked to your account.' });
    }
    const [allCreds, profile] = await Promise.all([
      getGunCollection('credentials'), getGunData('holders', holderId),
    ]);

    const holderCreds = allCreds
      .filter((cred) => cred.holderId === holderId)
      .map((cred) => {
        const parsedData = decryptCredentialData(cred.data);
        return {
          ...cred,
          data: parsedData,
          status: cred.revocationSignature ? 'revoked' : cred.status,
        };
      });

    return res.json({
      success: true,
      holderId,
      holderDID: profile?.holderDID || null,
      credentials: holderCreds.sort((a, b) => (b.issuedAt || '').localeCompare(a.issuedAt || '')),
    });
  } catch (err) {
    console.error('Error fetching holder credentials:', err);
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

async function getHolders(req, res) {
  try {
    const holders = await getGunCollection('holders');
    return res.json({ success: true, holders });
  } catch (err) {
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

// GDPR Right-to-Erasure: Delete a credential from GunDB
async function deleteCredential(req, res) {
  try {
    const { credentialId } = req.params;
    if (!credentialId) {
      return res.status(400).json({ success: false, error: 'credentialId is required' });
    }

    const credential = await getGunData('credentials', credentialId);
    if (!credential) {
      return res.status(404).json({ success: false, error: `Credential '${credentialId}' not found.` });
    }

    if (!req.user.entityId || credential.holderId !== req.user.entityId) {
      return res.status(403).json({ success: false, error: 'You can only delete credentials linked to your account.' });
    }

    // GunDB deletion: set node to null
    gun.get('credentials').get(credentialId).put(null);
    gun.get('holder_credentials').get(credential.holderId).get(credentialId).put(null);
    recordAuditEvent(req.user, 'credential_deleted', 'credential', credentialId);

    return res.json({
      success: true,
      message: `Credential ${credentialId} deleted successfully (GDPR erasure).`,
      credentialId,
      deletedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Error deleting credential:', err);
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

// DEMO ONLY: Tamper a credential's data without re-signing (for Part B tamper detection test)
async function tamperCredentialForDemo(req, res) {
  try {
    const { credentialId, fieldToChange, newValue } = req.body;
    if (!credentialId || !fieldToChange) {
      return res.status(400).json({ success: false, error: 'credentialId and fieldToChange are required' });
    }

    const credential = await getGunData('credentials', credentialId);
    if (!credential) {
      return res.status(404).json({ success: false, error: `Credential '${credentialId}' not found.` });
    }

    const parsedData = decryptCredentialData(credential.data);

    // Tamper the data WITHOUT updating hash or signature — this is the key
    parsedData[fieldToChange] = newValue;

    gun.get('credentials').get(credentialId).get('data').put(JSON.stringify(encryptCredentialData(parsedData)));

    return res.json({
      success: true,
      message: `⚠️ DEMO: Credential data tampered. Field '${fieldToChange}' set to '${newValue}' WITHOUT re-signing. Verification will now detect tampering.`,
      credentialId,
      tamperedField: fieldToChange,
      newValue,
    });
  } catch (err) {
    console.error('Error tampering credential (demo):', err);
    return res.status(500).json({ success: false, error: 'The request could not be completed.' });
  }
}

module.exports = { registerHolder, getHolderCredentials, getHolders, deleteCredential, tamperCredentialForDemo };


