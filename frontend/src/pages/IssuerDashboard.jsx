import React, { useState, useEffect } from 'react';
import IssuedHistory from '../components/IssuedHistory';
import IssuerKeys from '../components/IssuerKeys';
import { registerIssuerApi, getIssuerProfileApi, issueCredentialApi, revokeCredentialApi } from '../api/apiClient';
import { Building2, Key, Award, CheckCircle2, Copy, Sparkles, ShieldAlert, Plus, Trash2 } from 'lucide-react';

export default function IssuerDashboard({ account, onAccountUpdate, showToast }) {
  // Issuer Registration State
  const [issuerCustomId, setIssuerCustomId] = useState('');
  const [registeredIssuer, setRegisteredIssuer] = useState(null);
  const [profileError, setProfileError] = useState('');

  // Issue Credential State
  const [selectedIssuerId, setSelectedIssuerId] = useState(account.entityId || '');
  const [holderId, setHolderId] = useState('');
  const [schemaType, setSchemaType] = useState('');
  const [payloadFields, setPayloadFields] = useState([
    { id: 1, name: 'name', value: 'Demo' },
  ]);

  const [revision, refreshHistory] = React.useReducer((n) => n + 1, 0);
  // Revoke State
  const [revokeCredId, setRevokeCredId] = useState('');

  const [createdCred, setCreatedCred] = useState(null);
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState('');

  useEffect(() => {
    setSelectedIssuerId(account.entityId || '');
  }, [account.entityId]);

  useEffect(() => {
    if (!account.entityId) return;
    let active = true;
    setProfileError('');
    getIssuerProfileApi().then((response) => {
      if (active && response.issuer) setRegisteredIssuer(response.issuer);
    }).catch((error) => {
      if (active) setProfileError(error.response?.data?.error || 'Could not load your group ID. Refresh to retry.');
    });
    return () => { active = false; };
  }, [account.entityId]);

  const handleRegisterIssuer = async (e) => {
    e.preventDefault();
    const normalizedCustomId = issuerCustomId.trim();
    if (normalizedCustomId && !/^ISSUER-[A-Z0-9]{3,24}$/i.test(normalizedCustomId)) {
      showToast('Validation Error', 'Issuer ID must use the format ISSUER-XXXXXXXX.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await registerIssuerApi(account.name, normalizedCustomId);
      if (res.success) {
        setRegisteredIssuer(res.issuer);
        onAccountUpdate(res.account);
        setSelectedIssuerId(res.issuer.issuerId);
        showToast('Success', `Issuer '${res.issuer.name}' registered.`, 'success');
      }
    } catch (err) {
      showToast('Registration Error', err.response?.data?.error || err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleIssueCredential = async (e) => {
    e.preventDefault();
    const normalizedHolderId = holderId.trim();
    if (!selectedIssuerId) {
      showToast('Validation Error', 'Select a registered issuer before issuing a credential.', 'error');
      return;
    }
    if (!/^HOLDER-[A-Z0-9]+$/i.test(normalizedHolderId)) {
      showToast('Validation Error', 'Holder ID must use the format HOLDER-XXXXXXXX.', 'error');
      return;
    }
    if (!schemaType) {
      showToast('Validation Error', 'Select a credential schema type.', 'error');
      return;
    }
    setLoading(true);
    try {
      const parsedPayload = {};
      for (const field of payloadFields) {
        const name = field.name.trim();
        if (!name) {
          throw new Error('Every data row needs a field name');
        }
        if (Object.prototype.hasOwnProperty.call(parsedPayload, name)) {
          throw new Error(`Duplicate field name: ${name}`);
        }
        if (!field.value.trim()) {
          throw new Error(`Value is required for field: ${name}`);
        }
        parsedPayload[name] = convertFieldValue(field.value);
      }
      if (Object.keys(parsedPayload).length === 0) {
        throw new Error('Add at least one credential data field');
      }

      const res = await issueCredentialApi({
        issuerId: selectedIssuerId,
        holderId: normalizedHolderId,
        schemaType,
        data: parsedPayload,
      });

      if (res.success) {
        setCreatedCred(res.credential);
        refreshHistory();
        showToast('Credential Issued', `ID: ${res.credentialId} signed successfully!`, 'success');
      }
    } catch (err) {
      showToast('Issue Error', err.response?.data?.error || err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const convertFieldValue = (value) => {
    const trimmedValue = value.trim();
    if (trimmedValue === '') return '';
    if (trimmedValue === 'true') return true;
    if (trimmedValue === 'false') return false;
    if (/^-?\d+(\.\d+)?$/.test(trimmedValue)) return Number(trimmedValue);
    if ((trimmedValue.startsWith('{') && trimmedValue.endsWith('}')) || (trimmedValue.startsWith('[') && trimmedValue.endsWith(']'))) {
      try {
        return JSON.parse(trimmedValue);
      } catch {
        return trimmedValue;
      }
    }
    return trimmedValue;
  };

  const updatePayloadField = (id, property, value) => {
    setPayloadFields((fields) => fields.map((field) => (
      field.id === id ? { ...field, [property]: value } : field
    )));
  };

  const addPayloadField = () => {
    setPayloadFields((fields) => [...fields, { id: Date.now(), name: '', value: '' }]);
  };

  const removePayloadField = (id) => {
    setPayloadFields((fields) => fields.filter((field) => field.id !== id));
  };

  const setPayloadFromObject = (payload) => {
    setPayloadFields(Object.entries(payload).map(([name, value], index) => ({
      id: Date.now() + index,
      name,
      value: typeof value === 'string' ? value : JSON.stringify(value)
    })));
  };

  const handleRevokeCredential = async (e) => {
    e.preventDefault();
    const normalizedCredentialId = revokeCredId.trim();
    if (!normalizedCredentialId) {
      showToast('Validation Error', 'Enter a credential ID to revoke.', 'error');
      return;
    }
    if (!/^CRED-[A-Z0-9]+$/i.test(normalizedCredentialId)) {
      showToast('Validation Error', 'Credential ID must use the format CRED-XXXXXXXX.', 'error');
      return;
    }
    if (!selectedIssuerId) {
      showToast('Validation Error', 'Select the issuer responsible for this credential.', 'error');
      return;
    }
    setLoading(true);
    try {
      const res = await revokeCredentialApi(normalizedCredentialId, selectedIssuerId);
      if (res.success) {
        showToast('Revoked', `Credential ${normalizedCredentialId} has been REVOKED.`, 'warning');
        setRevokeCredId('');
        refreshHistory();
      }
    } catch (err) {
      showToast('Revoke Error', err.response?.data?.error || err.message, 'error');
    } finally {
      setLoading(false);
    }
  };


  const loadSample = (type) => {
    if (type === 'marksheet_pass') {
      setSchemaType('marksheet');
      setPayloadFromObject({ name: 'Rahul Sharma', PCM: 89, rollNo: '2026-CS-101', board: 'CBSE' });
    } else if (type === 'marksheet_fail') {
      setSchemaType('marksheet');
      setPayloadFromObject({ name: 'Priya Verma', PCM: 78, rollNo: '2026-CS-102', board: 'ICSE' });
    } else if (type === 'degree') {
      setSchemaType('degree');
      setPayloadFromObject({ degreeName: 'B.Tech Computer Science', year: 2026, CGPA: 8.9, university: 'SPPU' });
    } else if (type === 'work_experience') {
      setSchemaType('work_experience');
      setPayloadFromObject({ name: 'Amit Desai', yearsExperience: 3, company: 'TCS', role: 'Software Engineer', joinYear: 2023 });
    }
  };

  const copyToClipboard = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(text);
      setTimeout(() => setCopiedId((current) => current === text ? '' : current), 2000);
    } catch {
      showToast('Copy failed', 'Select the displayed ID and copy it manually.', 'error');
    }
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800 }}>Issuer Portal</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Register an Issuing Authority, generate Ed25519 cryptographic keys, and issue digitally signed Verifiable Credentials.
        </p>
      </div>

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

          {!account.entityId ? <form onSubmit={handleRegisterIssuer}>
            <div className="form-group">
              <label className="form-label">ISSUER NAME / ENTITY</label>
              <input
                type="text"
                className="form-input"
                value={account.name}
                readOnly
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
                placeholder="e.g. ISSUER-001"
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
              <Key size={18} />
              {loading ? 'Generating Keys...' : 'Register & Generate KeyPair'}
            </button>
          </form> : <div className="holder-result">
            <div className="holder-result-label"><CheckCircle2 size={14} /> Organization profile linked</div>
            <div className="holder-result-value">{account.entityId}</div>
          </div>}

          {(registeredIssuer || account.entityId) && (
            <div style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border-color)' }}>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--accent-purple)', marginBottom: 8 }}>
                ACTIVE ISSUER IDENTITY:
              </div>
              <div style={{ marginBottom: 8 }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Issuer ID: </span>
                <span className="code-block" style={{ display: 'inline-block', padding: '2px 8px' }}>{account.entityId}</span>
              </div>
              <div style={{ marginBottom: 12 }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Stable Group Credential ID (share with verifiers):</span>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 4, flexWrap: 'wrap' }}>
                  <span className="code-block" style={{ display: 'inline-block', padding: '6px 10px' }}>{registeredIssuer?.groupCredentialId || profileError || 'Loading group ID...'}</span>
                  <button type="button" className="btn btn-secondary" disabled={!registeredIssuer?.groupCredentialId} onClick={() => copyToClipboard(registeredIssuer.groupCredentialId)}>
                    <Copy size={14} />{copiedId === registeredIssuer?.groupCredentialId ? 'Copied' : 'Copy Group ID'}
                  </button>
                </div>
                <small style={{ color: 'var(--text-muted)' }}>This ID stays the same as you add students. Verifiers can use it to check aggregate eligibility across your issuer credentials.</small>
              </div>
              <div style={{ marginBottom: 8 }}>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Decentralized Identifier (DID):</span>
                <div className="code-block" style={{ marginTop: 4 }}>{registeredIssuer?.issuerDID || 'Signing identity is linked to this account.'}</div>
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
                id="revoke-credential-id" placeholder="Target CRED-ID to Revoke"
                value={revokeCredId}
                onChange={(e) => setRevokeCredId(e.target.value)}
              />
              <button type="submit" className="btn" style={{ background: '#ffffff', borderColor: '#fca5a5', color: '#dc2626', border: '1px solid #fca5a5', fontSize: '0.8rem', padding: '8px 16px', borderRadius: 8, fontWeight: 600 }} disabled={loading || !account.entityId}>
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
              <input className="form-input" value={account.entityId || 'Register your issuer profile first'} readOnly required />
            </div>

            <div className="form-group">
              <label className="form-label">HOLDER ID (TARGET STUDENT / PERSON)</label>
              <input
                type="text"
                className="form-input"
                value={holderId}
                onChange={(e) => setHolderId(e.target.value)}
                placeholder="e.g. HOLDER-001"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label">SCHEMA TYPE</label>
              <select className="form-select" value={schemaType} onChange={(e) => setSchemaType(e.target.value)} required>
                <option value="">Select a schema type</option>
                <option value="marksheet">Student Marksheet</option>
                <option value="degree">Degree Certificate</option>
                <option value="work_experience">Work Experience</option>
                <option value="custom">Custom Schema</option>
              </select>
            </div>

            <div className="form-group payload-builder">
              <div className="payload-builder-header">
                <div>
                  <label className="form-label">CREDENTIAL DATA</label>
                  <p className="payload-help">Add simple fields. TrustPass converts them to JSON automatically.</p>
                </div>
                <button type="button" className="btn btn-secondary payload-add-button" onClick={addPayloadField}>
                  <Plus size={15} /> New data
                </button>
              </div>
              <div className="payload-fields">
                {payloadFields.map((field, index) => (
                  <div className="payload-field-row" key={field.id}>
                    <span className="payload-row-number">{index + 1}</span>
                    <input
                      type="text"
                      className="form-input"
                      value={field.name}
                      onChange={(e) => updatePayloadField(field.id, 'name', e.target.value)}
                      placeholder="Field name (e.g. name)"
                      aria-label={`Data field ${index + 1} name`}
                      required
                    />
                    <input
                      type="text"
                      className="form-input"
                      value={field.value}
                      onChange={(e) => updatePayloadField(field.id, 'value', e.target.value)}
                      placeholder="Value"
                      aria-label={`Data field ${index + 1} value`}
                    />
                    <button
                      type="button"
                      className="payload-remove-button"
                      onClick={() => removePayloadField(field.id)}
                      disabled={payloadFields.length === 1}
                      aria-label={`Remove data field ${index + 1}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
              <div className="payload-preview">
                <div className="payload-preview-heading">Generated data preview <span>JSON</span></div>
                <pre>{JSON.stringify(payloadFields.reduce((result, field) => {
                  if (field.name.trim()) result[field.name.trim()] = convertFieldValue(field.value);
                  return result;
                }, {}), null, 2)}</pre>
              </div>
            </div>

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading || !account.entityId}>
              <Award size={18} />
              {loading ? 'Signing VC...' : 'Issue Signed Verifiable Credential'}
            </button>
          </form>
        </div>
      </div>

      {registeredIssuer && <IssuerKeys issuer={registeredIssuer} onUpdate={setRegisteredIssuer} />}
      {account.entityId && <IssuedHistory revision={revision} refresh={refreshHistory} copy={copyToClipboard} copiedId={copiedId}
        selectForRevocation={(id) => {
          setRevokeCredId(id);
          document.getElementById('revoke-credential-id')?.focus();
        }} />}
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
              {copiedId === createdCred.credentialId ? 'Copied ID!' : 'Copy Credential ID'}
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
