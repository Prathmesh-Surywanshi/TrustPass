const express = require('express');
const router = express.Router();
const { registerHolder, getHolderCredentials, getHolders, deleteCredential, tamperCredentialForDemo } = require('../controllers/holder.controller');

router.post('/register', registerHolder);
router.get('/list', getHolders);
router.get('/:holderId/credentials', getHolderCredentials);
router.delete('/credential/:credentialId', deleteCredential);
router.post('/tamper-demo', tamperCredentialForDemo);  // DEMO ONLY — for Part B tamper detection test

module.exports = router;

