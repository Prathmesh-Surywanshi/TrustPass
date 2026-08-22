import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import IssuerDashboard from './pages/IssuerDashboard';
import HolderDashboard from './pages/HolderDashboard';
import VerifierDashboard from './pages/VerifierDashboard';
import AuditLedgerPage from './pages/AuditLedgerPage';

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-container">
        <Navbar />
        <main>
          <Routes>
            <Route path="/" element={<Navigate to="/issuer" replace />} />
            <Route path="/issuer" element={<IssuerDashboard />} />
            <Route path="/holder" element={<HolderDashboard />} />
            <Route path="/verifier" element={<VerifierDashboard />} />
            <Route path="/audit" element={<AuditLedgerPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
