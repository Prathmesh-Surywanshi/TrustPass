const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const dataDirectory = path.join(__dirname, '..', 'data');
const accountFile = process.env.AUTH_STORE_PATH || path.join(dataDirectory, 'accounts.json');
const sessionLifetimeMs = 8 * 60 * 60 * 1000;
const sessions = new Map();
const dummySalt = 'trustpass-invalid-account-salt';
const dummyPasswordHash = crypto.scryptSync('invalid-account-password', dummySalt, 64).toString('hex');

function readAccounts() {
  try {
    const parsed = JSON.parse(fs.readFileSync(accountFile, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error.code === 'ENOENT') return [];
    throw new Error('Authentication account store is unreadable.');
  }
}

function writeAccounts(accounts) {
  fs.mkdirSync(path.dirname(accountFile), { recursive: true });
  const temporaryFile = `${accountFile}.${process.pid}.tmp`;
  fs.writeFileSync(temporaryFile, JSON.stringify(accounts, null, 2), { mode: 0o600 });
  fs.renameSync(temporaryFile, accountFile);
}

function publicAccount(account) {
  return {
    id: account.id,
    email: account.email,
    name: account.name,
    role: account.role,
    entityId: account.entityId || null,
  };
}

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function safeEqual(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function validateRoleInvite(role, inviteCode) {
  if (role === 'holder') return true;
  const envKey = role === 'issuer' ? 'TRUSTPASS_ISSUER_INVITE_CODE' : 'TRUSTPASS_VERIFIER_INVITE_CODE';
  const expected = process.env[envKey];
  return Boolean(expected && safeEqual(inviteCode, expected));
}

function registerAccount({ email, name, password, role, inviteCode }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedName = String(name || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    const error = new Error('Enter a valid email address.'); error.status = 400; throw error;
  }
  if (normalizedName.length < 2 || normalizedName.length > 100) {
    const error = new Error('Name must contain 2 to 100 characters.'); error.status = 400; throw error;
  }
  if (!['holder', 'issuer', 'verifier'].includes(role)) {
    const error = new Error('Choose a valid account role.'); error.status = 400; throw error;
  }
  if (typeof password !== 'string' || password.length < 12 || password.length > 256) {
    const error = new Error('Password must contain at least 12 characters.'); error.status = 400; throw error;
  }
  if (!validateRoleInvite(role, inviteCode)) {
    const error = new Error('A valid organization invitation code is required for this role.'); error.status = 403; throw error;
  }

  const accounts = readAccounts();
  if (accounts.some((account) => account.email === normalizedEmail)) {
    const error = new Error('An account with this email already exists.'); error.status = 409; throw error;
  }
  const credentials = hashPassword(password);
  const account = {
    id: crypto.randomUUID(), email: normalizedEmail, name: normalizedName, role,
    passwordSalt: credentials.salt, passwordHash: credentials.hash,
    createdAt: new Date().toISOString(), entityId: null,
  };
  accounts.push(account);
  writeAccounts(accounts);
  return publicAccount(account);
}

function authenticate(email, password) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (typeof password !== 'string' || password.length < 1 || password.length > 256) return null;
  const account = readAccounts().find((candidate) => candidate.email === normalizedEmail);
  const salt = account ? account.passwordSalt : dummySalt;
  const expectedHash = account ? account.passwordHash : dummyPasswordHash;
  const computed = crypto.scryptSync(password, salt, 64).toString('hex');
  return safeEqual(computed, expectedHash) && account ? publicAccount(account) : null;
}

function createSession(accountId) {
  const token = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  sessions.set(tokenHash, { accountId, expiresAt: Date.now() + sessionLifetimeMs });
  return token;
}

function getSessionAccount(token) {
  if (!token) return null;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const session = sessions.get(tokenHash);
  if (!session) return null;
  if (session.expiresAt <= Date.now()) { sessions.delete(tokenHash); return null; }
  const account = readAccounts().find((candidate) => candidate.id === session.accountId);
  if (!account) { sessions.delete(tokenHash); return null; }
  return publicAccount(account);
}

function destroySession(token) {
  if (!token) return;
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  sessions.delete(tokenHash);
}

function setAccountEntity(accountId, entityId) {
  const accounts = readAccounts();
  const account = accounts.find((candidate) => candidate.id === accountId);
  if (!account) throw new Error('Account not found.');
  if (account.entityId && account.entityId !== entityId) {
    const error = new Error('This account is already linked to a profile.'); error.status = 409; throw error;
  }
  account.entityId = entityId;
  writeAccounts(accounts);
  return publicAccount(account);
}

module.exports = { registerAccount, authenticate, createSession, getSessionAccount, destroySession, setAccountEntity, sessionLifetimeMs };
