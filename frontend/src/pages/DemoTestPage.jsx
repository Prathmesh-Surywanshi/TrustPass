import React, { useState } from 'react';
import { deleteCredentialApi, tamperCredentialDemoApi, verifyCredentialApi } from '../api/apiClient';
import { FlaskConical, ShieldAlert, Trash2, AlertTriangle, CheckCircle2, XCircle, Copy, Check } from 'lucide-react';

export default function DemoTestPage({ showToast }) {
  // Tamper Test State (Part B)
  const [tamperCredId, setTamperCredId] = useState('');
  const [tamperField, setTamperField] = useState('PCM');
  const [tamperValue, setTamperValue] = useState('99');
  const [tamperResult, setTamperResult] = useState(null);
  const [tamperLoading, setTamperLoading] = useState(false);

  // Post-tamper verify state
  const [verifyAfterTamper, setVerifyAfterTamper] = useState(null);
  const [verifyLoading, setVerifyLoading] = useState(false);

  // GDPR Delete State
  const [deleteCredId, setDeleteCredId] = useState('');
  const [deleteHolderId, setDeleteHolderId] = useState('');
  const [deleteHolderToken, setDeleteHolderToken] = useState('');
  const [deleteResult, setDeleteResult] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const [copiedId, setCopiedId] = useState(false);

  const handleTamper = async () => {
    if (!tamperCredId) return;
    setTamperLoading(true);
    setTamperResult(null);
    setVerifyAfterTamper(null);
    try {
      const res = await tamperCredentialDemoApi(tamperCredId, tamperField, tamperValue);
      setTamperResult(res);
      showToast?.('⚠️ Data Tampered', `Field ${tamperField} changed to ${tamperValue} WITHOUT re-signing`, 'error');
    } catch (err) {
      setTamperResult({ success: false, message: err.response?.data?.error || err.message });
    } finally {
      setTamperLoading(false);
    }
  };

  const handleVerifyAfterTamper = async () => {
    if (!tamperCredId) return;
    setVerifyLoading(true);
    try {
      const res = await verifyCredentialApi({
        credentialId: tamperCredId,
        verifierName: 'Tamper-Detection-Test',
        ruleField: 'PCM',
        ruleOperator: '>=',
        ruleValue: '85',
      });
      setVerifyAfterTamper(res);
      const wasCaught = res.verificationDetails?.tampered;
      showToast?.(
        wasCaught ? '✅ Tamper Caught!' : '❌ Tamper NOT Caught!',
        wasCaught ? 'SHA-256 hash mismatch detected correctly.' : 'WARNING: System failed to detect tampered data!',
        wasCaught ? 'success' : 'error'
      );
    } catch (err) {
      setVerifyAfterTamper({ error: err.response?.data?.error || err.message });
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteCredId) return;
    setDeleteLoading(true);
    setDeleteResult(null);
    try {
      const res = await deleteCredentialApi(deleteCredId, deleteHolderId, deleteHolderToken);
      setDeleteResult(res);
      showToast?.('Credential Deleted', `GDPR erasure: ${deleteCredId} removed from GunDB.`, 'info');
    } catch (err) {
      setDeleteResult({ success: false, message: err.response?.data?.error || err.message });
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div>
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 12 }}>
          <FlaskConical size={32} color="var(--accent-amber)" />
          Demo Test Lab
        </h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: 8 }}>
          Run all 8 parts of the pre-demo test checklist. Use this page to demonstrate tamper detection (Part B), GDPR erasure, and edge case behavior to your examiners.
        </p>
      </div>

      {/* PART B — Tamper Detection */}
      <div className="glass-panel" style={{ borderColor: 'rgba(244,63,94,0.3)', marginBottom: 24 }}>
        <div className="panel-header">
          <h2 className="panel-title">
            <ShieldAlert size={22} color="var(--accent-rose)" />
            Part B — Tamper Detection Test
          </h2>
          <span className="badge badge-danger">MOST CRITICAL TEST</span>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 20, padding: '12px 16px', background: 'rgba(244,63,94,0.08)', borderRadius: 8, borderLeft: '3px solid var(--accent-rose)' }}>
          <strong>Step 1:</strong> Enter a valid Credential ID and click "Tamper Data" — this changes the data WITHOUT re-signing.<br />
          <strong>Step 2:</strong> Click "Verify After Tamper" — the SHA-256 hash mismatch must be detected and verification must FAIL.
        </p>

        <div className="grid-2">
          <div>
            <div className="form-group">
              <label className="form-label">Target Credential ID (must be an existing CRED-*)</label>
              <input
                type="text"
                className="form-input"
                value={tamperCredId}
                onChange={(e) => setTamperCredId(e.target.value)}
                placeholder="e.g. CRED-A1B2C3D4"
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div className="form-group">
                <label className="form-label">Field to Tamper</label>
                <input className="form-input" value={tamperField} onChange={(e) => setTamperField(e.target.value)} placeholder="e.g. PCM" />
              </div>
              <div className="form-group">
                <label className="form-label">New Fake Value</label>
                <input className="form-input" value={tamperValue} onChange={(e) => setTamperValue(e.target.value)} placeholder="e.g. 99" />
              </div>
            </div>
            <button className="btn btn-secondary" style={{ width: '100%', borderColor: 'var(--accent-rose)', color: 'var(--accent-rose)', marginBottom: 10 }} onClick={handleTamper} disabled={tamperLoading || !tamperCredId}>
              <AlertTriangle size={16} />
              {tamperLoading ? 'Tampering...' : 'Step 1: Tamper Data (No Re-sign)'}
            </button>
            {tamperResult && (
              <button className="btn btn-primary" style={{ width: '100%' }} onClick={handleVerifyAfterTamper} disabled={verifyLoading}>
                <ShieldAlert size={16} />
                {verifyLoading ? 'Verifying...' : 'Step 2: Verify — Should Fail!'}
              </button>
            )}
          </div>

          <div>
            {tamperResult && (
              <div style={{ background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.3)', borderRadius: 12, padding: 16, marginBottom: 12 }}>
                <div style={{ fontWeight: 700, color: 'var(--accent-rose)', marginBottom: 8 }}>⚠️ Tamper Applied</div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{tamperResult.message}</div>
              </div>
            )}

            {verifyAfterTamper && (
              <div style={{
                background: verifyAfterTamper.verificationDetails?.tampered ? 'rgba(16,185,129,0.1)' : 'rgba(244,63,94,0.1)',
                border: `1px solid ${verifyAfterTamper.verificationDetails?.tampered ? 'rgba(16,185,129,0.3)' : 'rgba(244,63,94,0.3)'}`,
                borderRadius: 12, padding: 16
              }}>
                {verifyAfterTamper.verificationDetails?.tampered ? (
                  <div>
                    <div style={{ fontWeight: 800, color: 'var(--accent-emerald)', display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, fontSize: '1.1rem' }}>
                      <CheckCircle2 size={22} /> ✅ TAMPER CAUGHT! System works correctly.
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                      SHA-256 hash mismatch detected. Verification correctly FAILED.<br />
                      This proves the Data Integrity guarantee is working.
                    </div>
                    <div style={{ marginTop: 10 }}>
                      <span className="badge badge-danger">DATA INTEGRITY: TAMPERED</span>
                    </div>
                  </div>
                ) : verifyAfterTamper.error ? (
                  <div style={{ color: 'var(--accent-rose)' }}>{verifyAfterTamper.error}</div>
                ) : (
                  <div>
                    <div style={{ fontWeight: 800, color: 'var(--accent-rose)', display: 'flex', alignItems: 'center', gap: 8 }}>
                      <XCircle size={22} /> ❌ WARNING: Tamper was NOT caught!
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: 6 }}>Review the hash logic in hash.js and verifier.controller.js.</div>
                  </div>
                )}
              </div>
            )}

            {!tamperResult && !verifyAfterTamper && (
              <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--text-muted)', fontSize: '0.9rem' }}>
                <FlaskConical size={40} style={{ opacity: 0.3, marginBottom: 10 }} />
                <p>Enter a Credential ID and run the two-step test to prove tamper detection.</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* GDPR Delete */}
      <div className="glass-panel" style={{ borderColor: 'rgba(245,158,11,0.3)', marginBottom: 24 }}>
        <div className="panel-header">
          <h2 className="panel-title">
            <Trash2 size={22} color="var(--accent-amber)" />
            GDPR Right-to-Erasure — Delete Credential
          </h2>
          <span className="badge badge-warning">Unlike Blockchain</span>
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', marginBottom: 20, padding: '12px 16px', background: 'rgba(245,158,11,0.08)', borderRadius: 8, borderLeft: '3px solid var(--accent-amber)' }}>
          Unlike blockchain systems (where data is permanent and immutable), TrustPass on GunDB supports the GDPR right to erasure. This is a key advantage in your comparison report.
        </p>

        <div className="grid-2">
          <div>
            <div className="form-group">
              <label className="form-label">Holder ID and access token</label>
              <input className="form-input" value={deleteHolderId} onChange={(e) => setDeleteHolderId(e.target.value)} placeholder="HOLDER-ID" />
              <input className="form-input" style={{ marginTop: 8 }} type="password" autoComplete="off" value={deleteHolderToken} onChange={(e) => setDeleteHolderToken(e.target.value)} placeholder="Holder access token" />
            </div>
            <div className="form-group">
              <label className="form-label">Credential ID to Permanently Delete</label>
              <input
                type="text"
                className="form-input"
                value={deleteCredId}
                onChange={(e) => setDeleteCredId(e.target.value)}
                placeholder="e.g. CRED-A1B2C3D4"
              />
            </div>
            <button className="btn btn-secondary" style={{ width: '100%', borderColor: 'var(--accent-amber)', color: 'var(--accent-amber)' }} onClick={handleDelete} disabled={deleteLoading || !deleteCredId || !deleteHolderId || !deleteHolderToken}>
              <Trash2 size={16} />
              {deleteLoading ? 'Deleting...' : 'Delete Credential (GDPR Erasure)'}
            </button>
          </div>

          <div>
            {deleteResult && (
              <div style={{
                background: deleteResult.success ? 'rgba(16,185,129,0.1)' : 'rgba(244,63,94,0.1)',
                border: `1px solid ${deleteResult.success ? 'rgba(16,185,129,0.3)' : 'rgba(244,63,94,0.3)'}`,
                borderRadius: 12, padding: 16
              }}>
                <div style={{ fontWeight: 700, color: deleteResult.success ? 'var(--accent-emerald)' : 'var(--accent-rose)', marginBottom: 8 }}>
                  {deleteResult.success ? '✅ Credential Erased' : '❌ Deletion Failed'}
                </div>
                <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{deleteResult.message}</div>
                {deleteResult.deletedAt && <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 6 }}>Deleted at: {new Date(deleteResult.deletedAt).toLocaleString()}</div>}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edge Case Reference Guide */}
      <div className="glass-panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <FlaskConical size={22} color="var(--accent-purple)" />
            Part D — Edge Case Test Guide
          </h2>
          <span className="badge badge-info">Examiner Favorites</span>
        </div>
        <div style={{ overflowX: 'auto' }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Test</th>
                <th>How to Test</th>
                <th>Expected Result</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['D1', 'Fake Credential ID', 'Enter CRED-FAKE9999 in Verifier Engine', '404 error: "Credential not found" — not a crash'],
                ['D2', 'Rule on missing field', 'Use a marksheet credential, rule: yearsExperience >= 2', '"field_not_found" — no crash'],
                ['D3', 'Empty data payload', 'Issue credential with {} as JSON', 'Schema validation rejects with clear message'],
                ['D4', 'Duplicate issuer ID', 'Register "ABC College" twice with same custom ID', '409 conflict; the existing identity key is preserved'],
                ['D5', 'Wallet without token', 'Open a holder wallet without its access token', '401 response; credential claims stay private'],
                ['D6', 'Wrong operator', 'Enter => as rule operator in Verifier Engine', '"not_eligible" / "field_not_found" — no crash'],
                ['F1', 'Work Experience schema', 'Issue with: { name, yearsExperience: 3, company: "TCS" }', 'Issues successfully — generic engine proof'],
                ['F2', 'Rule on Work Experience', 'Verify with yearsExperience >= 2', 'Result: eligible — proves generic rule engine'],
                ['F3', 'String field rule', 'Verify with company == "TCS"', '== operator works on strings too'],
              ].map(([id, test, howTo, expected]) => (
                <tr key={id}>
                  <td><span className="badge badge-info">{id}</span></td>
                  <td style={{ fontWeight: 600 }}>{test}</td>
                  <td style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{howTo}</td>
                  <td style={{ fontSize: '0.85rem', color: 'var(--accent-emerald)' }}>{expected}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
