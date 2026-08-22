const crypto = require('crypto');

function hashData(dataObject) {
  const canonicalJson = JSON.stringify(dataObject, Object.keys(dataObject || {}).sort());
  return crypto.createHash('sha256').update(canonicalJson).digest('hex');
}

module.exports = { hashData };
