import React, { useState, useEffect } from 'react';
import { registerIssuerApi, issueCredentialApi, getIssuersApi, revokeCredentialApi, rotateIssuerTokenApi } from '../api/apiClient';
import { Building2, Key, Award, CheckCircle2, Copy, Sparkles, ShieldAlert } from 'lucide-react';

export default function IssuerDashboard({ showToast }) {
  // Issuer Registration State
  const [issuerName, setIssuerName] = useState('ABC College');
  const [issuerCustomId, setIssuerCustomId] = useState('');
  const [registeredIssuer, setRegisteredIssuer] = useState(null);
  const [issuersList, setIssuersList] = useState([]);

  // Issue Credential State
  const [selectedIssuerId, setSelectedIssuerId] = useState('');
  const [holderId, setHolderId] = useState('');
  const [schemaType, setSchemaType] = useState('marksheet');
  const [dataJson, setDataJson] = useState(
    JSON.stringify({ name: 'Rahul Sharma', PCM: 89, rollNo: '2026-CS-101', issuedAt: '2026-08-11' }, null, 2)
  );

  // Revoke State
  const [revokeCredId, setRevokeCredId] = useState('');

  const [createdCred, setCreatedCred] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [issuerTokens, setIssuerTokens] = useState(() => {
    try { return JSON.parse(sessionStorage.getItem('trustpass.issuerTokens') || '{}'); } catch { return {}; }
  });
  const [issuerTokenInput, setIssuerTokenInput] = useState('');
  const [latestIssuerToken, setLatestIssuerToken] = useState('');
  const [latestIssuerTokenId, setLatestIssuerTokenId] = useState('');

  const rememberIssuerToken = (issuerId, token) => {
    const updated = { ...issuerTokens, [issuerId]: token };
    setIssuerTokens(updated);
    sessionStorage.setItem('trustpass.issuerTokens', JSON.stringify(updated));
  };

  useEffect(() => {
    fetchIssuers();
  }, []);

  const fetchIssuers = async () => {
    try {
      const res = await getIssuersApi();
      if (res.success && res.issuers) {
        setIssuersList(res.issuers);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleRegisterIssuer = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await registerIssuerApi(issuerName, issuerCustomId);
      if (res.success) {
        setRegisteredIssuer({ ...res.issuer, accessToken: res.accessToken });
        rememberIssuerToken(res.issuer.issuerId, res.accessToken);
        setIssuerTokenInput(res.accessToken);
        setLatestIssuerToken(res.accessToken);
        setLatestIssuerTokenId(res.issuer.issuerId);
        setSelectedIssuerId(res.issuer.issuerId);
        showToast('Success', `Issuer '${res.issuer.name}' registered.`, 'success');
        fetchIssuers();
      }
    } catch (err) {
      showToast('Registration Error', err.response?.data?.error || err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleIssueCredential = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      let parsedPayload;
      try {
        parsedPayload = JSON.parse(dataJson);
      } catch (jsonErr) {
        throw new Error('Invalid JSON format in Credential Data field');
      }

      const res = await issueCredentialApi({
        issuerId: selectedIssuerId,
        holderId,
        schemaType,
        data: parsedPayload,
      }, issuerTokens[selectedIssuerId] || issuerTokenInput);

      if (res.success) {
        setCreatedCred(res.credential);
        showToast('Credential Issued', `ID: ${res.credentialId} signed successfully!`, 'success');
      }
    } catch (err) {
      showToast('Issue Error', err.response?.data?.error || err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRevokeCredential = async (e) => {
    e.preventDefault();
    if (!revokeCredId) return;
    setLoading(true);
    try {
      const res = await revokeCredentialApi(revokeCredId, selectedIssuerId, issuerTokens[selectedIssuerId] || issuerTokenInput);
      if (res.success) {
        showToast('Revoked', `Credential ${revokeCredId} has been REVOKED.`, 'warning');
        setRevokeCredId('');
      }
    } catch (err) {
      showToast('Revoke Error', err.response?.data?.error || err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRotateToken = async () => {
    const token = issuerTokens[selectedIssuerId] || issuerTokenInput;
    if (!selectedIssuerId || !token) return;
    try {
      const result = await rotateIssuerTokenApi(selectedIssuerId, token);
      rememberIssuerToken(selectedIssuerId, result.accessToken);
      setIssuerTokenInput(result.accessToken);
      setLatestIssuerToken(result.accessToken);
      setLatestIssuerTokenId(selectedIssuerId);
      if (registeredIssuer?.issuerId === selectedIssuerId) setRegisteredIssuer({ ...registeredIssuer, accessToken: result.accessToken });
      showToast('Access token rotated', 'Copy and save the new token. The old token no longer works.', 'success');
    } catch (err) {
      showToast('Token rotation failed', err.response?.data?.error || err.message, 'error');
    }
  };


  const loadSample = (type) => {
    if (type === 'marksheet_pass') {
      setSchemaType('marksheet');
      setDataJson(JSON.stringify({ name: 'Rahul Sharma', PCM: 89, rollNo: '2026-CS-101', board: 'CBSE' }, null, 2));
    } else if (type === 'marksheet_fail') {
      setSchemaType('marksheet');
      setDataJson(JSON.stringify({ name: 'Priya Verma', PCM: 78, rollNo: '2026-CS-102', board: 'ICSE' }, null, 2));
    } else if (type === 'degree') {
      setSchemaType('degree');
      setDataJson(JSON.stringify({ degreeName: 'B.Tech Computer Science', year: 2026, CGPA: 8.9, university: 'SPPU' }, null, 2));
    } else if (type === 'work_experience') {
      setSchemaType('work_experience');
      setDataJson(JSON.stringify({ name: 'Amit Desai', yearsExperience: 3, company: 'TCS', role: 'Software Engineer', joinYear: 2023 }, null, 2));
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800 }}>Issuer Portal</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Register an Issuing Authority, generate Ed25519 cryptographic keys, and issue digitally signed Verifiable Credentials.
        </p>
      </div>

      {latestIssuerToken && (
        <div className="glass-panel" style={{ marginBottom: 20 }}>
          <strong>Save your new issuer access token for {latestIssuerTokenId} now</strong>
          <div className="code-block" style={{ marginTop: 8, wordBreak: 'break-all' }}>{latestIssuerToken}</div>
          <button type="button" className="btn btn-outline" style={{ marginTop: 8 }} onClick={() => copyToClipboard(latestIssuerToken)}>
            <Copy size={14} /> Copy Access Token
          </button>
        </div>
      )}

      <div className="grid-2">
        {/* Panel 1: Register Issuer */}
        <div className="glass-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Building2 size={22} className="icon" />
              1. Register Issuer Authority
            </h2>
            <span className="badge badge-info" style={{ fontWeight: 700 }}>ED25519 & DID:KEY</span>
          </div>

          <form onSubmit={handleRegisterIssuer}>
            <div className="form-group">
              <label className="form-label">ISSUER NAME / ENTITY</label>
              <input
                type="text"
                className="form-input"
                value={issuerName}
                onChange={(e) => setIssuerName(e.target.value)}
                placeholder="e.g. ABC College"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">CUSTOM ISSUER ID (OPTIONAL)</label>
              <input
                type="text"
                className="form-input"
                value={issuerCustomId}
                onChange={(e) => setIssuerCustomId(e.target.value)}
                placeholder="Optional; leave blank to generate an ID"
              />
            </div>

              <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              <Key size={18} />
              {loading ? 'Generating Keys...' : 'Register & Generate KeyPair'}
            </button>
          </form>

          {registeredIssuer && (
            <div style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent-purple)', marginBottom: 8 }}>
                ACTIVE ISSUER IDENTITY:
              </div>
              <div style={{ marginBottom: 8 }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Issuer ID: </span>
                <span className="code-block" style={{ display: 'inline-block', padding: '2px 8px' }}>{registeredIssuer.issuerId}</span>
              </div>
              <div style={{ marginBottom: 8 }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Decentralized Identifier (DID):</span>
                <div className="code-block" style={{ marginTop: 4 }}>{registeredIssuer.issuerDID}</div>
              </div>
            </div>
          )}

          <div style={{ marginTop: 24, padding: 16, background: '#fff5f5', border: '1px solid #fecaca', borderRadius: 12 }}>
            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent-rose)', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
              <ShieldAlert size={16} /> Revoke Credential
            </div>
            <form onSubmit={handleRevokeCredential} style={{ display: 'flex', gap: 8 }}>
              <input
                type="text"
                className="form-input"
                style={{ fontSize: '0.85rem', background: '#ffffff' }}
                placeholder="Target CRED-ID to Revoke"
                value={revokeCredId}
                onChange={(e) => setRevokeCredId(e.target.value)}
              />
              <button type="submit" className="btn" style={{ background: '#ffffff', borderColor: '#fca5a5', color: '#dc2626', border: '1px solid #fca5a5', fontSize: '0.8rem', padding: '8px 16px', borderRadius: 8, fontWeight: 600 }} disabled={loading || !selectedIssuerId || !(issuerTokens[selectedIssuerId] || issuerTokenInput)}>
                Revoke
              </button>
            </form>
          </div>
        </div>

        {/* Panel 2: Issue Credential Form */}
        <div className="glass-panel">
          <div className="panel-header">
            <h2 className="panel-title">
              <Award size={22} className="icon" />
              2. Issue Signed Verifiable Credential
            </h2>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => loadSample('marksheet_pass')}>
                <Sparkles size={12} /> Marksheet (89%)
              </button>
              <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => loadSample('marksheet_fail')}>
                Marksheet (78%)
              </button>
              <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => loadSample('work_experience')}>
                Work Exp (3 yrs)
              </button>
              <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => loadSample('degree')}>
                Degree (CGPA 8.9)
              </button>
            </div>
          </div>

          <form onSubmit={handleIssueCredential}>
            <div className="form-group">
              <label className="form-label">ISSUER ID</label>
              <select
                className="form-select"
                value={selectedIssuerId}
                onChange={(e) => {
                  const issuerId = e.target.value;
                  setSelectedIssuerId(issuerId);
                  setIssuerTokenInput(issuerTokens[issuerId] || '');
                }}
              >
                <option value="">Select a registered issuer</option>
                {issuersList.length === 0 ? (
                  null
                ) : (
                  issuersList.map((iss) => (
                    <option key={iss.issuerId} value={iss.issuerId}>
                      {iss.issuerId} - {iss.name}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">ISSUER ACCESS TOKEN</label>
              <input className="form-input" type="password" autoComplete="off" value={issuerTokenInput} onChange={(e) => setIssuerTokenInput(e.target.value)} placeholder="Paste the token issued when this issuer was registered" />
            </div>

            {(issuerTokens[selectedIssuerId] || issuerTokenInput) && (
              <button type="button" className="btn btn-outline" style={{ marginBottom: 12 }} onClick={handleRotateToken}>
                Rotate issuer access token
              </button>
            )}

            <div className="form-group">
              <label className="form-label">HOLDER ID (TARGET STUDENT / PERSON)</label>
              <input
                type="text"
                className="form-input"
                value={holderId}
                onChange={(e) => setHolderId(e.target.value)}
                placeholder="Enter the registered holder ID"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">SCHEMA TYPE</label>
              <select className="form-select" value={schemaType} onChange={(e) => setSchemaType(e.target.value)}>
                <option value="marksheet">Student Marksheet</option>
                <option value="degree">Degree Certificate</option>
                <option value="work_experience">Work Experience</option>
                <option value="custom">Custom Schema</option>
              </select>
            </div>

            <div className="form-group">
              <label className="form-label">CREDENTIAL PAYLOAD (JSON DATA)</label>
              <textarea
                rows={5}
                className="form-textarea"
                value={dataJson}
                onChange={(e) => setDataJson(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading || !selectedIssuerId || !(issuerTokens[selectedIssuerId] || issuerTokenInput)}>
              <Award size={18} />
              {loading ? 'Signing VC...' : 'Issue Signed Verifiable Credential'}
            </button>
          </form>
        </div>
      </div>

      {/* Output Panel for Created Credential */}
      {createdCred && (
        <div className="glass-panel" style={{ marginTop: 24, borderColor: 'var(--accent-cyan)' }}>
          <div className="panel-header">
            <h2 className="panel-title" style={{ color: 'var(--accent-cyan)' }}>
              <CheckCircle2 size={24} />
              Issued Credential Record
            </h2>
            <button className="btn btn-secondary" onClick={() => copyToClipboard(createdCred.credentialId)}>
              <Copy size={16} />
              {copied ? 'Copied ID!' : 'Copy Credential ID'}
            </button>
          </div>

          <div className="grid-2">
            <div>
              <div style={{ marginBottom: 12 }}>
                <span className="form-label">Credential ID:</span>
                <span className="code-block" style={{ fontSize: '1rem', fontWeight: 700 }}>{createdCred.credentialId}</span>
              </div>

              <div style={{ marginBottom: 12 }}>
                <span className="form-label">Issuer ID:</span>
                <span className="code-block">{createdCred.issuerId}</span>
              </div>

              <div style={{ marginBottom: 12 }}>
                <span className="form-label">Holder ID:</span>
                <span className="code-block">{createdCred.holderId}</span>
              </div>

              <div style={{ marginBottom: 12 }}>
                <span className="form-label">SHA-256 Data Hash:</span>
                <div className="code-block" style={{ color: 'var(--accent-amber)' }}>{createdCred.dataHash}</div>
              </div>
            </div>

            <div>
              <div style={{ marginBottom: 12 }}>
                <span className="form-label">Ed25519 Base64 Signature:</span>
                <div className="code-block" style={{ color: 'var(--accent-emerald)', wordBreak: 'break-all' }}>
                  {createdCred.signature}
                </div>
              </div>

              <div>
                <span className="form-label">Payload Data:</span>
                <pre className="code-block" style={{ maxHeight: 160, overflowY: 'auto' }}>
                  {JSON.stringify(createdCred.data, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
