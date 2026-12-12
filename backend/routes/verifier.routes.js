const express = require('express');
const router = express.Router();
const { verifyCredential, verifyIssuerGroup, getTransactions, getCredentialFields } = require('../controllers/verifier.controller');
const { requireAuth, requireRole } = require('../auth/middleware');

router.post('/verify', requireAuth, requireRole('verifier'), verifyCredential);
router.post('/verify-group', requireAuth, requireRole('verifier'), verifyIssuerGroup);
router.get('/credentials/:credentialId/fields', requireAuth, requireRole('verifier'), getCredentialFields);
router.get('/transactions/:credentialId', requireAuth, requireRole('verifier'), getTransactions);

module.exports = router;
