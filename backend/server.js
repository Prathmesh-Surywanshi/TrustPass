const express = require('express');
const cors = require('cors');
require('dotenv').config();

const issuerRoutes = require('./routes/issuer.routes');
const holderRoutes = require('./routes/holder.routes');
const verifierRoutes = require('./routes/verifier.routes');

const app = express();
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
if (process.env.NODE_ENV === 'production' && (!process.env.CORS_ORIGIN || allowedOrigins.includes('*'))) {
  throw new Error('Set CORS_ORIGIN to one or more explicit frontend origins in production.');
}
app.use(cors({ origin: (origin, callback) => {
  if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
  return callback(new Error('Origin not allowed by TrustPass CORS policy.'));
} }));
app.use(express.json({ limit: '1mb' }));

app.use('/api/issuer', issuerRoutes);
app.use('/api/holder', holderRoutes);
app.use('/api/verifier', verifierRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'TrustPass Backend', timestamp: new Date().toISOString() });
});

app.get('/api/db-dump', async (req, res) => {
  if (process.env.NODE_ENV === 'production') return res.sendStatus(404);
  const { getGunCollection } = require('./db/gunSetup');
  try {
    const issuers = await getGunCollection('issuers');
    const holders = await getGunCollection('holders');
    const credentials = await getGunCollection('credentials');
    const transactions = await getGunCollection('transactions');

    const parsedCreds = credentials.map((c) => {
      let d = c.data;
      if (typeof c.data === 'string') {
        try { d = JSON.parse(c.data); } catch(e){}
      }
      return { ...c, data: d };
    });

    res.json({
      success: true,
      summary: {
        issuersCount: issuers.length,
        holdersCount: holders.length,
        credentialsCount: credentials.length,
        transactionsCount: transactions.length,
      },
      collections: {
        issuers,
        holders,
        credentials: parsedCreds,
        transactions,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = Number.isInteger(err.status) && err.status >= 400 ? err.status : 500;
  if (status >= 500) console.error('Unhandled API error:', err);
  const message = status === 400
    ? 'Invalid JSON request body.'
    : status === 413
      ? 'Request body is too large.'
      : 'Request failed.';
  return res.status(status).json({ success: false, error: message });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`TrustPass backend running on port ${PORT}`);
});
