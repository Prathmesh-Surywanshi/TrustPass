const { getGunData, getGunCollection, putGunData, putGunField } = require('../db/gunSetup');
const { generateKeyPair } = require('../crypto/keys');
const { savePrivateKey, getPrivateKey, createAccessToken } = require('../db/keystore');
const { randomUUID } = require('crypto');
const { isValidId } = require('../utils/validation');

async function registerHolder(req, res) {
  try {
    const { name } = req.body;
    const customId = typeof req.body.customId === 'string' ? req.body.customId.trim() : '';
    const holderId = customId || `HOLDER-${randomUUID().toUpperCase()}`;
    if (!isValidId(holderId)) {
      return res.status(400).json({ success: false, error: 'Holder ID may contain letters, numbers, dot, underscore, colon, or hyphen (up to 64 characters).' });
    }
    if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 120)) {
      return res.status(400).json({ success: false, error: 'Holder name must be between 1 and 120 characters.' });
    }
    if (await getGunData('holders', holderId)) {
      return res.status(409).json({ success: false, error: `Holder '${holderId}' already exists.` });
    }
    if (getPrivateKey(holderId)) {
      return res.status(409).json({ success: false, error: `Holder '${holderId}' already has a local identity key.` });
    }
    const { did, publicKey, privateKey } = generateKeyPair();

    savePrivateKey(holderId, privateKey);
    const accessToken = createAccessToken('holder', holderId);

    const holderObj = {
      holderId,
      name: name?.trim() || 'Student User',
      holderDID: did,
      publicKey,
      createdAt: new Date().toISOString(),
    };

    await putGunData('holders', holderId, holderObj);

    return res.json({
      success: true,
      message: 'Holder registered successfully',
      holder: holderObj,
      accessToken,
    });
  } catch (err) {
    console.error('Error registering holder:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function getHolderCredentials(req, res) {
  try {
    const { holderId } = req.params;
    if (!isValidId(holderId)) {
      return res.status(400).json({ success: false, error: 'holderId must be a valid ID.' });
    }
    const allCreds = await getGunCollection('credentials');

    const holderCreds = allCreds
      .filter((cred) => cred.holderId === holderId)
      .map((cred) => {
        let parsedData = cred.data;
        if (typeof cred.data === 'string') {
          try {
            parsedData = JSON.parse(cred.data);
          } catch (e) {
            parsedData = cred.data;
          }
        }
        return {
          ...cred,
          data: parsedData,
        };
      });

    return res.json({
      success: true,
      holderId,
      credentials: holderCreds,
    });
  } catch (err) {
    console.error('Error fetching holder credentials:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function getHolders(req, res) {
  try {
    const holders = await getGunCollection('holders');
    return res.json({ success: true, holders });
  } catch (err) {
    return res.status(500).json({ success: false, error: err.message });
  }
}

// GDPR Right-to-Erasure: Delete a credential from GunDB
async function deleteCredential(req, res) {
  try {
    const { credentialId } = req.params;
    const { holderId } = req.body || {};
    if (!isValidId(credentialId)) {
      return res.status(400).json({ success: false, error: 'credentialId must be a valid ID.' });
    }

    const credential = await getGunData('credentials', credentialId);
    if (!credential) {
      return res.status(404).json({ success: false, error: `Credential '${credentialId}' not found.` });
    }
    if (credential.holderId !== holderId) {
      return res.status(403).json({ success: false, error: 'This credential does not belong to the authenticated holder.' });
    }

    // GunDB deletion: set node to null
    await Promise.all([
      putGunData('credentials', credentialId, null),
      putGunField('holder_credentials', credential.holderId, credentialId, null),
    ]);

    return res.json({
      success: true,
      message: `Credential ${credentialId} deleted successfully (GDPR erasure).`,
      credentialId,
      deletedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Error deleting credential:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

// DEMO ONLY: Tamper a credential's data without re-signing (for Part B tamper detection test)
async function tamperCredentialForDemo(req, res) {
  try {
    if (process.env.NODE_ENV === 'production') return res.sendStatus(404);
    const { credentialId, fieldToChange, newValue } = req.body;
    if (!isValidId(credentialId) || typeof fieldToChange !== 'string' || !fieldToChange.trim() || fieldToChange.length > 80) {
      return res.status(400).json({ success: false, error: 'A valid credentialId and fieldToChange (1 to 80 characters) are required.' });
    }

    const credential = await getGunData('credentials', credentialId);
    if (!credential) {
      return res.status(404).json({ success: false, error: `Credential '${credentialId}' not found.` });
    }

    let parsedData = credential.data;
    if (typeof credential.data === 'string') {
      parsedData = JSON.parse(credential.data);
    }

    // Tamper the data WITHOUT updating hash or signature — this is the key
    parsedData[fieldToChange] = newValue;

    await putGunField('credentials', credentialId, 'data', JSON.stringify(parsedData));

    return res.json({
      success: true,
      message: `⚠️ DEMO: Credential data tampered. Field '${fieldToChange}' set to '${newValue}' WITHOUT re-signing. Verification will now detect tampering.`,
      credentialId,
      tamperedField: fieldToChange,
      newValue,
    });
  } catch (err) {
    console.error('Error tampering credential (demo):', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function rotateHolderToken(req, res) {
  const { holderId } = req.body;
  const accessToken = createAccessToken('holder', holderId);
  return res.json({ success: true, accessToken, message: 'Save this token now; the previous token is no longer valid.' });
}

module.exports = { registerHolder, getHolderCredentials, getHolders, deleteCredential, tamperCredentialForDemo, rotateHolderToken };


