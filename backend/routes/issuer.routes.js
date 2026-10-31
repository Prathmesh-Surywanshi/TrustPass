const express = require('express');
const router = express.Router();
const { registerIssuer, issueCredential, getIssuers, revokeCredential, rotateIssuerToken } = require('../controllers/issuer.controller');
const { requireIdentityToken } = require('../middleware/requireIdentityToken');

router.post('/register', registerIssuer);
router.post('/issue', requireIdentityToken('issuer', (req) => req.body?.issuerId), issueCredential);
router.post('/revoke', requireIdentityToken('issuer', (req) => req.body?.issuerId), revokeCredential);
router.post('/token/rotate', requireIdentityToken('issuer', (req) => req.body?.issuerId), rotateIssuerToken);
router.get('/list', getIssuers);

module.exports = router;
