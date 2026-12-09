process.env.HITECH_JWT_SECRET = 'test-only-hitech-secret-at-least-32-characters';
const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const jwt = require('jsonwebtoken');
const Metric = require('../models/HiTechMetric');
const groups = require('../services/hitechWorkbookFields');
const router = require('../routes/hitech.routes');

test('workbook setup is restricted, idempotent and does not import values', async t => {
  const fields = groups.flatMap(g => g.fields);
  assert.equal(new Set(fields.map(f => f.key)).size, fields.length);
  assert.equal(fields.filter(f => f.key.startsWith('hse.')).length, 18);
  assert.equal(fields.filter(f => f.key.startsWith('kpi.')).length, 14);
  const existing = new Set();
  const original = Metric.updateOne;
  Metric.updateOne = async (query, update) => {
    assert.equal(update.$setOnInsert.value, undefined);
    assert.equal(update.$setOnInsert.target, undefined);
    const created = !existing.has(query.sourceKey);
    existing.add(query.sourceKey);
    return { upsertedCount: created ? 1 : 0 };
  };
  const app = express(); app.use(express.json()); app.use('/api/hitech', router);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => { server.close(); Metric.updateOne = original; });
  const url = `http://127.0.0.1:${server.address().port}/api/hitech`;
  const token = role => jwt.sign({ role, username: role }, process.env.HITECH_JWT_SECRET);
  const request = async role => fetch(`${url}/workbook-fields/setup`, { method: 'POST', headers: { Authorization: `Bearer ${token(role)}` } });
  let response = await request('hitech-reviewer');
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { created: fields.length, total: fields.length });
  response = await request('hitech-reviewer');
  assert.deepEqual(await response.json(), { created: 0, total: fields.length });
});
