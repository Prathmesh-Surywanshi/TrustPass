const crypto = require('crypto');

function signHash(hashHex, privateKeyPem) {
  const sign = crypto.sign(null, Buffer.from(hashHex), privateKeyPem);
  return sign.toString('base64');
}

function verifySignature(hashHex, signatureBase64, publicKeyPem) {
  try {
    return crypto.verify(
      null,
      Buffer.from(hashHex),
      publicKeyPem,
      Buffer.from(signatureBase64, 'base64')
    );
  } catch (err) {
    console.error('Signature verification error:', err.message);
    return false;
  }
}

module.exports = { signHash, verifySignature };
