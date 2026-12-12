import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getHolderCredentialsApi, getIssuersApi, getTransactionsApi } from '../api/apiClient';
import {
  ArrowUpRight, ArrowRight, Award, Building2, CheckCircle2, FileCheck2,
  FlaskConical, History, ShieldCheck, UserCheck, SearchCheck, Activity,
  Database, LockKeyhole
} from 'lucide-react';

const portals = [
  {
    title: 'Issuer Portal',
    subtitle: 'Credential authority',
    description: 'Register issuers, generate DID identities, and sign verifiable credentials.',
    path: '/issuer',
    icon: Building2,
    tone: 'blue',
    action: 'Issue credentials'
  },
  {
    title: 'Holder Wallet',
    subtitle: 'Digital identity',
    description: 'Manage holder identity and securely share owned credentials.',
    path: '/holder',
    icon: UserCheck,
    tone: 'purple',
    action: 'Open wallet'
  },
  {
    title: 'Verifier Engine',
    subtitle: 'Instant verification',
    description: 'Verify signatures, integrity, and eligibility rules in milliseconds.',
    path: '/verifier',
    icon: SearchCheck,
    tone: 'green',
    action: 'Verify credential'
  }
];

const utilities = [
  { title: 'Issuer Directory', description: 'Browse trusted credential authorities.', path: '/directory', icon: Building2, tone: 'lavender' },
  { title: 'My Activity', description: 'Review actions performed by your account.', path: '/audit', icon: History, tone: 'orange' },
  { title: 'Demo Test Lab', description: 'Test a marksheet and review verification scenarios.', path: '/demo-test', icon: FlaskConical, tone: 'peach' }
];

