const { gun, getGunCollection } = require('../db/gunSetup');
const { randomUUID } = require('crypto');

function recordAuditEvent(user, action, subjectType, subjectId) {
  const eventId = `AUDIT-${randomUUID().replace(/-/g, '').slice(0, 16).toUpperCase()}`;
  const event = {
    eventId,
    actorAccountId: user.id,
    actorRole: user.role,
    action,
    subjectType,
    subjectId: String(subjectId || '').slice(0, 100),
    occurredAt: new Date().toISOString(),
  };
  try {
    gun.get('audit_events').get(eventId).put(event);
    gun.get('audit_events_by_account').get(user.id).get(eventId).put(event);
  } catch (error) {
    console.error('Audit event write failed:', error.message);
  }
  return event;
}

async function getOwnAuditEvents(accountId) {
  const events = await getGunCollection(`audit_events_by_account/${accountId}`);
  return events.filter((event) => event.actorAccountId === accountId)
    .sort((a, b) => new Date(b.occurredAt) - new Date(a.occurredAt))
    .slice(0, 200);
}

module.exports = { recordAuditEvent, getOwnAuditEvents };
