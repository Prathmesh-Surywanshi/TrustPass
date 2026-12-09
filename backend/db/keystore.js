const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const KEYSTORE_PATH = process.env.TRUSTPASS_KEYSTORE_PATH || path.join(__dirname, '..', 'data', 'keystore.enc');
const DEV_KEY_PATH = path.join(__dirname, '..', 'data', '.keystore-master-key');

function getMasterKey() {
  const configured = process.env.TRUSTPASS_KEYSTORE_KEY;
  if (configured) {
    if (!/^[a-f0-9]{64}$/i.test(configured)) throw new Error('TRUSTPASS_KEYSTORE_KEY must be exactly 64 hexadecimal characters.');
    return Buffer.from(configured, 'hex');
  }
  if (process.env.NODE_ENV === 'production') throw new Error('TRUSTPASS_KEYSTORE_KEY must be configured in production.');
  fs.mkdirSync(path.dirname(DEV_KEY_PATH), { recursive: true });
  if (!fs.existsSync(DEV_KEY_PATH)) fs.writeFileSync(DEV_KEY_PATH, crypto.randomBytes(32), { mode: 0o600, flag: 'wx' });
  const key = fs.readFileSync(DEV_KEY_PATH);
  if (key.length !== 32) throw new Error('Local keystore master key is invalid.');
  return key;
}

function readKeystore() {
  if (!fs.existsSync(KEYSTORE_PATH)) return {};
  const envelope = JSON.parse(fs.readFileSync(KEYSTORE_PATH, 'utf8'));
  if (envelope.version !== 1 || !envelope.iv || !envelope.tag || !envelope.ciphertext) {
    throw new Error('Legacy plaintext keystore is not supported. Back up and rotate its keys before using encrypted storage.');
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', getMasterKey(), Buffer.from(envelope.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
  const plaintext = Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext, 'base64')), decipher.final()]).toString('utf8');
  return JSON.parse(plaintext);
}

function writeKeystore(store) {
  const key = getMasterKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(store), 'utf8'), cipher.final()]);
  fs.mkdirSync(path.dirname(KEYSTORE_PATH), { recursive: true });
  const temporaryFile = `${KEYSTORE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(temporaryFile, JSON.stringify({
    version: 1,
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  }), { mode: 0o600 });
  fs.renameSync(temporaryFile, KEYSTORE_PATH);
}

function savePrivateKey(id, privateKeyPem) {
  if (!id || !privateKeyPem) throw new Error('Key identifier and private key are required.');
  const store = readKeystore();
  store[id] = privateKeyPem;
  writeKeystore(store);
}

function getPrivateKey(id) {
  return readKeystore()[id] || null;
}

module.exports = { savePrivateKey, getPrivateKey };