export default function LandingPage({ account }) {
  const navigate = useNavigate();
  const roleHome = { holder: '/holder', issuer: '/issuer', verifier: '/verifier' }[account.role];
  const [overview, setOverview] = useState({
    issuers: 0,
    credentials: 0,
    transactions: [],
    loading: true,
    error: ''
  });

  useEffect(() => {
    let active = true;
    const loadOverview = async () => {
      try {
        const [issuerResponse, ownCredentials, ownTransactions] = await Promise.all([
          getIssuersApi(),
          account.role === 'holder' && account.entityId ? getHolderCredentialsApi(account.entityId) : Promise.resolve({ credentials: [] }),
          account.role === 'verifier' ? getTransactionsApi('all') : Promise.resolve({ transactions: [] }),
        ]);
        const credentials = ownCredentials.credentials || [];
        const transactions = ownTransactions.transactions || [];
        if (active) {
          setOverview({
            issuers: issuerResponse.issuers?.length || 0,
            credentials: credentials.filter((credential) => credential.status !== 'revoked').length,
            transactions,
            loading: false,
            error: ''
          });
        }
      } catch (error) {
        console.error('Failed to load overview metrics:', error);
        if (active) setOverview((current) => ({ ...current, loading: false, error: 'Live metrics are currently unavailable.' }));
      }
    };
    loadOverview();
    return () => { active = false; };
  }, [account.entityId, account.role]);

  const activity = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setHours(0, 0, 0, 0);
      date.setDate(date.getDate() - (6 - index));
      return date;
    });
    const counts = days.map((day) => overview.transactions.filter((transaction) => {
      const checkedAt = new Date(transaction.checkedAt);
      return checkedAt >= day && checkedAt < new Date(day.getTime() + 86400000);
    }).length);
    return { counts, max: Math.max(...counts, 1), labels: days.map((day) => day.toLocaleDateString(undefined, { weekday: 'short' })) };
  }, [overview.transactions]);

  const todayCount = overview.transactions.filter((transaction) => {
    const checkedAt = new Date(transaction.checkedAt);
    const today = new Date();
    return checkedAt.toDateString() === today.toDateString();
  }).length;
  const signatureChecks = overview.transactions.filter((transaction) => transaction.credentialType !== 'issuer_group' || transaction.totalCredentials > 0);
  const validCount = signatureChecks.filter((transaction) => transaction.signatureValid && !transaction.tampered).length;
  const health = signatureChecks.length ? Math.round((validCount / signatureChecks.length) * 100) : null;

  return (
    <div className="overview-page">
      <header className="overview-header">
        <div>
          <div className="eyebrow"><Activity size={14} /> TrustPass network overview</div>
          <h1>Welcome, <span>{account.name}</span></h1>
          <p>Your {account.role} workspace for managing credentials securely.</p>
        </div>
        <button className="btn btn-primary overview-action" onClick={() => navigate(roleHome)}>
          <Award size={17} /> Open your workspace <ArrowUpRight size={16} />
        </button>
      </header>

      {overview.error && <p role="alert">{overview.error}</p>}
      <section className="overview-stats">
        {account.role === 'verifier' && <div className="stat-widget stat-widget-gradient">
          <div className="widget-icon"><ShieldCheck size={19} /></div>
          <div className="widget-label">Checks with valid signatures</div>
          <strong>{health === null ? '—' : `${health}%`}</strong>
          <div className="widget-foot">{signatureChecks.length} completed checks with credentials</div>
        </div>}
        <div className="stat-widget">
          <div className="widget-top"><div className="widget-icon icon-blue"><Building2 size={18} /></div><span className="widget-menu">•••</span></div>
          <div className="widget-label">Trusted issuers</div>
          <strong>{overview.loading ? '—' : overview.issuers}</strong>
          <div className="widget-foot"><span className="trend-up">Live</span> registered authorities</div>
        </div>
        <div className="stat-widget">
          <div className="widget-top"><div className="widget-icon icon-purple"><FileCheck2 size={18} /></div><span className="widget-menu">•••</span></div>
          <div className="widget-label">{account.role === 'holder' ? 'Your credentials' : account.role === 'verifier' ? 'Your checks' : 'Issuer profile'}</div>
          <strong>{overview.loading ? '—' : account.role === 'holder' ? overview.credentials : account.role === 'verifier' ? overview.transactions.length : account.entityId ? 'Ready' : 'Setup'}</strong>
          <div className="widget-foot"><span className="trend-up">Private</span> account information</div>
        </div>
        <div className="stat-widget">
          <div className="widget-top"><div className="widget-icon icon-peach"><CheckCircle2 size={18} /></div><span className="widget-menu">•••</span></div>
          <div className="widget-label">{account.role === 'verifier' ? 'Verified today' : account.role === 'holder' ? 'Wallet status' : 'Profile status'}</div>
          <strong>{overview.loading ? '—' : account.role === 'verifier' ? todayCount : account.entityId ? 'Active' : 'Setup'}</strong>
          <div className="widget-foot"><span className="trend-up">Secure</span> role workspace</div>
        </div>
      </section>

      {account.role === 'verifier' && <section className="overview-grid">
        <div className="overview-panel activity-panel">
          <div className="panel-heading">
            <div><h2>Verification activity</h2><p>Your checks over the last seven days</p></div>
            <button className="btn btn-secondary" onClick={() => navigate('/audit')}>View ledger <ArrowRight size={14} /></button>
          </div>
          <div className="activity-summary"><strong>{overview.loading ? '—' : overview.transactions.length}</strong><span><b>All recorded</b> verification transactions</span></div>
          <div className="activity-chart">
            <div className="chart-y"><span>{activity.max}</span><span>{Math.ceil(activity.max / 2)}</span><span>0</span></div>
            <div className="chart-area">
              <div className="chart-grid-lines"><i /><i /><i /><i /></div>
              <div className="chart-bars" aria-label="Verification activity for the last seven days">
                {activity.counts.map((count, index) => <div className="chart-bar-group" key={activity.labels[index]}><div className="chart-bar" style={{ height: `${Math.max((count / activity.max) * 100, count ? 8 : 2)}%` }} title={`${count} verification${count === 1 ? '' : 's'}`} /><span>{activity.labels[index]}</span></div>)}
              </div>
            </div>
          </div>
        </div>

        <div className="overview-panel security-panel">
          <div className="panel-heading"><div><h2>Verification outcomes</h2><p>Your recorded checks</p></div></div>
          <div className="security-list">
            <div><ShieldCheck size={16} /><span>Checks with valid signatures</span><b>{validCount}</b></div>
            <div><FileCheck2 size={16} /><span>Eligible single credentials</span><b>{overview.transactions.filter((tx) => tx.result === 'eligible').length}</b></div>
            <div><Database size={16} /><span>Group checks</span><b>{overview.transactions.filter((tx) => tx.credentialType === 'issuer_group').length}</b></div>
          </div>
        </div>
      </section>}

      <div className="section-title"><div><h2>Workspaces</h2><p>Access the tools that power your credential lifecycle.</p></div></div>
      <section className="portal-grid">
        {portals.filter((portal) => portal.path === roleHome).map(({ title, subtitle, description, path, icon: Icon, tone, action }) => (
          <button key={path} className={`portal-widget portal-${tone}`} onClick={() => navigate(path)}>
            <div className="portal-top"><div className="portal-icon"><Icon size={22} /></div><span><ArrowUpRight size={17} /></span></div>
            <small>{subtitle}</small><h3>{title}</h3><p>{description}</p><strong>{action} <ArrowRight size={14} /></strong>
          </button>
        ))}
      </section>

      <section className="utility-grid">
        {utilities.filter((utility) => utility.path !== '/demo-test' || account.role === 'verifier').map(({ title, description, path, icon: Icon, tone }) => (
          <button key={path} className={`utility-widget utility-${tone}`} onClick={() => navigate(path)}>
            <div className="utility-icon"><Icon size={20} /></div><div><h3>{title}</h3><p>{description}</p></div><ArrowRight size={17} />
          </button>
        ))}
      </section>
    </div>
  );
}
