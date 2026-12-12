const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const testDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'trustpass-security-'));
process.env.NODE_ENV = 'test';
process.env.AUTH_STORE_PATH = path.join(testDirectory, 'accounts.json');
process.env.TRUSTPASS_KEYSTORE_PATH = path.join(testDirectory, 'keystore.enc');
process.env.TRUSTPASS_KEYSTORE_KEY = 'b'.repeat(64);
process.env.TRUSTPASS_DATA_KEY = 'a'.repeat(64);
process.env.GUN_PORT = '0';
process.env.GUN_HOST = '127.0.0.1';
process.env.GUN_DATA_PATH = path.join(testDirectory, 'gun-data');
process.env.ENABLE_DEMO_TAMPERING = 'false';
process.env.TRUSTPASS_ISSUER_INVITE_CODE = 'issuer-invite-for-tests';
process.env.TRUSTPASS_VERIFIER_INVITE_CODE = 'verifier-invite-for-tests';

const authStore = require('../auth/authStore');
const { requireAuth, requireRole, requireRequestHeader } = require('../auth/middleware');
const keyStore = require('../db/keystore');
const { encryptCredentialData, decryptCredentialData } = require('../crypto/credentialData');

test.after(async () => {
  const { closeGunServer } = require('../db/gunSetup');
  await closeGunServer();
  await new Promise((resolve) => setTimeout(resolve, 300));
  fs.rmSync(testDirectory, { recursive: true, force: true });
});

test('public signup permits holders but requires invitations for issuer and verifier roles', () => {
  assert.equal(authStore.registerAccount({
    email: 'holder@example.test', name: 'Test Holder', password: 'correct horse battery staple', role: 'holder',
  }).role, 'holder');
  assert.throws(() => authStore.registerAccount({
    email: 'issuer-denied@example.test', name: 'Test Issuer', password: 'correct horse battery staple', role: 'issuer',
  }), { status: 403 });
  assert.equal(authStore.registerAccount({
    email: 'issuer@example.test', name: 'Test College', password: 'correct horse battery staple', role: 'issuer', inviteCode: 'issuer-invite-for-tests',
  }).role, 'issuer');
  assert.equal(authStore.registerAccount({
    email: 'verifier@example.test', name: 'Test Employer', password: 'correct horse battery staple', role: 'verifier', inviteCode: 'verifier-invite-for-tests',
  }).role, 'verifier');
});

test('passwords are hashed, incorrect credentials fail, and sessions revoke cleanly', () => {
  const account = authStore.registerAccount({
    email: 'holder-auth@example.test', name: 'Account Holder', password: 'long secure phrase 42', role: 'holder',
  });
  const stored = fs.readFileSync(process.env.AUTH_STORE_PATH, 'utf8');
  assert.equal(stored.includes('long secure phrase 42'), false);
  assert.equal(authStore.authenticate(account.email, 'incorrect phrase'), null);
  const authenticated = authStore.authenticate(account.email, 'long secure phrase 42');
  assert.equal(authenticated.id, account.id);
  const token = authStore.createSession(account.id);
  assert.equal(authStore.getSessionAccount(token).id, account.id);
  authStore.destroySession(token);
  assert.equal(authStore.getSessionAccount(token), null);
});

test('account profile linking is immutable after first association', () => {
  const account = authStore.registerAccount({
    email: 'link@example.test', name: 'Linked Holder', password: 'long secure phrase 43', role: 'holder',
  });
  assert.equal(authStore.setAccountEntity(account.id, 'HOLDER-TEST01').entityId, 'HOLDER-TEST01');
  assert.throws(() => authStore.setAccountEntity(account.id, 'HOLDER-OTHER01'), { status: 409 });
});

