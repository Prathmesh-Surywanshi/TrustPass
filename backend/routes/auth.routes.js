const express = require('express');
const router = express.Router();
const {
  registerAccount, authenticate, createSession, getSessionAccount, destroySession, sessionLifetimeMs,
} = require('../auth/authStore');
const { requireAuth, readCookie } = require('../auth/middleware');

const attempts = new Map();
function rateLimit(req, res, next) {
  const now = Date.now();
  const key = `${req.ip}:${req.path}`;
  const current = attempts.get(key);
  if (!current && attempts.size >= 5000) {
    for (const [address, entry] of attempts) {
      if (entry.resetAt <= now || attempts.size >= 5000) attempts.delete(address);
      if (attempts.size < 4000) break;
    }
  }
  if (!current || current.resetAt <= now) {
    attempts.set(key, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return next();
  }
  const maximum = req.path === '/register' ? 5 : 10;
  if (current.count >= maximum) return res.status(429).json({ success: false, error: 'Too many attempts. Try again in a few minutes.' });
  current.count += 1;
  return next();
}

function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `trustpass_session=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(sessionLifetimeMs / 1000)}${secure}`);
}

router.post('/register', rateLimit, (req, res) => {
  try {
    const account = registerAccount(req.body || {});
    const token = createSession(account.id);
    setSessionCookie(res, token);
    return res.status(201).json({ success: true, account });
  } catch (error) {
    return res.status(error.status || 500).json({ success: false, error: error.status ? error.message : 'Could not create the account.' });
  }
});

router.post('/login', rateLimit, (req, res) => {
  const { email, password, role } = req.body || {};
  const account = authenticate(email, password);
  if (!account || (role && account.role !== role)) {
    return res.status(401).json({ success: false, error: 'Email, password, or selected role is incorrect.' });
  }
  setSessionCookie(res, createSession(account.id));
  return res.json({ success: true, account });
});

router.get('/me', requireAuth, (req, res) => res.json({ success: true, account: req.user }));

router.post('/logout', requireAuth, (req, res) => {
  destroySession(readCookie(req, 'trustpass_session'));
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `trustpass_session=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure}`);
  return res.json({ success: true });
});

module.exports = router;
