const express = require('express');
const router = express.Router();
const { registerHolder, getHolderCredentials, deleteCredential, tamperCredentialForDemo } = require('../controllers/holder.controller');
const { requireAuth, requireRole } = require('../auth/middleware');

router.post('/register', requireAuth, requireRole('holder'), registerHolder);
router.get('/:holderId/credentials', requireAuth, requireRole('holder'), getHolderCredentials);
router.delete('/credential/:credentialId', requireAuth, requireRole('holder'), deleteCredential);
if (process.env.NODE_ENV !== 'production' && process.env.ENABLE_DEMO_TAMPERING === 'true') {
  router.post('/tamper-demo', requireAuth, requireRole('verifier'), tamperCredentialForDemo);
}

module.exports = router;

