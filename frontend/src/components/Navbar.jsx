import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ShieldCheck, LogOut } from 'lucide-react';

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();

  const isLandingPage = location.pathname === '/';

  return (
    <header className="header-nav">
      <div className="brand" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
        <div className="brand-icon">
          <ShieldCheck size={26} color="#ffffff" />
        </div>
        <div>
          <div className="brand-title">TrustPass</div>
          <div className="brand-subtitle">Decentralized DID-VC Engine</div>
        </div>
      </div>

      {!isLandingPage && (
        <nav className="nav-tabs">
          <button
            onClick={() => navigate('/')}
            className="nav-tab"
            style={{ color: 'var(--accent-rose)' }}
          >
            <LogOut size={18} />
            Exit Portal
          </button>
        </nav>
      )}
    </header>
  );
}
