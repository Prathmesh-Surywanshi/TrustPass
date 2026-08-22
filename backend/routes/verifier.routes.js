const express = require('express');
const router = express.Router();
const { verifyCredential, getTransactions } = require('../controllers/verifier.controller');

router.post('/verify', verifyCredential);
router.get('/transactions/:credentialId', getTransactions);

module.exports = router;
