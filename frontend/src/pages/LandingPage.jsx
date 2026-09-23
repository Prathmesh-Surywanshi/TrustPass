import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, UserCheck, SearchCheck, History, ShieldCheck } from 'lucide-react';

export default function LandingPage() {
  const navigate = useNavigate();

  const roles = [
    {
      title: 'Issuer Portal',
      description: 'Universities and Institutions that issue Verifiable Credentials.',
      icon: <Building2 size={32} className="text-cyan-400" />,
      path: '/issuer',
      color: 'var(--accent-cyan)'
    },
    {
      title: 'Holder Wallet',
      description: 'Students and Individuals who hold and share their credentials.',
      icon: <UserCheck size={32} className="text-purple-400" />,
      path: '/holder',
      color: 'var(--accent-purple)'
    },
    {
      title: 'Verifier Engine',
      description: 'Employers and Organizations verifying credentials and rules.',
      icon: <SearchCheck size={32} className="text-emerald-400" />,
      path: '/verifier',
      color: 'var(--accent-emerald)'
    },
    {
      title: 'Audit Ledger',
      description: 'Public verifiable log of all verification transactions.',
      icon: <History size={32} className="text-amber-400" />,
      path: '/audit',
      color: 'var(--accent-amber)'
    }
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '80vh', textAlign: 'center' }}>
      <div style={{ marginBottom: 48 }} className="animate-fade-in">
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
          <div className="brand-icon" style={{ width: 80, height: 80, borderRadius: 24 }}>
            <ShieldCheck size={48} color="#ffffff" />
          </div>
        </div>
        <h1 style={{ fontSize: '3rem', fontWeight: 800, marginBottom: 16 }}>
          Welcome to <span className="brand-title">TrustPass</span>
        </h1>
        <p style={{ fontSize: '1.2rem', color: 'var(--text-secondary)', maxWidth: 600, margin: '0 auto' }}>
          Select your role to enter the decentralized credential network.
        </p>
      </div>

      <div className="grid-2" style={{ maxWidth: 900, width: '100%' }}>
        {roles.map((role) => (
          <div 
            key={role.path}
            className="glass-panel" 
            style={{ cursor: 'pointer', transition: 'all 0.3s ease', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}
            onClick={() => navigate(role.path)}
            onMouseEnter={(e) => e.currentTarget.style.borderColor = role.color}
            onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--border-color)'}
          >
            <div style={{ marginBottom: 16, color: role.color }}>
              {role.icon}
            </div>
            <h2 style={{ fontSize: '1.5rem', marginBottom: 12 }}>{role.title}</h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.95rem' }}>{role.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
