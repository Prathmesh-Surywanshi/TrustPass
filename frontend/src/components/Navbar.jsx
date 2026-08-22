import React from 'react';
import { NavLink } from 'react-router-dom';
import { ShieldCheck, Building2, UserCheck, SearchCheck, History } from 'lucide-react';

export default function Navbar() {
  return (
    <header className="header-nav">
      <div className="brand">
        <div className="brand-icon">
          <ShieldCheck size={26} color="#ffffff" />
        </div>
        <div>
          <div className="brand-title">TrustPass</div>
          <div className="brand-subtitle">Decentralized DID-VC Engine (Non-Blockchain)</div>
        </div>
      </div>

      <nav className="nav-tabs">
        <NavLink
          to="/issuer"
          className={({ isActive }) => (isActive ? 'nav-tab active' : 'nav-tab')}
        >
          <Building2 size={18} />
          Issuer Portal
        </NavLink>
        <NavLink
          to="/holder"
          className={({ isActive }) => (isActive ? 'nav-tab active' : 'nav-tab')}
        >
          <UserCheck size={18} />
          Holder Wallet
        </NavLink>
        <NavLink
          to="/verifier"
          className={({ isActive }) => (isActive ? 'nav-tab active' : 'nav-tab')}
        >
          <SearchCheck size={18} />
          Verifier Engine
        </NavLink>
        <NavLink
          to="/audit"
          className={({ isActive }) => (isActive ? 'nav-tab active' : 'nav-tab')}
        >
          <History size={18} />
          Audit Ledger
        </NavLink>
      </nav>
    </header>
  );
}
