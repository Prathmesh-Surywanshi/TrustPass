import React, { useState } from 'react';
import { rotateIssuerKeyApi } from '../api/apiClient';

export default function IssuerKeys({ issuer, onUpdate }) {
  const [selection, setSelection] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const keys = issuer.keyHistory;
  if (!keys?.length) return null;

  async function submit(event) {
    event.preventDefault();
    const [reason, rawVersion] = selection.split('/');
    setBusy(true);
    setMessage('');
    try {
      const response = await rotateIssuerKeyApi({ password, version: Number(rawVersion), reason });
      onUpdate(response.issuer);
      setSelection('');
      setMessage('Signing key history updated.');
    } catch (error) {
      setMessage(error.response?.data?.error || 'Could not update the signing key. Refresh the profile before retrying.');
    } finally {
      setPassword('');
      setBusy(false);
    }
  }

  return <details className="glass-panel" style={{ marginTop: 24 }}>
    <summary>Manage signing keys · active v{issuer.keyVersion}</summary>
    <ul>{keys.map((key) => <li key={key.version}>v{key.version} · {key.status} · {key.did}</li>)}</ul>
    <form onSubmit={submit}>
      <label className="form-group">Key action
        <select className="form-select" required disabled={busy} value={selection} onChange={(e) => { setSelection(e.target.value); setMessage(''); }}>
          <option value="">Choose a key action</option>
          <option value={'retire/' + issuer.keyVersion}>Rotate active key v{issuer.keyVersion}</option>
          {keys.filter((key) => key.status !== 'compromised').map((key) =>
            <option key={key.version} value={'compromised/' + key.version}>Mark v{key.version} compromised</option>)}
        </select>
      </label>
      {selection && <>
        <p>{selection.startsWith('retire/') ? 'New credentials use a fresh key. Older signatures remain verifiable.' :
          'TrustPass will reject signatures from this key, including earlier credentials. Reissue affected credentials. An active key is replaced immediately.'}</p>
        <label className="form-group">Confirm your password
          <input type="password" className="form-input" autoComplete="current-password" required value={password} disabled={busy} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="btn btn-secondary" disabled={busy}>Confirm key update</button>
      </>}
      <p role="status">{message}</p>
    </form>
  </details>;
}
