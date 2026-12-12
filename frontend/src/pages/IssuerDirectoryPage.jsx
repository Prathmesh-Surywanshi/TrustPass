import React, { useState, useEffect } from 'react';
import { getIssuersApi } from '../api/apiClient';
import { Building2, ShieldCheck, Clock, Key, RefreshCw, Search } from 'lucide-react';

export default function IssuerDirectoryPage() {
  const [issuers, setIssuers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [order, setOrder] = useState('newest');
  const [errorMessage, setErrorMessage] = useState('');

  const fetchIssuers = async () => {
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await getIssuersApi();
      if (res.success && res.issuers) {
        setIssuers(res.issuers);
      }
    } catch (e) {
      setErrorMessage('Could not load the issuer directory. Refresh to retry.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIssuers();
  }, []);

  const filtered = issuers.filter(
    (iss) =>
      iss.name?.toLowerCase().includes(search.toLowerCase()) ||
      iss.issuerId?.toLowerCase().includes(search.toLowerCase()) ||
      iss.issuerDID?.toLowerCase().includes(search.toLowerCase())
  ).sort((a, b) => {
    if (order === 'name') return (a.name || '').localeCompare(b.name || '');
    return order === 'oldest' ? (a.createdAt || '').localeCompare(b.createdAt || '') : (b.createdAt || '').localeCompare(a.createdAt || '');
  });

  return (
    <div>
      {/* Page Header */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: 12 }}>
          <Building2 size={32} color="var(--accent-cyan)" />
          Issuer Directory
        </h1>
        <p style={{ color: 'var(--text-secondary)', marginTop: 8 }}>
          A public registry of all credentialing authorities registered on the TrustPass decentralized network.
          Each issuer has a unique self-sovereign <code style={{ color: 'var(--accent-cyan)', fontFamily: 'var(--font-mono)' }}>did:key</code> identity derived from their Ed25519 public key.
        </p>
      </div>

      {/* Stats Bar */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 28 }}>
        <div className="glass-panel" style={{ padding: 20, textAlign: 'center', marginBottom: 0 }}>
          <div style={{ fontSize: '2rem', fontWeight: 800, background: 'var(--gradient-primary)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
            {issuers.length}
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>Registered Issuers</div>
        </div>
        <div className="glass-panel" style={{ padding: 20, textAlign: 'center', marginBottom: 0 }}>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--accent-emerald)' }}>
            Ed25519
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>Key Algorithm</div>
        </div>
        <div className="glass-panel" style={{ padding: 20, textAlign: 'center', marginBottom: 0 }}>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--accent-purple)' }}>
            did:key
          </div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 4 }}>Identity Standard</div>
        </div>
      </div>

      {/* Search & Controls */}
      <div className="glass-panel">
        <div className="panel-header">
          <h2 className="panel-title">
            <ShieldCheck size={22} color="var(--accent-cyan)" />
            All Registered Issuing Authorities
          </h2>
          <button className="btn btn-secondary" style={{ padding: '8px 14px', fontSize: '0.85rem' }} onClick={fetchIssuers}>
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>

        <div className="directory-search">
          <Search size={18} color="var(--text-muted)" />
          <input
            className="directory-search-input"
            type="text"
            placeholder="Search by name, ID, or DID..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="record-filters">
          <select className="form-select" aria-label="Directory order" value={order} onChange={(e) => setOrder(e.target.value)}>
            <option value="newest">Newest registered</option><option value="oldest">Oldest registered</option><option value="name">Issuer name A–Z</option>
          </select>
          {(search || order !== 'newest') && <button className="btn btn-secondary" onClick={() => { setSearch(''); setOrder('newest'); }}>Clear filters</button>}
        </div>
        {errorMessage && <p role="alert">{errorMessage}</p>}
        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-secondary)' }}>
            <div style={{ marginBottom: 12, fontSize: '1.1rem' }}>Fetching from GunDB P2P node...</div>
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px 0', color: 'var(--text-muted)' }}>
            <Building2 size={48} style={{ opacity: 0.3, marginBottom: 12 }} />
            <p style={{ marginBottom: 8 }}>{search ? `No issuers match "${search}"` : 'No issuers registered yet.'}</p>
            <p style={{ fontSize: '0.85rem' }}>Register an authority from the Issuer Portal to appear here.</p>
          </div>
        ) : (
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th><Building2 size={14} style={{ display: 'inline', marginRight: 6 }} />Issuer Name</th>
                  <th><Key size={14} style={{ display: 'inline', marginRight: 6 }} />Issuer ID</th>
                  <th>DID (Decentralized Identifier)</th>
                  <th><Clock size={14} style={{ display: 'inline', marginRight: 6 }} />Registered At</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((iss) => (
                  <tr key={iss.issuerId} className="animate-fade-in">
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 36, height: 36, borderRadius: 10, background: 'var(--gradient-primary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <Building2 size={18} color="#fff" />
                        </div>
                        <div>
                          <div style={{ fontWeight: 700 }}>{iss.name}</div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Verified Authority</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="code-block" style={{ padding: '4px 10px', fontSize: '0.82rem' }}>{iss.issuerId}</span>
                    </td>
                    <td>
                      <div className="code-block" style={{ fontSize: '0.75rem', maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--accent-purple)' }} title={iss.issuerDID}>
                        {iss.issuerDID}
                      </div>
                    </td>
                    <td style={{ fontSize: '0.85rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                      {iss.createdAt ? new Date(iss.createdAt).toLocaleString() : 'N/A'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* About DID Section */}
      <div className="glass-panel" style={{ borderColor: 'rgba(168,85,247,0.3)' }}>
        <h3 style={{ fontWeight: 700, marginBottom: 12, color: 'var(--accent-purple)' }}>🔑 How Issuer Identity Works</h3>
        <div className="grid-2" style={{ gap: 20 }}>
          <div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.8 }}>
              Each new signing key has its own DID. The issuer ID stays the same across rotations. The directory displays the current key’s DID.
            </p>
          </div>
          <div>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', lineHeight: 1.8 }}>
              The backend keeps the signing key in its encrypted keystore. The directory publishes the issuer’s public key for signature verification.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
