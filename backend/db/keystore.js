const fs = require('fs');
const path = require('path');

const KEYSTORE_PATH = path.join(__dirname, '..', 'keystore.json');

function readKeystore() {
  if (!fs.existsSync(KEYSTORE_PATH)) {
    return {};
  }
  try {
    const raw = fs.readFileSync(KEYSTORE_PATH, 'utf8');
    return JSON.parse(raw);
  } catch (err) {
    console.error('Error reading keystore:', err);
    return {};
  }
}

function savePrivateKey(id, privateKeyPem) {
  const store = readKeystore();
  store[id] = privateKeyPem;
  fs.writeFileSync(KEYSTORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

function getPrivateKey(id) {
  const store = readKeystore();
  return store[id] || null;
}

module.exports = { savePrivateKey, getPrivateKey };
