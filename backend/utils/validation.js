const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,63}$/;

function isValidId(value) {
  return typeof value === 'string' && ID_PATTERN.test(value);
}

module.exports = { isValidId };
