import React, { useState, useEffect } from 'react';
import { getTransactionsApi } from '../api/apiClient';
import { History, ShieldCheck, CheckCircle2, XCircle, Search, RefreshCw } from 'lucide-react';

export default function AuditLedgerPage() {
  const [transactions, setTransactions] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchLedger();
  }, []);

  const fetchLedger = async () => {
    setLoading(true);
    try {
      const res = await getTransactionsApi('all');
      if (res.success && res.transactions) {
        setTransactions(res.transactions);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const filteredTx = transactions.filter(
    (tx) =>
      tx.transactionId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.credentialId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.verifierName?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const eligibleCount = transactions.filter((t) => t.result === 'eligible').length;
  const validSigCount = transactions.filter((t) => t.signatureValid).length;

  return (
    <div>
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800 }}>Audit Ledger</h1>
        <p style={{ color: 'var(--text-secondary)' }}>
          Transparent, immutable verification log synced across GunDB peer nodes. Every check (passed or rejected) is recorded.
        </p>
      </div>

      {/* Metrics Row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20, marginBottom: 28 }}>
        <div className="glass-panel" style={{ padding: 20, marginBottom: 0 }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Total Verifications</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--accent-cyan)', marginTop: 4 }}>{transactions.length}</div>
        </div>

        <div className="glass-panel" style={{ padding: 20, marginBottom: 0 }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Eligible Passes</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--accent-emerald)', marginTop: 4 }}>{eligibleCount}</div>
        </div>

        <div className="glass-panel" style={{ padding: 20, marginBottom: 0 }}>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700 }}>Valid Cryptographic Signatures</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--accent-blue)', marginTop: 4 }}>{validSigCount}</div>
        </div>
      </div>

      {/* Ledger Filter & Table */}
      <div className="glass-panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <History size={22} />
            Global Audit Trail
          </h2>

          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ position: 'relative', width: 260 }}>
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: 36, padding: '8px 12px 8px 36px', fontSize: '0.85rem' }}
                placeholder="Search Txn ID, Credential..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <Search size={16} style={{ position: 'absolute', left: 12, top: 10, color: 'var(--text-muted)' }} />
            </div>

            <button className="btn btn-secondary" style={{ padding: '8px 12px' }} onClick={fetchLedger}>
              <RefreshCw size={16} className={loading ? 'spin' : ''} />
            </button>
          </div>
        </div>

        <div className="table-wrapper">
          <table className="data-table">
            <thead>
              <tr>
                <th>Transaction ID</th>
                <th>Credential ID</th>
                <th>Verifier Entity</th>
                <th>Rule Applied</th>
                <th>Crypto Sig</th>
                <th>Eligibility Result</th>
                <th>Checked Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {filteredTx.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                    No audit records match your query.
                  </td>
                </tr>
              ) : (
                filteredTx.map((tx) => (
                  <tr key={tx.transactionId}>
                    <td>
                      <span className="code-block" style={{ fontSize: '0.8rem', padding: '2px 6px' }}>{tx.transactionId}</span>
                    </td>
                    <td>
                      <span className="code-block" style={{ fontSize: '0.8rem', padding: '2px 6px' }}>{tx.credentialId}</span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{tx.verifierName}</td>
                    <td>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem', color: 'var(--accent-cyan)' }}>{tx.ruleApplied}</span>
                    </td>
                    <td>
                      {tx.signatureValid ? (
                        <span className="badge badge-success">VALID ED25519</span>
                      ) : (
                        <span className="badge badge-danger">INVALID</span>
                      )}
                    </td>
                    <td>
                      {tx.result === 'eligible' ? (
                        <span className="badge badge-success">✅ ELIGIBLE</span>
                      ) : tx.result === 'revoked' ? (
                        <span className="badge badge-warning">🚫 REVOKED</span>
                      ) : (
                        <span className="badge badge-danger">❌ NOT ELIGIBLE</span>
                      )}
                    </td>
                    <td style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {new Date(tx.checkedAt).toLocaleString()}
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
