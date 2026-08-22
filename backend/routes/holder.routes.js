const express = require('express');
const router = express.Router();
const { registerHolder, getHolderCredentials, getHolders } = require('../controllers/holder.controller');

router.post('/register', registerHolder);
router.get('/list', getHolders);
router.get('/:holderId/credentials', getHolderCredentials);

module.exports = router;
