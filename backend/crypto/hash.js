const crypto = require('crypto');

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    const sorted = Object.create(null);
    for (const key of Object.keys(value).sort()) {
      sorted[key] = canonicalize(value[key]);
    }
    return sorted;
  }
  return value;
}

function hashData(dataObject, version = 2) {
  // Preserve verification for credentials created before recursive canonicalization.
  const canonicalJson = version === 1
    ? JSON.stringify(dataObject, Object.keys(dataObject || {}).sort())
    : JSON.stringify(canonicalize(dataObject));
  return crypto.createHash('sha256').update(canonicalJson).digest('hex');
}

module.exports = { hashData };
