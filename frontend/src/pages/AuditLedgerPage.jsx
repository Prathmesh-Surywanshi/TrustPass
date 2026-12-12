import React, { useEffect, useState } from 'react';
import { getMyAuditEventsApi } from '../api/apiClient';
import { History, RefreshCw, Search } from 'lucide-react';

export default function AuditLedgerPage() {
  const [events, setEvents] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => { fetchLedger(); }, []);

  const fetchLedger = async () => {
    setLoading(true);
    try {
      const response = await getMyAuditEventsApi();
      if (response.success) setEvents(response.events || []);
    } catch (error) {
      console.error('Could not load personal activity:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredEvents = events.filter((event) => [event.eventId, event.action, event.subjectId, event.subjectType]
    .some((value) => String(value || '').toLowerCase().includes(searchTerm.toLowerCase())));
  const verificationCount = events.filter((event) => ['credential_verified', 'issuer_group_verified'].includes(event.action)).length;
  const issuanceCount = events.filter((event) => event.action === 'credential_issued').length;
  const changeCount = events.filter((event) => ['credential_revoked', 'credential_deleted'].includes(event.action)).length;

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800 }}>My Activity</h1>
        <p style={{ color: 'var(--text-secondary)' }}>A private history of actions performed by your signed-in account.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 20, marginBottom: 28 }}>
        {[
          ['Recorded actions', events.length, 'var(--accent-cyan)'],
          ['Credentials issued', issuanceCount, 'var(--accent-purple)'],
          ['Verifications', verificationCount, 'var(--accent-blue)'],
        ].map(([label, count, color]) => (
          <div className="glass-panel" style={{ padding: 20, marginBottom: 0 }} key={label}>
            <div style={{ fontSize: '.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>{label}</div>
            <div style={{ fontSize: '2rem', fontWeight: 800, color, marginTop: 4 }}>{count}</div>
          </div>
        ))}
      </div>

      <div className="glass-panel">
        <div className="panel-header">
          <h2 className="panel-title"><History size={22} /> Account activity</h2>
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ position: 'relative', width: 260 }}>
              <input type="text" className="form-input" style={{ padding: '8px 12px 8px 36px', fontSize: '.85rem' }}
                placeholder="Search action or record ID" value={searchTerm} onChange={(event) => setSearchTerm(event.target.value)} />
              <Search size={16} style={{ position: 'absolute', left: 12, top: 10, color: 'var(--text-muted)' }} />
            </div>
            <button type="button" className="btn btn-secondary" style={{ padding: '8px 12px' }} onClick={fetchLedger} aria-label="Refresh activity">
              <RefreshCw size={16} className={loading ? 'spin' : ''} />
            </button>
          </div>
        </div>
        <div className="table-wrapper">
          <table className="data-table">
            <thead><tr><th>Event</th><th>Action</th><th>Record type</th><th>Record ID</th><th>Role</th><th>Time</th></tr></thead>
            <tbody>
              {filteredEvents.length === 0 ? <tr><td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>No activity records match your query.</td></tr> :
                filteredEvents.map((event) => (
                  <tr key={event.eventId}>
                    <td><span className="code-block" style={{ fontSize: '.8rem', padding: '2px 6px' }}>{event.eventId}</span></td>
                    <td style={{ fontWeight: 650 }}>{event.action.replaceAll('_', ' ')}</td>
                    <td>{event.subjectType}</td>
                    <td><span className="code-block" style={{ fontSize: '.8rem', padding: '2px 6px' }}>{event.subjectId}</span></td>
                    <td><span className="badge badge-info">{event.actorRole}</span></td>
                    <td style={{ fontSize: '.8rem', color: 'var(--text-muted)' }}>{new Date(event.occurredAt).toLocaleString()}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
