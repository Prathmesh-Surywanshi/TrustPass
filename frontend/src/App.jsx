import React, { useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import LandingPage from './pages/LandingPage';
import IssuerDashboard from './pages/IssuerDashboard';
import IssuerDirectoryPage from './pages/IssuerDirectoryPage';
import HolderDashboard from './pages/HolderDashboard';
import VerifierDashboard from './pages/VerifierDashboard';
import AuditLedgerPage from './pages/AuditLedgerPage';
import DemoTestPage from './pages/DemoTestPage';
import Toast from './components/Toast';

export default function App() {
  const [toasts, setToasts] = useState([]);

  const showToast = (title, message, type = 'info') => {
    const id = Date.now().toString();
    setToasts(prev => [...prev, { id, title, message, type }]);
  };

  const removeToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  return (
    <BrowserRouter>
      <div className="app-container">
        <Navbar />
        <main className="dashboard-main animate-fade-in">
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/issuer" element={<IssuerDashboard showToast={showToast} />} />
            <Route path="/directory" element={<IssuerDirectoryPage />} />
            <Route path="/holder" element={<HolderDashboard showToast={showToast} />} />
            <Route path="/verifier" element={<VerifierDashboard showToast={showToast} />} />
            <Route path="/audit" element={<AuditLedgerPage />} />
            <Route path="/demo-test" element={<DemoTestPage showToast={showToast} />} />
          </Routes>
        </main>
        
        <div className="toast-container">
          {toasts.map(t => (
            <Toast key={t.id} toast={t} onClose={removeToast} />
          ))}
        </div>
      </div>
    </BrowserRouter>
  );
}
