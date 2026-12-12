const { getOwnAuditEvents } = require('../audit/auditLog');

async function getMyAuditEvents(req, res) {
  try {
    const events = await getOwnAuditEvents(req.user.id);
    return res.json({ success: true, events });
  } catch (error) {
    console.error('Could not read personal audit events:', error.message);
    return res.status(500).json({ success: false, error: 'Activity history is unavailable.' });
  }
}

module.exports = { getMyAuditEvents };
