import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ShieldCheck, Building2, UserCheck, SearchCheck, History, BookOpen, FlaskConical, Home, Activity } from 'lucide-react';

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();

  const primaryItems = [
    { path: '/', label: 'Overview', icon: Home },
    { path: '/issuer', label: 'Issuer Portal', icon: Building2 },
    { path: '/holder', label: 'Holder Wallet', icon: UserCheck },
    { path: '/verifier', label: 'Verifier Engine', icon: SearchCheck },
  ];

  const networkItems = [
    { path: '/directory', label: 'Issuer Directory', icon: BookOpen },
    { path: '/audit', label: 'Audit Ledger', icon: History },
    { path: '/demo-test', label: 'Demo Test Lab', icon: FlaskConical },
  ];

  const renderItems = (items) => items.map((item) => {
    const Icon = item.icon;
    const isActive = location.pathname === item.path;
    return (
      <button
        key={item.path}
        onClick={() => navigate(item.path)}
        className={`nav-tab ${isActive ? 'active' : ''}`}
        title={item.label}
      >
        <span className="nav-icon"><Icon size={17} /></span>
        <span>{item.label}</span>
      </button>
    );
  });

  return (
    <aside className="app-sidebar">
      <div className="sidebar-brand brand" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
        <div className="brand-icon">
          <ShieldCheck size={24} color="#ffffff" />
        </div>
        <div>
          <div className="brand-title">TrustPass</div>
          <div className="brand-subtitle">Credential network</div>
        </div>
      </div>

      <nav className="sidebar-nav">
        <div className="nav-section">
          <span className="nav-section-label">Workspace</span>
          {renderItems(primaryItems)}
        </div>
        <div className="nav-section">
          <span className="nav-section-label">Network</span>
          {renderItems(networkItems)}
        </div>
      </nav>
      <div className="sidebar-footer">
        <div className="system-status"><span className="status-pulse" /><span>Network online</span><Activity size={14} /></div>
        <div className="sidebar-profile">
          <div className="profile-avatar">TP</div>
          <div><strong>TrustPass Admin</strong><span>Administrator</span></div>
        </div>
      </div>
    </aside>
  );
}
