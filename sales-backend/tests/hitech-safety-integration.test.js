process.env.HITECH_JWT_SECRET = 'test-only-hitech-secret-at-least-32-characters';
const test = require('node:test');
const assert = require('node:assert/strict');
const { mockDrillAnalysis, isDerivedSafetyMetric } = require('../services/hitechSafetyIntegration');
const { summarizeMonthlyHse } = require('../services/hitechMonthlyHse');
const express = require('express');
const jwt = require('jsonwebtoken');
const Metric = require('../models/HiTechMetric');
const Daily = require('../models/HiTechDailyEntry');
const router = require('../routes/hitech.routes');

test('mock drill analysis uses Indian financial-year quarters and retains source records', () => {
  const result = mockDrillAnalysis(2026, [
    { _id: 'a', date: '2026-04-07', value: 2 },
    { _id: 'b', date: '2026-06-03', value: 1 },
    { _id: 'c', date: '2027-01-15', value: 1 },
  ]);
  assert.equal(result.quarters[0].observedCount, 3);
  assert.equal(result.quarters[0].months[0].period, '2026-04');
  assert.equal(result.quarters[0].months[1].value, null);
  assert.deepEqual(result.quarters[0].months[0].sources, [{ id: 'a', date: '2026-04-07', value: 2 }]);
  assert.equal(result.quarters[3].observedCount, 1);
  assert.equal(result.observedTotal, 4);
  assert.equal(result.coverage, 'unconfirmed');
  assert.equal(result.milestoneStatus, 'unavailable');
  assert.equal(result.accidentsAndInjuries.value, null);
});

test('unreported incident counts are unknown, not a confirmed zero', () => {
  const result = summarizeMonthlyHse([{ _id: 'a', sourceKey: 'hse.near_miss' }], []);
  assert.equal(result.find(row => row.key === 'hse.near_miss').value, null);
  assert.equal(isDerivedSafetyMetric('kpi.drill_kpi'), true);
  assert.equal(isDerivedSafetyMetric('kpi.accident_kpi'), true);
  assert.equal(isDerivedSafetyMetric('kpi.production'), false);
});

test('safety KPI endpoint restricts access and queries approved HSE source records', async t => {
  const originalMetric = Metric.findOne; const originalDaily = Daily.find;
  let requested;
  Metric.findOne = () => ({ select: () => ({ lean: async () => ({ _id: 'drill-id' }) }) });
  Daily.find = filter => { requested = filter; return { select() { return this; }, sort() { return this; }, lean: async () => [{ _id: 'source-id', date: '2026-05-01', value: 2 }] }; };
  const app = express(); app.use('/api/hitech', router);
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  t.after(() => { server.close(); Metric.findOne = originalMetric; Daily.find = originalDaily; });
  const base = `http://127.0.0.1:${server.address().port}/api/hitech/safety-kpis?fy=2026`;
  const header = role => ({ Authorization: `Bearer ${jwt.sign({ username: role, role }, process.env.HITECH_JWT_SECRET)}` });
  assert.equal((await fetch(base, { headers: header('hitech-employee') })).status, 200);
  const response = await fetch(base, { headers: header('hitech-reviewer') });
  assert.equal(response.status, 200);
  assert.deepEqual(requested, { metric: 'drill-id', status: { $in: ['saved', 'approved'] }, date: { $gte: '2026-04-01', $lte: '2027-03-31' } });
  const data = await response.json();
  assert.equal(data.quarters[0].observedCount, 2);
  assert.equal(data.quarters[0].months[1].sources[0].id, 'source-id');
});
