const { getSessionAccount } = require('./authStore');
const apiWindows = new Map();

function readCookie(req, name) {
  const header = req.headers.cookie || '';
  for (const item of header.split(';')) {
    const separator = item.indexOf('=');
    if (separator < 0) continue;
    if (item.slice(0, separator).trim() === name) return decodeURIComponent(item.slice(separator + 1).trim());
  }
  return '';
}

function requireAuth(req, res, next) {
  const account = getSessionAccount(readCookie(req, 'trustpass_session'));
  if (!account) return res.status(401).json({ success: false, error: 'Sign in to continue.' });
  req.user = account;
  next();
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ success: false, error: 'Sign in to continue.' });
    if (!roles.includes(req.user.role)) return res.status(403).json({ success: false, error: 'Your account does not have access to this action.' });
    next();
  };
}

function requireRequestHeader(req, res, next) {
  if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method) && req.get('X-TrustPass-Request') !== '1') {
    return res.status(403).json({ success: false, error: 'Request validation failed.' });
  }
  next();
}

function apiRateLimit(req, res, next) {
  const now = Date.now();
  const key = req.ip || req.socket.remoteAddress || 'unknown';
  const window = apiWindows.get(key);
  if (!window && apiWindows.size >= 5000) {
    for (const [address, entry] of apiWindows) {
      if (entry.resetAt <= now || apiWindows.size >= 5000) apiWindows.delete(address);
      if (apiWindows.size < 4000) break;
    }
  }
  if (!window || window.resetAt <= now) {
    apiWindows.set(key, { count: 1, resetAt: now + 60_000 });
    return next();
  }
  if (window.count >= 240) return res.status(429).json({ success: false, error: 'Too many requests. Try again shortly.' });
  window.count += 1;
  return next();
}

module.exports = { requireAuth, requireRole, requireRequestHeader, apiRateLimit, readCookie };
