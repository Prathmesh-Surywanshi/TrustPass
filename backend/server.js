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

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`TrustPass backend running on port ${PORT}`);
});
