const express = require('express');
const router = express.Router();
const { registerIssuer, issueCredential, getIssuers, revokeCredential } = require('../controllers/issuer.controller');
const { requireAuth, requireRole } = require('../auth/middleware');

router.post('/register', requireAuth, requireRole('issuer'), registerIssuer);
router.post('/issue', requireAuth, requireRole('issuer'), issueCredential);
router.post('/revoke', requireAuth, requireRole('issuer'), revokeCredential);
router.get('/list', getIssuers);

module.exports = router;
