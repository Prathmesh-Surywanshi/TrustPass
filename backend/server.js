const express = require('express');
const cors = require('cors');
require('dotenv').config();

const authRoutes = require('./routes/auth.routes');
const issuerRoutes = require('./routes/issuer.routes');
const holderRoutes = require('./routes/holder.routes');
const verifierRoutes = require('./routes/verifier.routes');
const auditRoutes = require('./routes/audit.routes');
const { requireRequestHeader, apiRateLimit } = require('./auth/middleware');

const app = express();
const siteOrigin = process.env.TRUSTPASS_ALLOWED_ORIGINS || process.env.RENDER_EXTERNAL_URL;
if (process.env.RENDER === 'true') app.set('trust proxy', 1);
const allowedOrigins = new Set((siteOrigin || 'http://localhost:3000,http://127.0.0.1:3000,http://localhost:4173')
  .split(',').map((origin) => origin.trim()).filter(Boolean));
if (process.env.NODE_ENV === 'production' && !siteOrigin) {
  throw new Error('TRUSTPASS_ALLOWED_ORIGINS must be configured in production.');
}
if (process.env.NODE_ENV === 'production' && (!/^[a-f0-9]{64}$/i.test(process.env.TRUSTPASS_KEYSTORE_KEY || '') || !/^[a-f0-9]{64}$/i.test(process.env.TRUSTPASS_DATA_KEY || ''))) {
  throw new Error('TRUSTPASS_KEYSTORE_KEY and TRUSTPASS_DATA_KEY must each be 64 hexadecimal characters in production.');
}

app.disable('x-powered-by');
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cache-Control', 'no-store');
  next();
});
app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) return callback(null, true);
    return callback(new Error('Origin is not allowed by CORS.'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-TrustPass-Request'],
}));
app.use(express.json({ limit: '1mb', strict: true }));
app.use('/api', requireRequestHeader);
app.use('/api', apiRateLimit);

app.use('/api/auth', authRoutes);
app.use('/api/issuer', issuerRoutes);
app.use('/api/holder', holderRoutes);
app.use('/api/verifier', verifierRoutes);
app.use('/api/audit', auditRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'TrustPass Backend', timestamp: new Date().toISOString() });
});

if (process.env.NODE_ENV === 'production' || process.env.TRUSTPASS_SERVE_FRONTEND === 'true') {
  const path = require('node:path');
  const fs = require('node:fs');
  const dist = path.resolve(__dirname, '../frontend/dist');
  const index = path.join(dist, 'index.html');
  fs.accessSync(index, fs.constants.R_OK);
  app.use(express.static(dist));
  app.get(['/login', '/issuer', '/holder', '/verifier', '/directory', '/audit', '/demo-test'], (_req, res) => res.sendFile(index));
  app.use('/api', (_req, res) => res.status(404).json({ success: false, error: 'Unknown API route.' }));
}

app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === 'entity.too.large') return res.status(413).json({ success: false, error: 'Request payload is too large.' });
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) return res.status(400).json({ success: false, error: 'Request body must contain valid JSON.' });
  console.error('Request failed:', error.message);
  return res.status(500).json({ success: false, error: 'The request could not be completed.' });
});

const PORT = Number(process.env.PORT || 5000);
const HOST = process.env.HOST || '127.0.0.1';
if (require.main === module) {
  app.listen(PORT, HOST, () => {
    console.log(`TrustPass backend running at http://${HOST}:${PORT}`);
  });
}

module.exports = app;
