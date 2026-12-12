import axios from 'axios';

const API_BASE = '/api';
axios.defaults.withCredentials = true;
axios.defaults.headers.common['X-TrustPass-Request'] = '1';
axios.interceptors.response.use((response) => response, (error) => {
  const url = error.config?.url || '';
  const isAuthSubmission = url.includes('/auth/login') || url.includes('/auth/register');
  if (error.response?.status === 401 && !isAuthSubmission && window.location.pathname !== '/login') {
    window.location.assign('/login');
  }
  return Promise.reject(error);
});

export const registerAccountApi = async (payload) => (await axios.post(`${API_BASE}/auth/register`, payload)).data;
export const loginApi = async (payload) => (await axios.post(`${API_BASE}/auth/login`, payload)).data;
export const getCurrentAccountApi = async () => (await axios.get(`${API_BASE}/auth/me`)).data;
export const logoutApi = async () => (await axios.post(`${API_BASE}/auth/logout`)).data;
export const getMyAuditEventsApi = async () => (await axios.get(`${API_BASE}/audit/mine`)).data;

export const registerIssuerApi = async (name, customId) => {
  const res = await axios.post(`${API_BASE}/issuer/register`, { name, customId });
  return res.data;
};

export const getIssuerProfileApi = async () => (await axios.get(`${API_BASE}/issuer/profile`)).data;

export const getIssuedCredentialsApi = async () => (await axios.get(`${API_BASE}/issuer/credentials`)).data;

export const rotateIssuerKeyApi = async (payload) => (await axios.post(`${API_BASE}/issuer/keys/rotate`, payload)).data;

export const issueCredentialApi = async (payload) => {
  const res = await axios.post(`${API_BASE}/issuer/issue`, payload);
  return res.data;
};

export const getIssuersApi = async () => {
  const res = await axios.get(`${API_BASE}/issuer/list`);
  return res.data;
};

export const revokeCredentialApi = async (credentialId, issuerId) => {
  const res = await axios.post(`${API_BASE}/issuer/revoke`, { credentialId, issuerId });
  return res.data;
};

export const registerHolderApi = async (name, customId) => {
  const res = await axios.post(`${API_BASE}/holder/register`, { name, customId });
  return res.data;
};

export const getHolderCredentialsApi = async (holderId) => {
  const res = await axios.get(`${API_BASE}/holder/${holderId}/credentials`);
  return res.data;
};

// GDPR Right-to-Erasure
export const deleteCredentialApi = async (credentialId) => {
  const res = await axios.delete(`${API_BASE}/holder/credential/${credentialId}`);
  return res.data;
};

// DEMO ONLY — Part B Tamper Detection Test
export const tamperCredentialDemoApi = async (credentialId, fieldToChange, newValue) => {
  const res = await axios.post(`${API_BASE}/holder/tamper-demo`, { credentialId, fieldToChange, newValue });
  return res.data;
};

export const verifyCredentialApi = async (payload) => {
  const res = await axios.post(`${API_BASE}/verifier/verify`, payload);
  return res.data;
};

export const verifyIssuerGroupApi = async (payload) => (await axios.post(`${API_BASE}/verifier/verify-group`, payload)).data;

export const getCredentialFieldsApi = async (credentialId) => {
  const res = await axios.get(`${API_BASE}/verifier/credentials/${encodeURIComponent(credentialId)}/fields`);
  return res.data;
};

export const getTransactionsApi = async (credentialId = 'all') => {
  const res = await axios.get(`${API_BASE}/verifier/transactions/${credentialId}`);
  return res.data;
};

