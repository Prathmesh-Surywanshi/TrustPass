import React, { useEffect, useState } from 'react';
import { getIssuedCredentialsApi } from '../api/apiClient';
import RecordFilters, { useCredentialFilters } from './RecordFilters';

export default function IssuedHistory({ revision, refresh, copy, copiedId, selectForRevocation }) {
  const [issued, setIssued] = useState([]);
  const [status, setStatus] = useState('Loading issued credentials…');
  const { visible, controls } = useCredentialFilters(issued);
  useEffect(() => {
    let current = true;
    setStatus('Loading issued credentials…');
    getIssuedCredentialsApi().then(({ credentials }) => {
      if (current) { setIssued(credentials); setStatus(''); }
    }).catch(() => { if (current) setStatus('Could not load issued credentials. Refresh to retry.'); });
    return () => { current = false; };
  }, [revision]);

  return <section className="glass-panel" style={{ marginTop: 24 }}>
    <div className="panel-header"><h2 className="panel-title">Issued credentials</h2>
      <button className="btn btn-secondary" onClick={refresh}>Refresh history</button>
    </div>
    <RecordFilters {...controls} searchLabel="Search credential or holder ID" />
    {status ? <p role="status">{status}</p> : visible.length ? <div className="table-wrapper"><table className="data-table">
      <thead><tr><th>Credential ID</th><th>Holder</th><th>Schema</th><th>Status</th><th>Signing key</th><th>Issued</th><th>Actions</th></tr></thead>
      <tbody>{visible.map((record) => <tr key={record.credentialId}>
        <td>{record.credentialId}</td><td>{record.holderId}</td><td>{record.schemaType}</td><td>{record.status}</td>
        <td>v{record.signingKeyVersion}</td><td>{new Date(record.issuedAt).toLocaleDateString()}</td><td>
          <button className="btn btn-secondary" onClick={() => copy(record.credentialId)}>{copiedId === record.credentialId ? 'Copied' : 'Copy ID'}</button>
          {record.status === 'active' && <button className="btn btn-secondary" onClick={() => selectForRevocation(record.credentialId)}>Select for revocation</button>}
        </td></tr>)}</tbody>
    </table></div> : <p>{issued.length ? 'No issued credentials match your filters.' : 'Your issued credentials will appear here.'}</p>}
  </section>;
}
