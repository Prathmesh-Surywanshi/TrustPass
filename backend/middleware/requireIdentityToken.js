const { verifyAccessToken } = require('../db/keystore');
const { isValidId } = require('../utils/validation');

function requireIdentityToken(role, identityIdFromRequest) {
  return (req, res, next) => {
    const identityId = identityIdFromRequest(req);
    if (!isValidId(identityId)) {
      return res.status(400).json({ success: false, error: `${role}Id must be a valid ID.` });
    }

    const authorization = req.get('authorization') || '';
    const match = /^Bearer\s+(.+)$/i.exec(authorization);
    if (!match || !verifyAccessToken(role, identityId, match[1])) {
      return res.status(401).json({ success: false, error: `A valid ${role} access token is required.` });
    }

    req.identity = { role, id: identityId };
    return next();
  };
}

module.exports = { requireIdentityToken };
