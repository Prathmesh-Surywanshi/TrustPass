import React, { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import LandingPage from './pages/LandingPage';
import IssuerDashboard from './pages/IssuerDashboard';
import IssuerDirectoryPage from './pages/IssuerDirectoryPage';
import HolderDashboard from './pages/HolderDashboard';
import VerifierDashboard from './pages/VerifierDashboard';
import AuditLedgerPage from './pages/AuditLedgerPage';
import DemoTestPage from './pages/DemoTestPage';
import Toast from './components/Toast';
import LoginPage from './pages/LoginPage';
import { getCurrentAccountApi, logoutApi } from './api/apiClient';

const homeForRole = (role) => ({ holder: '/holder', issuer: '/issuer', verifier: '/verifier' }[role] || '/login');

function RoleGate({ account, roles, children }) {
  return roles.includes(account.role) ? children : <Navigate to={homeForRole(account.role)} replace />;
}

export default function App() {
  const [toasts, setToasts] = useState([]);
  const [account, setAccount] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    getCurrentAccountApi().then((result) => setAccount(result.account)).catch(() => setAccount(null)).finally(() => setAuthLoading(false));
  }, []);

  const signOut = async () => {
    try { await logoutApi(); } finally { setAccount(null); }
  };

  const showToast = (title, message, type = 'info') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, title, message, type }]);
  };

  const removeToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  return (
    <BrowserRouter>
      {authLoading ? <main className="login-shell"><div className="login-loading glass-panel">Opening your secure workspace…</div></main> : (
        <Routes>
          <Route path="/login" element={account ? <Navigate to={homeForRole(account.role)} replace /> : <LoginPage onAuthenticated={setAccount} />} />
          <Route path="*" element={!account ? <Navigate to="/login" replace /> : (
            <div className="app-container">
              <Navbar account={account} onLogout={signOut} />
              <main className="dashboard-main animate-fade-in">
                <Routes>
                  <Route path="/" element={<LandingPage account={account} />} />
                  <Route path="/issuer" element={<RoleGate account={account} roles={['issuer']}><IssuerDashboard account={account} onAccountUpdate={setAccount} showToast={showToast} /></RoleGate>} />
                  <Route path="/directory" element={<RoleGate account={account} roles={['holder', 'issuer', 'verifier']}><IssuerDirectoryPage /></RoleGate>} />
                  <Route path="/holder" element={<RoleGate account={account} roles={['holder']}><HolderDashboard account={account} onAccountUpdate={setAccount} showToast={showToast} /></RoleGate>} />
                  <Route path="/verifier" element={<RoleGate account={account} roles={['verifier']}><VerifierDashboard account={account} showToast={showToast} /></RoleGate>} />
                  <Route path="/audit" element={<AuditLedgerPage />} />
                  {import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_TAMPERING === 'true' && <Route path="/demo-test" element={<RoleGate account={account} roles={['verifier']}><DemoTestPage showToast={showToast} /></RoleGate>} />}
                  <Route path="*" element={<Navigate to={homeForRole(account.role)} replace />} />
                </Routes>
              </main>
              <div className="toast-container">
                {toasts.map((toast) => <Toast key={toast.id} toast={toast} onClose={removeToast} />)}
              </div>
            </div>
          )} />
        </Routes>
      )}
    </BrowserRouter>
  );
}
