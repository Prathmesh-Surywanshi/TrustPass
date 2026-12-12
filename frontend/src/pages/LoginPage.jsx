import React, { useState } from 'react';
import { ShieldCheck, ArrowRight, LockKeyhole } from 'lucide-react';
import { loginApi, registerAccountApi } from '../api/apiClient';

const roleLabels = { holder: 'Holder', issuer: 'Issuer', verifier: 'Verifier' };

export default function LoginPage({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [role, setRole] = useState('holder');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const result = mode === 'register'
        ? await registerAccountApi({ name, email, password, role, inviteCode })
        : await loginApi({ email, password, role });
      onAuthenticated(result.account);
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to connect. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="login-shell">
      <section className="login-card glass-panel">
        <div className="login-brand">
          <div className="brand-icon"><ShieldCheck size={24} color="#fff" /></div>
          <div><strong>TrustPass</strong><span>Credential network</span></div>
        </div>
        <div className="login-heading">
          <span className="eyebrow"><LockKeyhole size={14} /> Secure workspace</span>
          <h1>{mode === 'login' ? 'Welcome back' : 'Create your account'}</h1>
          <p>Sign in to the workspace for your role.</p>
        </div>
        <form onSubmit={submit} className="login-form">
          {mode === 'register' && (
            <label className="form-group"><span className="form-label">{role === 'issuer' ? 'ORGANIZATION NAME' : role === 'verifier' ? 'TEAM OR ORGANIZATION NAME' : 'FULL NAME'}</span>
              <input className="form-input" autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={100} />
            </label>
          )}
          <label className="form-group"><span className="form-label">ROLE</span>
            <select aria-label="Role" className="form-select" value={role} onChange={(event) => setRole(event.target.value)}>
              {Object.entries(roleLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="form-group"><span className="form-label">EMAIL</span>
            <input className="form-input" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} />
          </label>
          <label className="form-group"><span className="form-label">PASSWORD</span>
            <input className="form-input" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={12} maxLength={256} />
            {mode === 'register' && <small className="login-help">Use at least 12 characters.</small>}
          </label>
          {mode === 'register' && role !== 'holder' && (
            <label className="form-group"><span className="form-label">ORGANIZATION INVITATION CODE</span>
              <input className="form-input" type="password" autoComplete="off" value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} required />
              <small className="login-help">Issuer and Verifier accounts require an invitation from the project administrator.</small>
            </label>
          )}
          {error && <div className="login-error" role="alert">{error}</div>}
          <button type="submit" className="btn btn-primary login-submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'login' ? `Sign in as ${roleLabels[role]}` : `Create ${roleLabels[role]} account`}
            <ArrowRight size={17} />
          </button>
        </form>
        <p className="login-switch">
          {mode === 'login' ? 'New to TrustPass?' : 'Already have an account?'}{' '}
          <button type="button" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
            {mode === 'login' ? 'Create an account' : 'Sign in'}
          </button>
        </p>
      </section>
    </main>
  );
}
