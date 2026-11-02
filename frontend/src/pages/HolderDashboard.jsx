import React, { useState, useEffect } from 'react';
import { registerHolderApi, getHolderCredentialsApi, getHoldersApi, deleteCredentialApi } from '../api/apiClient';
import { UserCheck, Wallet, Copy, Check, Shield, FileText, ChevronDown, ChevronUp, Trash2 } from 'lucide-react';

export default function HolderDashboard({ showToast }) {
  const [holderName, setHolderName] = useState('Rahul Sharma');
  const [holderCustomId, setHolderCustomId] = useState('HOLDER-001');
  const [searchHolderId, setSearchHolderId] = useState('HOLDER-001');
  const [credentials, setCredentials] = useState([]);
  const [registeredHolder, setRegisteredHolder] = useState(null);
  const [holdersList, setHoldersList] = useState([]);

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [copiedId, setCopiedId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  useEffect(() => {
    fetchHolders();
    fetchCredentials('HOLDER-001');
  }, []);

  const fetchHolders = async () => {
    try {
      const res = await getHoldersApi();
      if (res.success && res.holders) {
        setHoldersList(res.holders);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const fetchCredentials = async (hId) => {
    if (!hId) return;
    setLoading(true);
    try {
      const res = await getHolderCredentialsApi(hId);
      if (res.success) {
        setCredentials(res.credentials || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterHolder = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await registerHolderApi(holderName, holderCustomId);
      if (res.success) {
        setRegisteredHolder(res.holder);
        setSearchHolderId(res.holder.holderId);
        setMsg({ type: 'success', text: `Holder '${res.holder.name}' registered with DID: ${res.holder.holderDID}` });
        fetchHolders();
        fetchCredentials(res.holder.holderId);
      }
    } catch (err) {
      setMsg({ type: 'danger', text: err.response?.data?.error || err.message });
    } finally {
      setLoading(false);
    }
  };

  const copyCredId = (id) => {
    navigator.clipboard.writeText(id);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const toggleExpand = (id) => {
    setExpandedId(expandedId === id ? null : id);
  };

  const handleDeleteCredential = async (credentialId) => {
    if (!window.confirm(`Permanently delete credential ${credentialId}? This cannot be undone.`)) return;
    setDeletingId(credentialId);
    try {
      await deleteCredentialApi(credentialId);
      setCredentials((current) => current.filter((credential) => credential.credentialId !== credentialId));
      if (showToast) showToast('Credential deleted', `${credentialId} was removed from the wallet.`, 'success');
    } catch (err) {
      if (showToast) showToast('Delete failed', err.response?.data?.error || err.message, 'error');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800 }}>Holder Wallet</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Manage your Decentralized Identifier (DID) and view owned Verifiable Credentials.
        </p>
      </div>

      {msg.text && (
        <div className={`badge badge-${msg.type}`} style={{ width: '100%', padding: '12px 18px', fontSize: '0.9rem', marginBottom: 24, borderRadius: 12 }}>
          {msg.text}
        </div>
      )}

      <div className="grid-2" style={{ marginBottom: 28 }}>
        {/* Panel 1: Register Holder */}
        <div className="glass-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <UserCheck size={22} className="icon" />
              Register Identity
            </h2>
            <span className="badge badge-info">Holder Identity</span>
          </div>

          <form onSubmit={handleRegisterHolder}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input
                type="text"
                className="form-input"
                value={holderName}
                onChange={(e) => setHolderName(e.target.value)}
                placeholder="e.g. Rahul Sharma"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">Holder ID</label>
              <input
                type="text"
                className="form-input"
                value={holderCustomId}
                onChange={(e) => setHolderCustomId(e.target.value)}
                placeholder="e.g. HOLDER-001"
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              <UserCheck size={18} />
              {loading ? 'Creating Identity...' : 'Register Identity'}
            </button>
          </form>

          {registeredHolder && (
            <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Holder DID:</div>
              <div className="code-block" style={{ marginTop: 4 }}>{registeredHolder.holderDID}</div>
            </div>
          )}
        </div>

        {/* Panel 2: Wallet Query Selector */}
        <div className="glass-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Wallet size={22} className="icon" />
              Lookup Credentials
            </h2>
          </div>

          <div className="form-group">
            <label className="form-label">Select Registered Holder</label>
            <select
              className="form-select"
              value={searchHolderId}
              onChange={(e) => {
                setSearchHolderId(e.target.value);
                fetchCredentials(e.target.value);
              }}
            >
              <option value="HOLDER-001">HOLDER-001 (Rahul Sharma)</option>
              {holdersList.map((h) => (
                <option key={h.holderId} value={h.holderId}>
                  {h.holderId} - {h.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Or Type Holder ID</label>
            <div style={{ display: 'flex', gap: 10 }}>
              <input
                type="text"
                className="form-input"
                value={searchHolderId}
                onChange={(e) => setSearchHolderId(e.target.value)}
                placeholder="HOLDER-001"
              />
              <button className="btn btn-secondary" onClick={() => fetchCredentials(searchHolderId)}>
                Fetch
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Credentials List Section */}
      <div className="glass-panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <Shield size={22} />
            Owned Credentials ({credentials.length})
          </h2>
          <span className="badge badge-success">Secured in GunDB Graph</span>
        </div>

        {loading ? (
          <p style={{ color: 'var(--text-secondary)' }}>Loading credentials from GunDB P2P node...</p>
        ) : credentials.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--text-muted)' }}>
            <FileText size={48} style={{ opacity: 0.3, marginBottom: 12 }} />
            <p>No credentials found for holder ID <strong>{searchHolderId}</strong>.</p>
            <p style={{ fontSize: '0.85rem' }}>Use the Issuer Dashboard to issue a new credential.</p>
          </div>
        ) : (
          <div className="card-grid">
            {credentials.map((cred) => (
              <div key={cred.credentialId} className="cred-card">
                <div className="cred-header">
                  <span className="cred-id">{cred.credentialId}</span>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <span className="badge badge-info">{cred.schemaType || 'marksheet'}</span>
                    {cred.status === 'revoked' ? (
                      <span className="badge badge-danger">REVOKED</span>
                    ) : (
                      <span className="badge badge-success">ACTIVE</span>
                    )}
                  </div>
                </div>

                <div style={{ fontSize: '0.9rem', margin: '8px 0', color: 'var(--text-secondary)' }}>
                  Issuer: <strong>{cred.issuerId}</strong>
                </div>

                <div style={{ marginBottom: 16 }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 4 }}>Payload Summary:</div>
                  <div style={{ background: '#090d16', padding: '10px 12px', borderRadius: 8, fontSize: '0.85rem' }}>
                    {cred.data && typeof cred.data === 'object' ? (
                      Object.entries(cred.data).map(([key, val]) => (
                        <div key={key} style={{ display: 'flex', justifyContent: 'space-between', padding: '2px 0' }}>
                          <span style={{ color: 'var(--text-muted)' }}>{key}:</span>
                          <span style={{ fontWeight: 600, color: 'var(--accent-cyan)' }}>{String(val)}</span>
                        </div>
                      ))
                    ) : (
                      <span>{String(cred.data)}</span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-outline" style={{ flex: 1, padding: '8px 12px', fontSize: '0.85rem' }} onClick={() => copyCredId(cred.credentialId)}>
                    {copiedId === cred.credentialId ? <Check size={14} /> : <Copy size={14} />}
                    {copiedId === cred.credentialId ? 'Copied' : 'Share ID'}
                  </button>
                  <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: '0.85rem' }} onClick={() => toggleExpand(cred.credentialId)}>
                    {expandedId === cred.credentialId ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                  <button className="btn btn-secondary" style={{ padding: '8px 12px', fontSize: '0.85rem', color: 'var(--accent-rose)' }} onClick={() => handleDeleteCredential(cred.credentialId)} disabled={deletingId === cred.credentialId} aria-label={`Delete ${cred.credentialId}`} title="Permanently delete credential">
                    <Trash2 size={15} />
                  </button>
                </div>

                {expandedId === cred.credentialId && (
                  <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-color)' }}>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>SHA-256 Hash:</div>
                    <div className="code-block" style={{ fontSize: '0.75rem', marginBottom: 8, wordBreak: 'break-all' }}>{cred.dataHash}</div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Ed25519 Signature:</div>
                    <div className="code-block" style={{ fontSize: '0.75rem', wordBreak: 'break-all', color: 'var(--accent-emerald)' }}>{cred.signature}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
