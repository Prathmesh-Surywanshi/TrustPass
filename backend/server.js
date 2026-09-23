const express = require('express');
const cors = require('cors');
require('dotenv').config();

const issuerRoutes = require('./routes/issuer.routes');
const holderRoutes = require('./routes/holder.routes');
const verifierRoutes = require('./routes/verifier.routes');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));

app.use('/api/issuer', issuerRoutes);
app.use('/api/holder', holderRoutes);
app.use('/api/verifier', verifierRoutes);

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'TrustPass Backend', timestamp: new Date().toISOString() });
});

app.get('/api/db-dump', async (req, res) => {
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

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`TrustPass backend running on port ${PORT}`);
});
