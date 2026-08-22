const { gun, getGunCollection } = require('../db/gunSetup');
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

module.exports = { registerHolder, getHolderCredentials, getHolders };
