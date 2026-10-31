const express = require('express');
const router = express.Router();
const { registerHolder, getHolderCredentials, getHolders, deleteCredential, tamperCredentialForDemo, rotateHolderToken } = require('../controllers/holder.controller');
const { requireIdentityToken } = require('../middleware/requireIdentityToken');

router.post('/register', registerHolder);
router.get('/list', getHolders);
router.get('/:holderId/credentials', requireIdentityToken('holder', (req) => req.params.holderId), getHolderCredentials);
router.delete('/credential/:credentialId', requireIdentityToken('holder', (req) => req.body?.holderId), deleteCredential);
router.post('/token/rotate', requireIdentityToken('holder', (req) => req.body?.holderId), rotateHolderToken);
router.post('/tamper-demo', tamperCredentialForDemo);  // DEMO ONLY — for Part B tamper detection test

module.exports = router;

