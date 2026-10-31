const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const KEYSTORE_PATH = path.join(__dirname, '..', 'keystore.json');
const DEVELOPMENT_KEY_PATH = path.join(__dirname, '..', '.keystore-master-key');
const ENVELOPE_FORMAT = 'trustpass-keystore';

function getMasterSecret() {
  if (process.env.KEYSTORE_MASTER_KEY) {
    if (process.env.KEYSTORE_MASTER_KEY.length < 32) {
      throw new Error('KEYSTORE_MASTER_KEY must contain at least 32 characters.');
    }
    return process.env.KEYSTORE_MASTER_KEY;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error('KEYSTORE_MASTER_KEY must be configured in production.');
  }

  if (!fs.existsSync(DEVELOPMENT_KEY_PATH)) {
    fs.writeFileSync(DEVELOPMENT_KEY_PATH, crypto.randomBytes(32).toString('hex'), { encoding: 'utf8', flag: 'wx', mode: 0o600 });
  }
  return fs.readFileSync(DEVELOPMENT_KEY_PATH, 'utf8').trim();
}

function encryptStore(store) {
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(getMasterSecret(), salt, 32);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(ENVELOPE_FORMAT));
  const ciphertext = Buffer.concat([cipher.update(JSON.stringify(store), 'utf8'), cipher.final()]);

  return {
    format: ENVELOPE_FORMAT,
    version: 1,
    salt: salt.toString('base64'),
    iv: iv.toString('base64'),
    tag: cipher.getAuthTag().toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  };
}

function decryptStore(envelope) {
  if (envelope.format !== ENVELOPE_FORMAT || envelope.version !== 1) {
    throw new Error(`Unsupported keystore format or version: ${envelope.format || 'unknown'} / ${envelope.version}`);
  }
  const salt = Buffer.from(envelope.salt, 'base64');
  const iv = Buffer.from(envelope.iv, 'base64');
  const key = crypto.scryptSync(getMasterSecret(), salt, 32);
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(Buffer.from(ENVELOPE_FORMAT));
  decipher.setAuthTag(Buffer.from(envelope.tag, 'base64'));
  const plaintext = Buffer.concat([
    decipher.update(Buffer.from(envelope.ciphertext, 'base64')),
    decipher.final(),
  ]).toString('utf8');
  const store = JSON.parse(plaintext);
  if (!store || typeof store !== 'object' || !store.privateKeys || !store.accessTokenHashes) {
    throw new Error('Encrypted keystore payload has an invalid structure.');
  }
  return store;
}

function persistStore(store) {
  const temporaryPath = `${KEYSTORE_PATH}.tmp`;
  const serialized = JSON.stringify(encryptStore(store), null, 2);
  fs.writeFileSync(temporaryPath, serialized, { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(temporaryPath, KEYSTORE_PATH);
}

function readKeystore() {
  if (!fs.existsSync(KEYSTORE_PATH)) {
    return { privateKeys: {}, accessTokenHashes: { issuer: {}, holder: {} } };
  }

  const parsed = JSON.parse(fs.readFileSync(KEYSTORE_PATH, 'utf8'));
  if (parsed.format === ENVELOPE_FORMAT) return decryptStore(parsed);
  if (parsed.format !== undefined) {
    throw new Error(`Unsupported keystore format: ${parsed.format}`);
  }

  // One-time migration for existing plaintext ID -> PEM keystores.
  const migrated = {
    privateKeys: parsed.privateKeys || parsed,
    accessTokenHashes: { issuer: {}, holder: {} },
  };
  delete migrated.privateKeys.format;
  persistStore(migrated);
  return migrated;
}

function savePrivateKey(id, privateKeyPem) {
  const store = readKeystore();
  store.privateKeys[id] = privateKeyPem;
  persistStore(store);
}

function getPrivateKey(id) {
  return readKeystore().privateKeys[id] || null;
}

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function createAccessToken(role, id) {
  if (!['issuer', 'holder'].includes(role)) throw new Error('Unsupported access-token role.');
  const token = crypto.randomBytes(32).toString('base64url');
  const store = readKeystore();
  store.accessTokenHashes[role][id] = hashToken(token);
  persistStore(store);
  return token;
}

function verifyAccessToken(role, id, token) {
  if (!['issuer', 'holder'].includes(role) || typeof token !== 'string' || !token) return false;
  const expectedHex = readKeystore().accessTokenHashes?.[role]?.[id];
  if (typeof expectedHex !== 'string') return false;
  const expected = Buffer.from(expectedHex, 'hex');
  const actual = Buffer.from(hashToken(token), 'hex');
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

module.exports = { savePrivateKey, getPrivateKey, createAccessToken, verifyAccessToken };
