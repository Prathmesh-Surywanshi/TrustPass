const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { createRequire } = require('node:module');
const { chromium } = require('playwright');

test('issue, find, verify, revoke and delete a credential across three workspaces', { timeout: 90000 }, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trustpass-workflow-'));
  const server = http.createServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = 'http://127.0.0.1:' + server.address().port;
  Object.assign(process.env, {
    NODE_ENV: 'test', TRUSTPASS_SERVE_FRONTEND: 'true', GUN_HOST: '127.0.0.1', GUN_PORT: '0', GUN_AXE_ENABLED: 'false',
    TRUSTPASS_ALLOWED_ORIGINS: base, GUN_DATA_PATH: path.join(dir, 'gun'),
    AUTH_STORE_PATH: path.join(dir, 'accounts.json'), TRUSTPASS_KEYSTORE_PATH: path.join(dir, 'keys.enc'),
    TRUSTPASS_DATA_KEY: '1'.repeat(64), TRUSTPASS_KEYSTORE_KEY: '2'.repeat(64),
    TRUSTPASS_ISSUER_INVITE_CODE: 'test-issuer', TRUSTPASS_VERIFIER_INVITE_CODE: 'test-verifier',
    ENABLE_DEMO_TAMPERING: 'false',
  });
  const backend = createRequire(path.resolve(__dirname, '../../backend/package.json'));
  const app = backend('./server');
  // Serve the built dashboards through the same Express routes used on Render.
  server.on('request', app);
  let browser;
  t.after(async () => {
    await browser?.close();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
    await backend('./db/gunSetup').closeGunServer();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  });
  browser = await chromium.launch({ channel: process.env.TRUSTPASS_BROWSER_CHANNEL || undefined });
  async function signup(role) {
    const page = await (await browser.newContext()).newPage();
    page.setDefaultTimeout(8000);
    await page.goto(base);
    await page.getByRole('button', { name: 'Create an account' }).click();
    await page.getByRole('combobox', { name: 'Role', exact: true }).selectOption(role);
    await page.getByRole('textbox', { name: /name/i }).fill('Test ' + role);
    await page.getByLabel('EMAIL').fill(role + '@example.test');
    await page.getByLabel(/PASSWORD/).fill('sample classroom password');
    if (role !== 'holder') await page.getByLabel(/INVITATION CODE/).fill('test-' + role);
    await page.getByRole('button', { name: /create .* account/i }).click();
    await page.waitForURL(base + '/' + role);
    return page;
  }

  const holder = await signup('holder');
  await holder.getByPlaceholder('Assigned automatically if left blank').fill('HOLDER-DEMO');
  await holder.getByRole('button', { name: 'Register Identity' }).click();
  await holder.getByText('Identity linked to this account').waitFor();

  const issuer = await signup('issuer');
  await issuer.getByPlaceholder('e.g. ISSUER-001').fill('ISSUER-DEMO');
  await issuer.locator('form').filter({ has: issuer.getByPlaceholder('e.g. ISSUER-001') }).getByRole('button').click();
  await issuer.getByText(/^GROUP-[A-F0-9]{32}$/).waitFor();
  const groupId = await issuer.getByText(/^GROUP-[A-F0-9]{32}$/).innerText();
  await issuer.getByRole('button', { name: 'Marksheet (89%)' }).click();
  await issuer.getByPlaceholder('e.g. HOLDER-001').fill('HOLDER-DEMO');
  await issuer.getByRole('button', { name: 'Issue Signed Verifiable Credential' }).click();
  const history = issuer.locator('section').filter({ has: issuer.getByRole('heading', { name: 'Issued credentials', exact: true }) });
  const idCell = history.getByRole('cell', { name: /^CRED-/ });
  const id = await idCell.innerText();
  await issuer.getByText(/Manage signing keys/).click();
  await issuer.getByLabel('Key action').selectOption('retire/1');
  await issuer.getByLabel('Confirm your password').fill('sample classroom password');
  await issuer.getByRole('button', { name: 'Confirm key update' }).click();
  await issuer.getByText('Signing key history updated.').waitFor();
  await issuer.reload();
  await idCell.waitFor();
  await history.getByLabel('Statuses').selectOption('revoked');
  await history.getByText('No issued credentials match your filters.').waitFor();
  await history.getByRole('button', { name: 'Clear filters' }).click();

  await holder.reload();
  await holder.getByText(id, { exact: true }).waitFor();
  await holder.getByText(/^did:key:z6Mk/).waitFor();
  await holder.getByLabel('Search credential or issuer ID').fill('unknown issuer');
  await holder.getByText('No credentials match your filters.').waitFor();
  await holder.getByRole('button', { name: 'Clear filters' }).click();
  await holder.getByLabel('Schemas').selectOption('marksheet');
  await holder.getByRole('button', { name: 'Toggle credential details' }).click();
  await holder.getByText('Ed25519 signature', { exact: true }).waitFor();

  const verifier = await signup('verifier');
  await verifier.getByRole('button', { name: 'Issuer Group', exact: true }).click();
  await verifier.getByPlaceholder('e.g. GROUP-0123ABCD...').fill(groupId);
  await verifier.getByRole('button', { name: 'Rule: PCM >= 85' }).click();
  await verifier.getByRole('button', { name: 'Execute Automated Verification' }).click();
  const eligible = verifier.getByText('Eligible credentials:', { exact: true }).locator('..');
  await eligible.waitFor();
  assert.match(await eligible.innerText(), /1$/);

  await history.getByRole('button', { name: 'Select for revocation' }).click();
  assert.equal(await issuer.getByPlaceholder('Target CRED-ID to Revoke').inputValue(), id);
  await issuer.getByRole('button', { name: 'Revoke', exact: true }).click();
  await history.getByRole('cell', { name: 'revoked', exact: true }).waitFor();
  await verifier.getByRole('button', { name: 'Demo Test Lab' }).click();
  await verifier.getByLabel('Credential ID', { exact: true }).fill(id);
  await verifier.getByLabel('Expected result').selectOption('revoked');
  await verifier.getByRole('button', { name: 'Run marksheet test' }).click();
  await verifier.getByText('Passed. The verifier returned the expected result (revoked).').waitFor();

  await verifier.getByRole('button', { name: 'Verifier Engine' }).click();
  await verifier.getByLabel('Results').selectOption('revoked');
  await verifier.getByRole('cell', { name: 'REVOKED', exact: true }).waitFor();
  await verifier.getByLabel('Targets').selectOption('issuer group');
  await verifier.getByText('No verifications match your filters.').waitFor();
  await verifier.getByRole('button', { name: 'My Activity' }).click();
  await verifier.getByLabel('Actions').selectOption('issuer_group_verified');
  await verifier.getByRole('cell', { name: groupId, exact: true }).waitFor();
  await verifier.getByRole('button', { name: 'Issuer Directory' }).click();
  await verifier.getByLabel('Directory order').selectOption('name');
  await verifier.getByPlaceholder('Search by name, ID, or DID...').fill('ISSUER-DEMO');
  await verifier.getByText('ISSUER-DEMO', { exact: true }).waitFor();

  await holder.getByRole('button', { name: 'Refresh', exact: true }).click();
  await holder.getByLabel('Statuses').selectOption('revoked');
  holder.once('dialog', (dialog) => dialog.accept());
  await holder.getByRole('button', { name: 'Delete ' + id }).click();
  await holder.getByText(/No credentials found for holder ID/).waitFor();
  await verifier.goto(base + '/issuer');
  await verifier.waitForURL(base + '/verifier');
  await verifier.getByRole('button', { name: 'Sign out' }).click();
  await verifier.waitForURL(base + '/login');
});