test('API middleware rejects missing sessions, wrong roles, and browser mutations without request header', () => {
  let statusCode = 200;
  let responseBody;
  const response = {
    status(code) { statusCode = code; return this; },
    json(body) { responseBody = body; return this; },
  };
  let called = false;
  requireAuth({ headers: {}, get: () => '' }, response, () => { called = true; });
  assert.equal(statusCode, 401);
  assert.equal(called, false);
  assert.match(responseBody.error, /Sign in/);

  statusCode = 200;
  requireRole('issuer')({ user: { role: 'holder' } }, response, () => { called = true; });
  assert.equal(statusCode, 403);

  statusCode = 200;
  requireRequestHeader({ method: 'POST', get: () => undefined }, response, () => { called = true; });
  assert.equal(statusCode, 403);
});

test('private keys and credential claims are encrypted at rest', () => {
  const privateKey = 'PRIVATE KEY TEST MATERIAL';
  keyStore.savePrivateKey('ISSUER-TEST01', privateKey);
  const encryptedKeyFile = fs.readFileSync(process.env.TRUSTPASS_KEYSTORE_PATH, 'utf8');
  assert.equal(encryptedKeyFile.includes(privateKey), false);
  assert.equal(keyStore.getPrivateKey('ISSUER-TEST01'), privateKey);

  const claims = { name: 'Test Person', score: 91 };
  const encryptedClaims = encryptCredentialData(claims);
  assert.equal(JSON.stringify(encryptedClaims).includes('Test Person'), false);
  assert.deepEqual(decryptCredentialData(encryptedClaims), claims);
  const tamperedEnvelope = { ...encryptedClaims, ciphertext: `${encryptedClaims.ciphertext.slice(0, -4)}AAAA` };
  assert.throws(() => decryptCredentialData(tamperedEnvelope));
});

