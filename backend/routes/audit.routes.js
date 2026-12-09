const express = require('express');
const router = express.Router();
const { getMyAuditEvents } = require('../controllers/audit.controller');
const { requireAuth } = require('../auth/middleware');

router.get('/mine', requireAuth, getMyAuditEvents);

module.exports = router;
