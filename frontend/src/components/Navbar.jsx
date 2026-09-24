import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ShieldCheck, Building2, UserCheck, SearchCheck, History } from 'lucide-react';

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();

  const navItems = [
    { path: '/issuer', label: 'Issuer Portal', icon: Building2 },
    { path: '/holder', label: 'Holder Wallet', icon: UserCheck },
    { path: '/verifier', label: 'Verifier Engine', icon: SearchCheck },
    { path: '/audit', label: 'Audit Ledger', icon: History },
  ];

  return (
    <header className="header-nav">
      <div className="brand" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
        <div className="brand-icon">
          <ShieldCheck size={24} color="#ffffff" />
        </div>
        <div>
          <div className="brand-title">TrustPass</div>
          <div className="brand-subtitle">Decentralized DID-VC Engine (Non-Blockchain)</div>
        </div>
      </div>

      <nav className="nav-tabs">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = location.pathname === item.path;
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`nav-tab ${isActive ? 'active' : ''}`}
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}

