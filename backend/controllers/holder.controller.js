const { gun, getGunData, getGunCollection } = require('../db/gunSetup');
const { generateKeyPair } = require('../crypto/keys');
const { savePrivateKey } = require('../db/keystore');
const { v4: uuidv4 } = require('uuid');

async function registerHolder(req, res) {
  try {
    const { name, customId } = req.body;
    const holderId = customId || 'HOLDER-' + uuidv4().slice(0, 6).toUpperCase();
    const { did, publicKey, privateKey } = generateKeyPair();

    savePrivateKey(holderId, privateKey);

    const holderObj = {
      holderId,
      name: name || 'Student User',
      holderDID: did,
      publicKey,
      createdAt: new Date().toISOString(),
    };

    gun.get('holders').get(holderId).put(holderObj);

    return res.json({
      success: true,
      message: 'Holder registered successfully',
      holder: holderObj,
    });
  } catch (err) {
    console.error('Error registering holder:', err);
    return res.status(500).json({ success: false, error: err.message });
  }
}

async function getHolderCredentials(req, res) {
  try {
    const { holderId } = req.params;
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
    if (!credentialId) {
      return res.status(400).json({ success: false, error: 'credentialId is required' });
    }

    const credential = await getGunData('credentials', credentialId);
    if (!credential) {
      return res.status(404).json({ success: false, error: `Credential '${credentialId}' not found.` });
    }

    // GunDB deletion: set node to null
    gun.get('credentials').get(credentialId).put(null);
    gun.get('holder_credentials').get(credential.holderId).get(credentialId).put(null);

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
    const { credentialId, fieldToChange, newValue } = req.body;
    if (!credentialId || !fieldToChange) {
      return res.status(400).json({ success: false, error: 'credentialId and fieldToChange are required' });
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

    gun.get('credentials').get(credentialId).get('data').put(JSON.stringify(parsedData));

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

module.exports = { registerHolder, getHolderCredentials, getHolders, deleteCredential, tamperCredentialForDemo };


