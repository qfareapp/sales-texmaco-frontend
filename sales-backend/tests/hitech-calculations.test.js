const test = require('node:test');
const assert = require('node:assert/strict');
const { calculate } = require('../services/hitechCalculations');

test('direct values require a finite numeric input', () => {
  assert.equal(calculate({}, { value: '0' }).value, 0);
  for (const value of ['', ' ', null, true, [], 'Infinity']) assert.throws(() => calculate({}, { value }), /finite number/);
});

test('percentage uses server-side raw values and captures its definition', () => {
  const metric = { calculationMethod: 'percentage', numeratorLabel: 'On time', denominatorLabel: 'Total' };
  const result = calculate(metric, { numerator: 9, denominator: 10, value: 999 });
  assert.equal(result.value, 90);
  assert.deepEqual(result.rawInputs, { numerator: 9, denominator: 10 });
  assert.deepEqual(result.calculationSnapshot, { method: 'percentage', numeratorLabel: 'On time', denominatorLabel: 'Total' });
  for (const denominator of [0, -1]) assert.throws(() => calculate(metric, { numerator: 3, denominator }), /greater than zero/);
  assert.throws(() => calculate(metric, { numerator: '', denominator: 5 }), /finite number/);
});
