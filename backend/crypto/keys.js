const crypto = require('crypto');

function generateKeyPair() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const pubKeyDER = publicKey.export({ type: 'spki', format: 'der' });
  const did = 'did:key:z' + pubKeyDER.toString('hex').slice(0, 40);
  return {
    did,
    publicKey: publicKey.export({ type: 'spki', format: 'pem' }),
    privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  };
}

module.exports = { generateKeyPair };
