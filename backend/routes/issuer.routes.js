const express = require('express');
const router = express.Router();
const { registerIssuer, issueCredential, getIssuers, revokeCredential } = require('../controllers/issuer.controller');

router.post('/register', registerIssuer);
router.post('/issue', issueCredential);
router.post('/revoke', revokeCredential);
router.get('/list', getIssuers);

module.exports = router;
