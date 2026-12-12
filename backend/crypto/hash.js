const crypto = require('crypto');

function hashData(dataObject) {
  const normalize = (value) => {
    if (Array.isArray(value)) return value.map(normalize);
    if (value && typeof value === 'object') {
      return Object.keys(value).sort().reduce((result, key) => {
        result[key] = normalize(value[key]);
        return result;
      }, {});
    }
    return value;
  };
  const canonicalJson = JSON.stringify(normalize(dataObject));
  return crypto.createHash('sha256').update(canonicalJson).digest('hex');
}

module.exports = { hashData };
