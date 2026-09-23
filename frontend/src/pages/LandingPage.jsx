import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, UserCheck, SearchCheck, BookOpen, History, ShieldCheck, ArrowRight, FlaskConical } from 'lucide-react';

export default function LandingPage() {
  const navigate = useNavigate();

  const topRoles = [
    {
      title: 'Issuer Portal',
      subtitle: 'For Universities & Colleges',
      description: 'Register as a credential authority. Generate Ed25519 keypairs, create did:key identities, and issue cryptographically signed Verifiable Credentials to students.',
      icon: <Building2 size={28} />,
      path: '/issuer',
      color: 'var(--accent-cyan)',
      badge: 'Issue & Sign VCs'
    },
    {
      title: 'Holder Wallet',
      subtitle: 'For Students & Individuals',
      description: 'Register your self-sovereign identity and access your personal credential wallet. View all issued VCs and securely share credential IDs with verifiers.',
      icon: <UserCheck size={28} />,
      path: '/holder',
      color: 'var(--accent-purple)',
      badge: 'Digital Wallet'
    },
    {
      title: 'Verifier Engine',
      subtitle: 'For Employers & Companies',
      description: 'Cryptographically verify any credential in milliseconds. Apply custom business rules (e.g. PCM ≥ 85), inspect signature & hash integrity, and log all checks.',
      icon: <SearchCheck size={28} />,
      path: '/verifier',
      color: 'var(--accent-emerald)',
      badge: 'Verify Instantly'
    },
  ];

  const bottomRoles = [
    {
      title: 'Issuer Directory',
      subtitle: 'Public Registry',
      description: 'Browse all registered credentialing authorities and their did:key decentralized identifiers — publicly verifiable without any central database.',
      icon: <BookOpen size={28} />,
      path: '/directory',
      color: '#a855f7',
      badge: 'Public Registry'
    },
    {
      title: 'Audit Ledger',
      subtitle: 'Transparency Trail',
      description: 'View the global audit log of every verification transaction — pass or fail — stored permanently on the GunDB P2P network for full accountability.',
      icon: <History size={28} />,
      path: '/audit',
      color: 'var(--accent-amber)',
      badge: 'Audit Trail'
    },
    {
      title: 'Demo Test Lab',
      subtitle: 'Pre-Demo Checklist',
      description: 'Run tamper detection (Part B), GDPR credential erasure, and edge case tests before your review. The single most important tool before demo day.',
      icon: <FlaskConical size={28} />,
      path: '/demo-test',
      color: '#f97316',
      badge: 'Test All Parts'
    },
  ];

  const RoleCard = ({ role }) => (
    <div
      className="glass-panel"
      style={{ cursor: 'pointer', transition: 'all 0.3s ease', position: 'relative', overflow: 'hidden' }}
      onClick={() => navigate(role.path)}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = role.color;
        e.currentTarget.style.transform = 'translateY(-4px)';
        e.currentTarget.style.boxShadow = `0 20px 40px rgba(0,0,0,0.4), 0 0 20px ${role.color}33`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--border-color)';
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = 'var(--shadow-main)';
      }}
    >
      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, background: `linear-gradient(90deg, ${role.color}, transparent)` }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
        <div style={{ width: 52, height: 52, borderRadius: 14, background: `${role.color}22`, border: `1px solid ${role.color}44`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: role.color }}>
          {role.icon}
        </div>
        <span className="badge badge-info" style={{ borderColor: `${role.color}44`, color: role.color, background: `${role.color}15`, fontSize: '0.72rem' }}>
          {role.badge}
        </span>
      </div>
      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: 6 }}>{role.subtitle}</div>
      <h2 style={{ fontSize: '1.3rem', fontWeight: 700, marginBottom: 10 }}>{role.title}</h2>
      <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', lineHeight: 1.7, marginBottom: 16 }}>{role.description}</p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: role.color, fontWeight: 600, fontSize: '0.9rem' }}>
        Enter Portal <ArrowRight size={16} />
      </div>
    </div>
  );

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '32px 0 64px' }}>
      {/* Hero */}
      <div style={{ textAlign: 'center', marginBottom: 56 }} className="animate-fade-in">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
          <div className="brand-icon" style={{ width: 80, height: 80, borderRadius: 24, boxShadow: '0 0 40px rgba(56,189,248,0.4)' }}>
            <ShieldCheck size={44} color="#ffffff" />
          </div>
        </div>
        <h1 style={{ fontSize: '3rem', fontWeight: 800, marginBottom: 16, letterSpacing: '-1px' }}>
          Welcome to <span className="brand-title">TrustPass</span>
        </h1>
        <p style={{ fontSize: '1.15rem', color: 'var(--text-secondary)', maxWidth: 640, margin: '0 auto 24px', lineHeight: 1.7 }}>
          A decentralized, zero-blockchain credential verification engine powered by <strong style={{ color: 'var(--text-primary)' }}>Ed25519 cryptography</strong>, <strong style={{ color: 'var(--text-primary)' }}>did:key identity</strong>, and <strong style={{ color: 'var(--text-primary)' }}>GunDB P2P storage</strong>.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 16, flexWrap: 'wrap' }}>
          <span className="badge badge-success">⚡ Sub-10ms Verification</span>
          <span className="badge badge-info">🔐 Ed25519 Signatures</span>
          <span className="badge badge-warning">🌐 GunDB P2P Network</span>
          <span className="badge badge-success">✅ Zero Gas Fees</span>
        </div>
      </div>

      {/* Select Your Role */}
      <div style={{ textAlign: 'center', marginBottom: 24 }}>
        <h2 style={{ fontSize: '1.1rem', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px' }}>
          — Select Your Role —
        </h2>
      </div>

      {/* Top row: 3 primary roles */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 20, marginBottom: 20 }}>
        {topRoles.map((role) => <RoleCard key={role.path} role={role} />)}
      </div>

      {/* Bottom row: 2 utility portals */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 20 }}>
        {bottomRoles.map((role) => <RoleCard key={role.path} role={role} />)}
      </div>
    </div>
  );
}


