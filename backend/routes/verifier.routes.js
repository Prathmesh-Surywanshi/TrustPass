const express = require('express');
const router = express.Router();
const { verifyCredential, getTransactions, getCredentialFields } = require('../controllers/verifier.controller');

router.post('/verify', verifyCredential);
router.get('/credentials/:credentialId/fields', getCredentialFields);
router.get('/transactions/:credentialId', getTransactions);

module.exports = router;
