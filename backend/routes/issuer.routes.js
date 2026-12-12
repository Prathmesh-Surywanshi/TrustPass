const express = require('express');
const router = express.Router();
const { registerIssuer, getIssuerProfile, getIssuedCredentials, issueCredential, getIssuers, revokeCredential, rotateKey } = require('../controllers/issuer.controller');
const { requireAuth, requireRole } = require('../auth/middleware');

router.post('/register', requireAuth, requireRole('issuer'), registerIssuer);
router.get('/profile', requireAuth, requireRole('issuer'), getIssuerProfile);
router.post('/keys/rotate', requireAuth, requireRole('issuer'), rotateKey);
router.get('/credentials', requireAuth, requireRole('issuer'), getIssuedCredentials);
router.post('/issue', requireAuth, requireRole('issuer'), issueCredential);
router.post('/revoke', requireAuth, requireRole('issuer'), revokeCredential);
router.get('/list', getIssuers);

module.exports = router;
