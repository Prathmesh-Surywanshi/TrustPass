import React, { useState, useEffect } from 'react';
import { registerHolderApi, getHolderCredentialsApi, getHoldersApi } from '../api/apiClient';
import { UserCheck, Wallet, Copy, Check, Shield, FileText, ChevronDown, ChevronUp } from 'lucide-react';

export default function HolderDashboard({ showToast }) {
  const [holderName, setHolderName] = useState('');
  const [holderCustomId, setHolderCustomId] = useState('');
  const [searchHolderId, setSearchHolderId] = useState('');
  const [credentials, setCredentials] = useState([]);
  const [registeredHolder, setRegisteredHolder] = useState(null);
  const [holdersList, setHoldersList] = useState([]);

  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [copiedId, setCopiedId] = useState(null);
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    fetchHolders();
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
    const normalizedHolderId = hId.trim();
    if (!normalizedHolderId) {
      setMsg({ type: 'danger', text: 'Enter a Holder ID to look up credentials.' });
      return;
    }
    if (!/^HOLDER-[A-Z0-9]+$/i.test(normalizedHolderId)) {
      setMsg({ type: 'danger', text: 'Holder ID must use the format HOLDER-XXXXXXXX.' });
      return;
    }
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await getHolderCredentialsApi(normalizedHolderId);
      if (res.success) {
        setCredentials(res.credentials || []);
      }
    } catch (err) {
      setCredentials([]);
      setMsg({ type: 'danger', text: err.response?.data?.error || err.message || 'Unable to load credentials.' });
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterHolder = async (e) => {
    e.preventDefault();
    const normalizedName = holderName.trim();
    const normalizedHolderId = holderCustomId.trim();
    if (normalizedName.length < 2) {
      setMsg({ type: 'danger', text: 'Full name must contain at least 2 characters.' });
      return;
    }
    if (!/^[\p{L}][\p{L}\s.'-]*$/u.test(normalizedName)) {
      setMsg({ type: 'danger', text: 'Full name can contain letters, spaces, apostrophes, periods, and hyphens only.' });
      return;
    }
    if (!/^HOLDER-[A-Z0-9]+$/i.test(normalizedHolderId)) {
      setMsg({ type: 'danger', text: 'Holder ID must use the format HOLDER-XXXXXXXX.' });
      return;
    }
    setLoading(true);
    setMsg({ type: '', text: '' });
    try {
      const res = await registerHolderApi(normalizedName, normalizedHolderId);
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

      <div className="holder-workspace-grid" style={{ marginBottom: 28 }}>
        {/* Panel 1: Register Holder */}
        <div className="glass-panel holder-panel holder-register-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <UserCheck size={22} className="icon" />
              Register Identity
            </h2>
            <span className="holder-step">01</span>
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
            <div className="holder-result">
              <div className="holder-result-label"><Check size={14} /> Identity created</div>
              <div className="holder-result-value">{registeredHolder.holderDID}</div>
            </div>
          )}
        </div>

        {/* Panel 2: Wallet Query Selector */}
        <div className="glass-panel holder-panel holder-lookup-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Wallet size={22} className="icon" />
              Lookup Credentials
            </h2>
            <span className="holder-step">02</span>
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
              <option value="">Select a registered holder</option>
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
              <button type="button" className="btn btn-secondary" onClick={() => fetchCredentials(searchHolderId)}>
                Fetch
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Credentials List Section */}
      <div className="glass-panel holder-credentials-panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <Shield size={22} />
            Owned Credentials ({credentials.length})
          </h2>
          <span className="holder-sync-status"><span /> GunDB synchronized</span>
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
              <div key={cred.credentialId} className={`cred-card cred-card-${cred.status === 'revoked' ? 'revoked' : 'active'}`}>
                <div className="cred-header">
                  <div className="cred-identity">
                    <span className="cred-kicker">Credential ID</span>
                    <span className="cred-id">{cred.credentialId}</span>
                  </div>
                  <div className="cred-statuses">
                    <span className="badge badge-info">{cred.schemaType || 'marksheet'}</span>
                    {cred.status === 'revoked' ? (
                      <span className="badge badge-danger">REVOKED</span>
                    ) : (
                      <span className="badge badge-success">ACTIVE</span>
                    )}
                  </div>
                </div>

                <div className="cred-issuer">
                  <span>Issued by</span><strong>{cred.issuerId}</strong>
                </div>

                <div className="cred-payload-wrap">
                  <div className="cred-section-label">Payload summary</div>
                  <div className="cred-payload">
                    {cred.data && typeof cred.data === 'object' ? (
                      Object.entries(cred.data).map(([key, val]) => (
                        <div key={key} className="cred-payload-row">
                          <span>{key}</span>
                          <strong>{String(val)}</strong>
                        </div>
                      ))
                    ) : (
                      <span>{String(cred.data)}</span>
                    )}
                  </div>
                </div>

                <div className="cred-actions">
                  <button className="btn btn-outline" onClick={() => copyCredId(cred.credentialId)}>
                    {copiedId === cred.credentialId ? <Check size={14} /> : <Copy size={14} />}
                    {copiedId === cred.credentialId ? 'Copied' : 'Share ID'}
                  </button>
                  <button className="btn btn-secondary cred-expand" aria-label="Toggle credential details" onClick={() => toggleExpand(cred.credentialId)}>
                    {expandedId === cred.credentialId ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                  </button>
                </div>

                {expandedId === cred.credentialId && (
                  <div className="cred-details">
                    <div className="cred-section-label">SHA-256 hash</div>
                    <div className="code-block">{cred.dataHash}</div>
                    <div className="cred-section-label">Ed25519 signature</div>
                    <div className="code-block cred-signature">{cred.signature}</div>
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
