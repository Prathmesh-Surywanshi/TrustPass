import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { ShieldCheck, Building2, UserCheck, SearchCheck, History, BookOpen, FlaskConical, Home, Activity, LogOut } from 'lucide-react';

export default function Navbar({ account, onLogout }) {
  const navigate = useNavigate();
  const location = useLocation();

  const roleItems = {
    issuer: { path: '/issuer', label: 'Issuer Portal', icon: Building2 },
    holder: { path: '/holder', label: 'Holder Wallet', icon: UserCheck },
    verifier: { path: '/verifier', label: 'Verifier Engine', icon: SearchCheck },
  };
  const primaryItems = [
    { path: '/', label: 'Overview', icon: Home },
    roleItems[account.role],
  ];

  const networkItems = [
    { path: '/directory', label: 'Issuer Directory', icon: BookOpen },
    { path: '/audit', label: 'My Activity', icon: History },
    ...(account.role === 'verifier' && import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_TAMPERING === 'true' ? [{ path: '/demo-test', label: 'Demo Test Lab', icon: FlaskConical }] : []),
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
          <div className="profile-avatar">{account.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()}</div>
          <div className="sidebar-profile-copy"><strong>{account.name}</strong><span>{account.role[0].toUpperCase() + account.role.slice(1)}</span></div>
        </div>
        <button type="button" className="sidebar-signout" onClick={onLogout}><LogOut size={15} /> Sign out</button>
      </div>
    </aside>
  );
}
