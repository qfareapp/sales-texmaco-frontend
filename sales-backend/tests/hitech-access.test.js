const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const InspectorAccount = require('../models/InspectorAccount');
const auth = require('../routes/auth.routes');
const hitech = require('../routes/hitech.routes');

test('Hi-Tech credentials and API are isolated from other accounts', async t => {
  process.env.HITECH_JWT_SECRET = 'test-only-hitech-secret-at-least-32-characters';
  process.env.HITECH_REVIEWER_USERNAME = 'ht-reviewer-test';
  process.env.HITECH_REVIEWER_PASSWORD = 'reviewer-test-password';
  process.env.HITECH_EMPLOYEE_USERNAME = 'ht-employee-test';
  process.env.HITECH_EMPLOYEE_PASSWORD = 'employee-test-password';
  const findOne = InspectorAccount.findOne;
  InspectorAccount.findOne = () => ({ select: () => ({ lean: async () => null }) });
  const app = express(); app.use(express.json()); app.use('/auth', auth); app.use('/hitech', hitech);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => { server.close(); InspectorAccount.findOne = findOne; });
  const base = `http://127.0.0.1:${server.address().port}`;
  const login = async (username, password) => fetch(`${base}/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
  const access = async token => fetch(`${base}/hitech/workbook-fields`, { headers: { Authorization: `Bearer ${token}` } });
  for (const [username, password, role] of [['ht-reviewer-test', 'reviewer-test-password', 'hitech-reviewer'], ['ht-employee-test', 'employee-test-password', 'hitech-employee']]) {
    const response = await login(username, password);
    assert.equal(response.status, 200);
    const session = await response.json();
    assert.equal(session.role, role);
    assert.equal((await access(session.token)).status, 200);
  }
  assert.equal((await login('ht-reviewer-test', 'wrong')).status, 401);
  const legacyAdmin = jwt.sign({ username: 'admin', role: 'admin' }, 'texmaco_secret_key');
  const forgedReviewer = jwt.sign({ username: 'attacker', role: 'hitech-reviewer' }, 'texmaco_secret_key');
  assert.equal((await access(legacyAdmin)).status, 401);
  assert.equal((await access(forgedReviewer)).status, 401);
  delete process.env.HITECH_JWT_SECRET;
  assert.equal((await login('ht-reviewer-test', 'reviewer-test-password')).status, 401);
});
