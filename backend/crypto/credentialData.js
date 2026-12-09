const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const localKeyPath = path.join(__dirname, '..', 'data', '.credential-data-key');

function getKey() {
  const configured = process.env.TRUSTPASS_DATA_KEY;
  if (configured) {
    if (!/^[a-f0-9]{64}$/i.test(configured)) throw new Error('TRUSTPASS_DATA_KEY must be exactly 64 hexadecimal characters.');
    return Buffer.from(configured, 'hex');
  }
  if (process.env.NODE_ENV === 'production') throw new Error('TRUSTPASS_DATA_KEY must be configured in production.');
  fs.mkdirSync(path.dirname(localKeyPath), { recursive: true });
  if (!fs.existsSync(localKeyPath)) fs.writeFileSync(localKeyPath, crypto.randomBytes(32), { mode: 0o600, flag: 'wx' });
  const key = fs.readFileSync(localKeyPath);
  if (key.length !== 32) throw new Error('Local credential data key is invalid.');
  return key;
}

function encryptCredentialData(data) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(data), 'utf8'), cipher.final()]);
  return {
    encrypted: true,
    version: 1,
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  };
}

function decryptCredentialData(value) {
  let envelope = value;
  if (typeof value === 'string') {
    try { envelope = JSON.parse(value); } catch { return value; }
  }
  if (!envelope || envelope.encrypted !== true) return envelope;
  if (envelope.version !== 1 || !envelope.iv || !envelope.tag || !envelope.ciphertext) {
    throw new Error('Credential payload encryption envelope is invalid.');
  }
  const decipher = crypto.createDecipheriv('aes-256-gcm', getKey(), Buffer.from(envelope.iv, 'base64'));
  decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
  const plaintext = Buffer.concat([decipher.update(Buffer.from(envelope.ciphertext, 'base64')), decipher.final()]).toString('utf8');
  return JSON.parse(plaintext);
}

module.exports = { encryptCredentialData, decryptCredentialData };