test('API flows enforce role and profile ownership while supporting private credential verification', async (t) => {
  const app = require('../server');
  const httpServer = await new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => resolve(server));
  });
  t.after(async () => {
    await new Promise((resolve) => httpServer.close(resolve));
    await new Promise((resolve) => setTimeout(resolve, 300));
  });
  const baseUrl = `http://127.0.0.1:${httpServer.address().port}`;

  async function request(method, route, { cookie, body } = {}) {
    const response = await fetch(`${baseUrl}${route}`, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-TrustPass-Request': '1',
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie')?.split(';')[0] };
  }

  const guest = await request('GET', '/api/holder/HOLDER-TEST001/credentials');
  assert.equal(guest.status, 401);

  const holderSignup = await request('POST', '/api/auth/register', {
    body: { email: 'flow-holder@example.test', name: 'Flow Holder', password: 'long secure phrase 44', role: 'holder' },
  });
  assert.equal(holderSignup.status, 201);
  const holderCookie = holderSignup.cookie;
  const roleDenied = await request('POST', '/api/issuer/register', { cookie: holderCookie, body: {} });
  assert.equal(roleDenied.status, 403);

  const holderProfile = await request('POST', '/api/holder/register', { cookie: holderCookie, body: { customId: 'HOLDER-TEST001' } });
  assert.equal(holderProfile.status, 200);
  assert.equal(holderProfile.body.account.entityId, 'HOLDER-TEST001');

  const secondHolder = await request('POST', '/api/auth/register', {
    body: { email: 'second-holder@example.test', name: 'Second Holder', password: 'long secure phrase 45', role: 'holder' },
  });
  const secondProfile = await request('POST', '/api/holder/register', { cookie: secondHolder.cookie, body: { customId: 'HOLDER-TEST002' } });
  assert.equal(secondProfile.status, 200);
  const crossWalletRead = await request('GET', '/api/holder/HOLDER-TEST001/credentials', { cookie: secondHolder.cookie });
  assert.equal(crossWalletRead.status, 403);

  const issuerSignup = await request('POST', '/api/auth/register', {
    body: { email: 'flow-issuer@example.test', name: 'Flow College', password: 'long secure phrase 46', role: 'issuer', inviteCode: 'issuer-invite-for-tests' },
  });
  assert.equal(issuerSignup.status, 201);
  const issuerProfile = await request('POST', '/api/issuer/register', { cookie: issuerSignup.cookie, body: { customId: 'ISSUER-TEST001' } });
  assert.equal(issuerProfile.status, 200);

  const issue = await request('POST', '/api/issuer/issue', {
    cookie: issuerSignup.cookie,
    body: { issuerId: 'ISSUER-TEST001', holderId: 'HOLDER-TEST001', schemaType: 'marksheet', data: { name: 'Private Claim', PCM: 91 } },
  });
  assert.equal(issue.status, 200);
  const credentialId = issue.body.credentialId;

  const encryptedRecord = await require('../db/gunSetup').getGunData('credentials', credentialId);
  assert.equal(JSON.parse(encryptedRecord.data).encrypted, true);

  const stolenDelete = await request('DELETE', `/api/holder/credential/${credentialId}`, { cookie: secondHolder.cookie });
  assert.equal(stolenDelete.status, 403);

  const verifierSignup = await request('POST', '/api/auth/register', {
    body: { email: 'flow-verifier@example.test', name: 'Flow Employer', password: 'long secure phrase 47', role: 'verifier', inviteCode: 'verifier-invite-for-tests' },
  });
  assert.equal(verifierSignup.status, 201);
  const verified = await request('POST', '/api/verifier/verify', {
    cookie: verifierSignup.cookie,
    body: { credentialId, ruleField: 'PCM', ruleOperator: '>=', ruleValue: '85' },
  });
  assert.equal(verified.status, 200);
  assert.equal(verified.body.transaction.result, 'eligible');
  assert.deepEqual(verified.body.verificationDetails.disclosedFields, { PCM: 91 });
  assert.equal(Object.hasOwn(verified.body.verificationDetails.disclosedFields, 'name'), false);
  const { gun } = require('../db/gunSetup');
  await new Promise((resolve) => setTimeout(resolve, 250));
  gun.get('credentials').get(credentialId).get('holderId').put('HOLDER-TEST002');
  await new Promise((resolve) => setTimeout(resolve, 250));
  const metadataTamper = await request('POST', '/api/verifier/verify', {
    cookie: verifierSignup.cookie,
    body: { credentialId, ruleField: 'PCM', ruleOperator: '>=', ruleValue: '85' },
  });
  assert.equal(metadataTamper.body.transaction.result, 'tampered_data');
  assert.equal(metadataTamper.body.verificationDetails.signatureValid, false);
  gun.get('credentials').get(credentialId).get('holderId').put('HOLDER-TEST001');
  await new Promise((resolve) => setTimeout(resolve, 250));

  const revoked = await request('POST', '/api/issuer/revoke', {
    cookie: issuerSignup.cookie,
    body: { credentialId, issuerId: 'ISSUER-TEST001' },
  });
  assert.equal(revoked.status, 200);
  const revokedCheck = await request('POST', '/api/verifier/verify', {
    cookie: verifierSignup.cookie,
    body: { credentialId, ruleField: 'PCM', ruleOperator: '>=', ruleValue: '85' },
  });
  assert.equal(revokedCheck.body.transaction.result, 'revoked');
  assert.equal(revokedCheck.body.verificationDetails.revocationValid, true);
  gun.get('credentials').get(credentialId).get('status').put('active');
  await new Promise((resolve) => setTimeout(resolve, 250));
  const flippedStatus = await request('POST', '/api/verifier/verify', {
    cookie: verifierSignup.cookie,
    body: { credentialId, ruleField: 'PCM', ruleOperator: '>=', ruleValue: '85' },
  });
  assert.equal(flippedStatus.body.transaction.result, 'revoked');
  await new Promise((resolve) => setTimeout(resolve, 350));
  const verifierTransactions = await request('GET', '/api/verifier/transactions/all', { cookie: verifierSignup.cookie });
  assert.equal(verifierTransactions.status, 200);
  assert.equal(verifierTransactions.body.transactions.length, 4);
  assert.equal(Object.hasOwn(verifierTransactions.body.transactions[0], 'actualValue'), false);
  const verifierActivity = await request('GET', '/api/audit/mine', { cookie: verifierSignup.cookie });
  assert.equal(verifierActivity.status, 200);
  assert.ok(verifierActivity.body.events.some((event) => event.action === 'credential_verified'));
  assert.ok(verifierActivity.body.events.every((event) => event.actorAccountId === verifierSignup.body.account.id));
  const issuerActivity = await request('GET', '/api/audit/mine', { cookie: issuerSignup.cookie });
  assert.equal(issuerActivity.status, 200);
  assert.ok(issuerActivity.body.events.some((event) => event.action === 'credential_issued'));
  assert.ok(issuerActivity.body.events.every((event) => event.actorAccountId === issuerSignup.body.account.id));

  await t.test('group verification counts credentials, scopes issuer data and records activity', async (groupTest) => {
    const groupId = issuerProfile.body.issuer.groupCredentialId;
    const directory = await request('GET', '/api/issuer/list');
    assert.equal(directory.status, 200);
    assert.ok(directory.body.issuers.some((issuer) => issuer.issuerId === 'ISSUER-TEST001'));
    assert.ok(directory.body.issuers.every((issuer) => !Object.hasOwn(issuer, 'groupCredentialId')));
    const profile = await request('GET', '/api/issuer/profile', { cookie: issuerSignup.cookie });
    assert.equal(profile.body.issuer.groupCredentialId, groupId);

    async function checkGroup(id, cookie = verifierSignup.cookie) {
      return request('POST', '/api/verifier/verify-group', {
        cookie, body: { groupCredentialId: id, ruleField: ' PCM ', ruleOperator: '>=', ruleValue: 85 },
      });
    }
    assert.equal((await checkGroup(groupId, holderCookie)).status, 403);
    const otherSignup = await request('POST', '/api/auth/register', {
      body: { email: 'group-issuer@example.test', name: 'Other College', password: 'long secure phrase 48', role: 'issuer', inviteCode: 'issuer-invite-for-tests' },
    });
    const other = await request('POST', '/api/issuer/register', { cookie: otherSignup.cookie, body: { customId: 'ISSUER-OTHER01' } });
    const empty = await checkGroup(other.body.issuer.groupCredentialId);
    assert.equal(empty.status, 200);
    assert.equal(empty.body.summary.totalCredentials, 0);
    assert.equal(empty.body.transaction.signatureValid, false);

    for (const data of [{ PCM: 85 }, { PCM: 84 }, { degree: 'BSc' }]) {
      const issued = await request('POST', '/api/issuer/issue', {
        cookie: issuerSignup.cookie,
        body: { issuerId: 'ISSUER-TEST001', holderId: 'HOLDER-TEST001', schemaType: 'custom', data },
      });
      assert.equal(issued.status, 200);
    }
    const group = await checkGroup(groupId.toLowerCase());
    assert.equal(group.status, 200);
    assert.deepEqual(group.body.summary, { totalCredentials: 4, verifiedCredentials: 3, eligibleCount: 1, invalidCredentials: 0, revokedCredentials: 1, missingFieldCount: 1 });
    const history = await request('GET', '/api/audit/mine', { cookie: verifierSignup.cookie });
    assert.ok(history.body.events.some((event) => event.action === 'issuer_group_verified' && event.subjectId === groupId));

    await groupTest.test('issuer history and wallet details respect account boundaries', async () => {
      const mine = await request('GET', '/api/issuer/credentials', { cookie: issuerSignup.cookie });
      assert.equal(mine.status, 200);
      assert.equal(mine.body.credentials.length, 4);
      const revokedEntry = mine.body.credentials.find((record) => record.credentialId === credentialId);
      assert.equal(revokedEntry.status, 'revoked');
      assert.equal(Object.hasOwn(revokedEntry, 'data'), false);
      const otherHistory = await request('GET', '/api/issuer/credentials', { cookie: otherSignup.cookie });
      assert.deepEqual(otherHistory.body.credentials, []);
      assert.equal((await request('GET', '/api/issuer/credentials', { cookie: holderCookie })).status, 403);
      const wallet = await request('GET', '/api/holder/HOLDER-TEST001/credentials', { cookie: holderCookie });
      assert.equal(wallet.body.holderDID, holderProfile.body.holder.holderDID);
      assert.equal(wallet.body.credentials.find((record) => record.credentialId === credentialId).status, 'revoked');
    });

    // Simulate an issuer profile saved before group IDs were introduced.
    await new Promise((resolve, reject) => gun.get('issuers').get('ISSUER-OTHER01').put({ groupCredentialId: null }, (ack) => ack.err ? reject(new Error(String(ack.err))) : resolve()));
    const readProfile = () => request('GET', '/api/issuer/profile', { cookie: otherSignup.cookie });
    const [first, second] = await Promise.all([readProfile(), readProfile()]);
    assert.match(first.body.issuer.groupCredentialId, /^GROUP-[A-F0-9]{32}$/);
    assert.equal(second.body.issuer.groupCredentialId, first.body.issuer.groupCredentialId);
    assert.equal((await readProfile()).body.issuer.groupCredentialId, first.body.issuer.groupCredentialId);
    assert.equal((await checkGroup(first.body.issuer.groupCredentialId)).body.summary.totalCredentials, 0);
  });

  await t.test('rotation preserves historical signatures and compromise invalidates only the affected versions', async () => {
    const rotate = (version, reason, cookie = issuerSignup.cookie, password = 'long secure phrase 46') =>
      request('POST', '/api/issuer/keys/rotate', { cookie, body: { version, reason, password } });
    const rule = { ruleField: 'PCM', ruleOperator: '>=', ruleValue: 85 };
    const verify = (id) => request('POST', '/api/verifier/verify', {
      cookie: verifierSignup.cookie, body: { credentialId: id, ...rule },
    });
    const group = () => request('POST', '/api/verifier/verify-group', {
      cookie: verifierSignup.cookie, body: { groupCredentialId: issuerProfile.body.issuer.groupCredentialId, ...rule },
    });

    assert.equal((await rotate(1, 'retire', holderCookie)).status, 403);
    assert.equal((await rotate(1, 'retire', issuerSignup.cookie, 'incorrect')).status, 403);
    const rotated = await rotate(1, 'retire');
    assert.equal(rotated.status, 200);
    assert.equal(rotated.body.issuer.keyVersion, 2);
    assert.equal(rotated.body.issuer.keyHistory[0].did, issuerProfile.body.issuer.issuerDID);
    assert.notEqual(rotated.body.issuer.issuerDID, issuerProfile.body.issuer.issuerDID);
    assert.equal((await rotate(1, 'retire')).status, 409);
    assert.equal((await verify(credentialId)).body.transaction.result, 'revoked');
    assert.equal((await group()).body.summary.verifiedCredentials, 3);
    const issued = await request('POST', '/api/issuer/issue', {
      cookie: issuerSignup.cookie, body: { issuerId: 'ISSUER-TEST001', holderId: 'HOLDER-TEST001', schemaType: 'marksheet', data: { name: 'Test holder', PCM: 92 } },
    });
    assert.equal(issued.status, 200);
    assert.equal((await require('../db/gunSetup').getGunData('credentials', issued.body.credentialId)).signingKeyVersion, 2);
    assert.equal((await rotate(1, 'compromised')).body.issuer.keyVersion, 2);
    assert.equal((await verify(credentialId)).body.transaction.result, 'compromised_signing_key');
    assert.equal((await verify(issued.body.credentialId)).body.transaction.result, 'eligible');
    const summary = (await group()).body.summary;
    assert.equal(summary.invalidCredentials, 4);
    assert.equal(summary.eligibleCount, 1);
    assert.equal((await rotate(2, 'compromised')).body.issuer.keyVersion, 3);
    assert.equal((await verify(issued.body.credentialId)).body.transaction.result, 'compromised_signing_key');
    const directory = (await request('GET', '/api/issuer/list')).body.issuers;
    const published = directory.find((item) => item.issuerId === 'ISSUER-TEST001');
    assert.deepEqual(published.keyHistory.map((item) => item.status), ['compromised', 'compromised', 'active']);
    assert.doesNotMatch(JSON.stringify(published), /PRIVATE KEY|groupCredentialId/);
    const audit = (await request('GET', '/api/audit/mine', { cookie: issuerSignup.cookie })).body.events;
    assert.ok(audit.some((event) => event.action === 'issuer_key_compromised'));
  });
});
