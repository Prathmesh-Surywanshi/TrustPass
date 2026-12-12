import React, { useEffect, useState } from 'react';
import { getMyAuditEventsApi } from '../api/apiClient';
import { History, RefreshCw } from 'lucide-react';
import RecordFilters, { matchesSearch } from '../components/RecordFilters';

export default function AuditLedgerPage() {
  const [events, setEvents] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [action, setAction] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => { fetchLedger(); }, []);

  const fetchLedger = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const response = await getMyAuditEventsApi();
      if (response.success) setEvents(response.events || []);
    } catch (error) {
      setErrorMessage('Activity could not be loaded. Refresh to retry.');
    } finally {
      setLoading(false);
    }
  };

  const filteredEvents = events.filter((e) => (!action || action === e.action) &&
    matchesSearch(searchTerm, e.eventId, e.action, e.action.replaceAll('_', ' '), e.subjectId, e.subjectType));
  const verificationCount = events.filter((event) => ['credential_verified', 'issuer_group_verified'].includes(event.action)).length;
  const issuanceCount = events.filter((event) => event.action === 'credential_issued').length;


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

            <button type="button" className="btn btn-secondary" style={{ padding: '8px 12px' }} onClick={fetchLedger} aria-label="Refresh activity">
              <RefreshCw size={16} className={loading ? 'spin' : ''} />
            </button>
          </div>
        </div>
        <RecordFilters query={searchTerm} onQuery={setSearchTerm} searchLabel="Search action or record ID" filters={[
          { label: 'Actions', value: action, onChange: setAction, options: [...new Set(events.map((event) => event.action))].sort() },
        ]} />
        {errorMessage && <p role="alert">{errorMessage}</p>}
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
