process.env.HITECH_JWT_SECRET = 'test-only-hitech-secret-at-least-32-characters';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeMonthlyHse, validateDailyHse } = require('../services/hitechMonthlyHse');
const express = require('express');
const jwt = require('jsonwebtoken');
const Metric = require('../models/HiTechMetric');
const Daily = require('../models/HiTechDailyEntry');
const router = require('../routes/hitech.routes');

test('monthly HSE results average reported manpower and hours, and total daily events', () => {
  const metrics = [{ _id: 'a', sourceKey: 'hse.employees' }, { _id: 'b', sourceKey: 'hse.hours' }, { _id: 'c', sourceKey: 'hse.near_miss' }, { _id: 'd', sourceKey: 'hse.safe_hours' }, { _id: 'e', sourceKey: 'hse.first_aid' }, { _id: 'f', sourceKey: 'hse.first_aid_cases' }, { _id: 'g', sourceKey: 'hse.fatality' }];
  const entries = [
    { metric: 'a', value: 100 }, { metric: 'a', value: 120 },
    { metric: 'b', value: 800 }, { metric: 'b', value: 960 },
    { metric: 'c', value: 0 }, { metric: 'c', value: 2 },
    { metric: 'd', value: 800 }, { metric: 'd', value: 960 },
    { metric: 'e', value: 99 }, // Legacy rate values must not be counted.
    { metric: 'f', value: 1 }, { metric: 'f', value: 2 },
  ];
  const result = new Map(summarizeMonthlyHse(metrics, entries).map(row => [row.key, row]));
  assert.equal(result.get('hse.employees').value, 110);
  assert.equal(result.get('hse.hours').value, 880);
  assert.equal(result.get('hse.near_miss').value, 2);
  assert.equal(result.get('hse.near_miss').reportedDays, 2);
  assert.equal(result.get('hse.safe_hours').value, 1760);
  assert.equal(result.get('hse.first_aid').value, 3);
  assert.equal(result.get('hse.first_aid').reportedDays, 2);
  assert.equal(result.has('hse.first_aid_cases'), false);
  assert.equal(result.get('hse.fatality').noApprovedEntries, true);
  assert.equal(result.get('hse.fire').value, null);
});

test('first-aid monthly count handles no reports and unconfigured daily field', () => {
  const configured = summarizeMonthlyHse([{ _id: 'c', sourceKey: 'hse.first_aid_cases' }], []);
  assert.equal(configured.find(row => row.key === 'hse.first_aid').value, null);
  assert.equal(configured.find(row => row.key === 'hse.first_aid').noApprovedEntries, true);
  const notConfigured = summarizeMonthlyHse([{ _id: 'r', sourceKey: 'hse.first_aid' }], [{ metric: 'r', value: 5 }]);
  assert.equal(notConfigured.find(row => row.key === 'hse.first_aid').value, null);
});

test('daily HSE validation rejects negative and fractional counts', () => {
  assert.throws(() => validateDailyHse('hse.employees', -1), /negative/);
  assert.throws(() => validateDailyHse('hse.near_miss', 1.5), /whole number/);
  assert.doesNotThrow(() => validateDailyHse('hse.hours', 7.5));
  assert.doesNotThrow(() => validateDailyHse('hse.near_miss', 0));
});

test('monthly HSE endpoint only reads approved entries within the requested month', async t => {
  const oldMetric = Metric.find; const oldDaily = Daily.find;
  let filter;
  Metric.find = () => ({ select: () => ({ lean: async () => [{ _id: 'm1', sourceKey: 'hse.employees' }] }) });
  Daily.find = query => { filter = query; return { select: () => ({ lean: async () => [{ metric: 'm1', value: 100 }, { metric: 'm1', value: 120 }] }) }; };
  const app = express(); app.use('/api/hitech', router);
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  t.after(() => { server.close(); Metric.find = oldMetric; Daily.find = oldDaily; });
  const url = `http://127.0.0.1:${server.address().port}/api/hitech/hse-monthly-summary?month=2026-02`;
  const token = role => jwt.sign({ username: 'test', role }, process.env.HITECH_JWT_SECRET);
  assert.equal((await fetch(url, { headers: { Authorization: `Bearer ${token('hitech-employee')}` } })).status, 200);
  const res = await fetch(url, { headers: { Authorization: `Bearer ${token('hitech-reviewer')}` } });
  assert.equal(res.status, 200);
  assert.deepEqual(filter, { status: { $in: ['saved', 'approved'] }, metric: { $in: ['m1'] }, date: { $gte: '2026-02-01', $lte: '2026-02-31' } });
  assert.equal((await res.json()).fields.find(f => f.key === 'hse.employees').value, 110);
});
