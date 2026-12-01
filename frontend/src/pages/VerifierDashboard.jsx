import React, { useState, useEffect } from 'react';
import { verifyCredentialApi, getTransactionsApi, getCredentialFieldsApi } from '../api/apiClient';
import { SearchCheck, CheckCircle2, XCircle, ShieldAlert, History, Filter, Sparkles } from 'lucide-react';

export default function VerifierDashboard({ showToast }) {
  const [credentialId, setCredentialId] = useState('');
  const [verifierName, setVerifierName] = useState('');
  const [ruleField, setRuleField] = useState('');
  const [ruleOperator, setRuleOperator] = useState('');
  const [ruleValue, setRuleValue] = useState('');
  const [credentialFields, setCredentialFields] = useState([]);
  const [fieldsLoading, setFieldsLoading] = useState(false);
  const [fieldsError, setFieldsError] = useState('');

  const [verifyResult, setVerifyResult] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: '', text: '' });

  useEffect(() => {
    fetchTransactions();
  }, []);

  useEffect(() => {
    const normalizedCredentialId = credentialId.trim();
    setCredentialFields([]);
    setRuleField('');
    setRuleOperator('');
    setRuleValue('');
    setFieldsError('');
    setFieldsLoading(false);

    if (!normalizedCredentialId) {
      setFieldsLoading(false);
      return undefined;
    }

    if (!/^CRED-[A-Z0-9]+$/i.test(normalizedCredentialId)) {
      setFieldsLoading(false);
      return undefined;
    }

    let active = true;
    const timeoutId = setTimeout(async () => {
      setFieldsLoading(true);
      try {
        const response = await getCredentialFieldsApi(normalizedCredentialId);
        if (active) {
          setCredentialFields(response.fields || []);
          if (!response.fields?.length) setFieldsError('This credential has no selectable data fields.');
        }
      } catch (error) {
        if (active) {
          setCredentialFields([]);
          setFieldsError(error.response?.data?.error || 'Could not load fields for this credential ID.');
        }
      } finally {
        if (active) setFieldsLoading(false);
      }
    }, 350);

    return () => {
      active = false;
      clearTimeout(timeoutId);
    };
  }, [credentialId]);

  const fetchTransactions = async (cId = 'all') => {
    try {
      const res = await getTransactionsApi(cId);
      if (res.success && res.transactions) {
        setTransactions(res.transactions);
      }
    } catch (e) {
      console.error('Error fetching transactions:', e);
    }
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    const normalizedCredentialId = credentialId.trim();
    const normalizedVerifierName = verifierName.trim();
    const normalizedRuleField = ruleField.trim();
    const normalizedRuleValue = ruleValue.trim();
    const supportedOperators = ['>=', '==', '<=', '>', '<', '!='];

    if (!normalizedCredentialId) {
      setMsg({ type: 'danger', text: 'Credential ID is required.' });
      return;
    }
    if (!/^CRED-[A-Z0-9]+$/i.test(normalizedCredentialId)) {
      setMsg({ type: 'danger', text: 'Credential ID must use the format CRED-XXXXXXXX.' });
      return;
    }
    if (!normalizedVerifierName) {
      setMsg({ type: 'danger', text: 'Verifier name or organization is required.' });
      return;
    }
    if (normalizedVerifierName.length < 2) {
      setMsg({ type: 'danger', text: 'Verifier name must contain at least 2 characters.' });
      return;
    }
    if (!normalizedRuleField) {
      setMsg({ type: 'danger', text: 'Rule field is required, for example PCM or CGPA.' });
      return;
    }
    if (!credentialFields.includes(normalizedRuleField)) {
      setMsg({ type: 'danger', text: 'Select a field from the loaded credential fields.' });
      return;
    }
    if (!supportedOperators.includes(ruleOperator)) {
      setMsg({ type: 'danger', text: 'Select a valid rule operator.' });
      return;
    }
    if (!normalizedRuleValue) {
      setMsg({ type: 'danger', text: 'Rule threshold is required.' });
      return;
    }

    setLoading(true);
    setMsg({ type: '', text: '' });
    setVerifyResult(null);

    try {
      const res = await verifyCredentialApi({
        credentialId: normalizedCredentialId,
        verifierName: normalizedVerifierName,
        ruleField: normalizedRuleField,
        ruleOperator,
        ruleValue: normalizedRuleValue,
      });

      if (res.success) {
        setVerifyResult(res);
        fetchTransactions(); // Refresh transaction log
      }
    } catch (err) {
      setMsg({ type: 'danger', text: err.response?.data?.error || err.message });
    } finally {
      setLoading(false);
    }
  };

  const fillQuickRule = (field, operator, value) => {
    if (!credentialFields.includes(field)) {
      setMsg({ type: 'danger', text: `Load a credential containing the ${field} field to use this rule preset.` });
      return;
    }
    setRuleField(field);
    setRuleOperator(operator);
    setRuleValue(value);
    setMsg({ type: '', text: '' });
  };

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800 }}>Verifier Engine</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Verify issuer signatures, inspect cryptographic hashes, apply custom eligibility rules, and record transparent audit trails in millisecond speed.
        </p>
      </div>

      {msg.text && (
        <div className={`badge badge-${msg.type}`} style={{ width: '100%', padding: '12px 18px', fontSize: '0.9rem', marginBottom: 24, borderRadius: 12 }}>
          {msg.text}
        </div>
      )}

      <div className="glass-panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <SearchCheck size={22} className="icon" />
            Rule Engine & Verification Request
          </h2>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => fillQuickRule('PCM', '>=', '85')}>
              <Sparkles size={12} /> Rule: PCM &gt;= 85
            </button>
            <button type="button" className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: '0.75rem' }} onClick={() => fillQuickRule('CGPA', '>=', '8.0')}>
              Rule: CGPA &gt;= 8.0
            </button>
          </div>
        </div>

        <form onSubmit={handleVerify}>
          <div className="grid-2">
            <div>
              <div className="form-group">
                <label className="form-label">Target Credential ID</label>
                <input
                  type="text"
                  className="form-input"
                  value={credentialId}
                  onChange={(e) => {
                    setCredentialId(e.target.value);
                    setRuleField('');
                    setMsg({ type: '', text: '' });
                  }}
                  placeholder="e.g. CRED-A1B2C3D4"
                  required
                />
              </div>

              <div className="form-group">
                <label className="form-label">Verifier Name / Organization</label>
                <input
                  type="text"
                  className="form-input"
                  value={verifierName}
                  onChange={(e) => setVerifierName(e.target.value)}
                  placeholder="e.g. XYZ Tech Company"
                  required
                />
              </div>
            </div>

            <div>
              <div className="form-group">
                <label className="form-label">Rule Builder (Field, Operator, Threshold)</label>
                <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 2fr', gap: 10 }}>
                  <select
                    className="form-input"
                    value={ruleField}
                    onChange={(e) => setRuleField(e.target.value)}
                    disabled={fieldsLoading || credentialFields.length === 0}
                    required
                  >
                    <option value="">
                      {fieldsLoading
                        ? 'Loading credential fields…'
                        : credentialFields.length
                          ? 'Select credential field'
                          : credentialId.trim()
                            ? 'Enter a valid credential ID'
                            : 'Enter credential ID first'}
                    </option>
                    {credentialFields.map((field) => <option key={field} value={field}>{field}</option>)}
                  </select>
                  <select
                    className="form-select"
                    value={ruleOperator}
                    onChange={(e) => setRuleOperator(e.target.value)}
                    required
                  >
                    <option value="">Select operator</option>
                    <option value=">=">&gt;=</option>
                    <option value="==">==</option>
                    <option value="<=">&lt;=</option>
                    <option value=">">&gt;</option>
                    <option value="<">&lt;</option>
                    <option value="!=">!=</option>
                  </select>
                  <input
                    type="text"
                    className="form-input"
                    value={ruleValue}
                    onChange={(e) => setRuleValue(e.target.value)}
                    placeholder="Value (e.g. 85)"
                    required
                  />
                </div>
                {(fieldsLoading || fieldsError) && (
                  <p className={fieldsError ? 'verifier-fields-message error' : 'verifier-fields-message'}>
                    {fieldsLoading ? 'Loading available fields for this credential…' : fieldsError}
                  </p>
                )}
              </div>

              <div style={{ marginTop: 28 }}>
                <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
                  <SearchCheck size={18} />
                  {loading ? 'Verifying Cryptography & Rules...' : 'Execute Automated Verification'}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>

      {/* Verification Result Display */}
      {verifyResult && verifyResult.transaction && (
        <div className={`result-box ${verifyResult.transaction.result === 'eligible' ? 'eligible' : 'not_eligible'}`}>
          <div className="result-title">
            {verifyResult.transaction.result === 'eligible' ? (
              <>
                <CheckCircle2 size={32} color="var(--accent-emerald)" />
                <span style={{ color: 'var(--accent-emerald)' }}>✅ ELIGIBLE & VALID CREDENTIAL</span>
              </>
            ) : verifyResult.transaction.result === 'revoked' ? (
              <>
                <ShieldAlert size={32} color="var(--accent-rose)" />
                <span style={{ color: 'var(--accent-rose)' }}>🚫 CREDENTIAL REVOKED BY ISSUER</span>
              </>
            ) : (
              <>
                <XCircle size={32} color="var(--accent-rose)" />
                <span style={{ color: 'var(--accent-rose)' }}>❌ NOT ELIGIBLE / FAILED CHECK</span>
              </>
            )}
          </div>

          <div className="grid-2" style={{ marginTop: 16 }}>
            <div>
              <div style={{ marginBottom: 10 }}>
                <span className="badge badge-info" style={{ marginRight: 8 }}>Transaction ID</span>
                <span className="code-block" style={{ padding: '2px 8px' }}>{verifyResult.transaction.transactionId}</span>
              </div>

              <div style={{ marginBottom: 8 }}>
                <strong>Ed25519 Signature Verification:</strong>{' '}
                {verifyResult.verificationDetails?.signatureValid ? (
                  <span className="badge badge-success">VALID SIGNATURE</span>
                ) : (
                  <span className="badge badge-danger">INVALID SIGNATURE</span>
                )}
              </div>

              <div style={{ marginBottom: 8 }}>
                <strong>SHA-256 Anti-Tamper Check:</strong>{' '}
                {!verifyResult.verificationDetails?.tampered ? (
                  <span className="badge badge-success">INTACT (NO TAMPERING)</span>
                ) : (
                  <span className="badge badge-danger">TAMPERED DATA</span>
                )}
              </div>
            </div>

            <div>
              <div style={{ marginBottom: 8 }}>
                <strong>Rule Evaluated:</strong>{' '}
                <span className="code-block" style={{ padding: '2px 8px' }}>{verifyResult.transaction.ruleApplied}</span>
              </div>
              <div style={{ marginBottom: 8 }}>
                <strong>Actual Value in Payload:</strong>{' '}
                <span style={{ fontWeight: 700, color: 'var(--accent-cyan)' }}>
                  {verifyResult.transaction.actualValue}
                </span>
              </div>
              <div style={{ marginBottom: 8 }}>
                <strong>Final Result Status:</strong>{' '}
                <span className="code-block" style={{ textTransform: 'uppercase' }}>
                  {verifyResult.transaction.result}
                </span>
              </div>
            </div>
          </div>

          <div style={{ marginTop: 16, fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
            Logged to GunDB transparent transaction ledger at {new Date(verifyResult.transaction.checkedAt).toLocaleString()}
          </div>
        </div>
      )}

      {/* Transaction History Section */}
      <div className="glass-panel" style={{ marginTop: 32 }}>
        <div className="panel-header">
          <h2 className="panel-title">
            <History size={22} />
            Verification Transaction Ledger (Audit Trail)
          </h2>
          <button className="btn btn-secondary" style={{ padding: '6px 12px', fontSize: '0.8rem' }} onClick={() => fetchTransactions()}>
            Refresh Ledger
          </button>
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Txn ID</th>
                <th>Credential ID</th>
                <th>Verifier Name</th>
                <th>Rule Applied</th>
                <th>Signature Valid</th>
                <th>Result</th>
                <th>Checked At</th>
              </tr>
            </thead>
            <tbody>
              {transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                    No verification transactions recorded yet. Run a verification check above!
                  </td>
                </tr>
              ) : (
                transactions.map((tx) => (
                  <tr key={tx.transactionId}>
                    <td className="code-block" style={{ fontSize: '0.8rem', padding: '4px 8px' }}>{tx.transactionId}</td>
                    <td className="code-block" style={{ fontSize: '0.8rem', padding: '4px 8px' }}>{tx.credentialId}</td>
                    <td>{tx.verifierName}</td>
                    <td><span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>{tx.ruleApplied}</span></td>
                    <td>
                      {tx.signatureValid ? (
                        <span className="badge badge-success">VALID</span>
                      ) : (
                        <span className="badge badge-danger">INVALID</span>
                      )}
                    </td>
                    <td>
                      {tx.result === 'eligible' ? (
                        <span className="badge badge-success">ELIGIBLE</span>
                      ) : (
                        <span className="badge badge-danger">NOT ELIGIBLE</span>
                      )}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {new Date(tx.checkedAt).toLocaleTimeString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
