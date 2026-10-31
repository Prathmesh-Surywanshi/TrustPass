import axios from 'axios';

const API_BASE = '/api';
const bearer = (token) => (token ? { headers: { Authorization: `Bearer ${token}` } } : {});

export const registerIssuerApi = async (name, customId) => {
  const res = await axios.post(`${API_BASE}/issuer/register`, { name, customId });
  return res.data;
};

export const issueCredentialApi = async (payload, token) => {
  const res = await axios.post(`${API_BASE}/issuer/issue`, payload, bearer(token));
  return res.data;
};

export const getIssuersApi = async () => {
  const res = await axios.get(`${API_BASE}/issuer/list`);
  return res.data;
};

export const revokeCredentialApi = async (credentialId, issuerId, token) => {
  const res = await axios.post(`${API_BASE}/issuer/revoke`, { credentialId, issuerId }, bearer(token));
  return res.data;
};

export const rotateIssuerTokenApi = async (issuerId, token) => {
  const res = await axios.post(`${API_BASE}/issuer/token/rotate`, { issuerId }, bearer(token));
  return res.data;
};

export const registerHolderApi = async (name, customId) => {
  const res = await axios.post(`${API_BASE}/holder/register`, { name, customId });
  return res.data;
};

export const getHoldersApi = async () => {
  const res = await axios.get(`${API_BASE}/holder/list`);
  return res.data;
};

export const getHolderCredentialsApi = async (holderId, token) => {
  const res = await axios.get(`${API_BASE}/holder/${encodeURIComponent(holderId)}/credentials`, bearer(token));
  return res.data;
};

// GDPR Right-to-Erasure
export const deleteCredentialApi = async (credentialId, holderId, token) => {
  const res = await axios.delete(`${API_BASE}/holder/credential/${encodeURIComponent(credentialId)}`, { data: { holderId }, ...bearer(token) });
  return res.data;
};

export const rotateHolderTokenApi = async (holderId, token) => {
  const res = await axios.post(`${API_BASE}/holder/token/rotate`, { holderId }, bearer(token));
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

export const getTransactionsApi = async (credentialId = 'all') => {
  const res = await axios.get(`${API_BASE}/verifier/transactions/${credentialId}`);
  return res.data;
};

