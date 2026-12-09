function numeric(value, label) {
  if ((typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '' || !Number.isFinite(Number(value))) {
    const error = new Error(`${label} must be a finite number.`); error.status = 400; throw error;
  }
  return Number(value);
}

function calculate(metric, data) {
  const method = metric.calculationMethod || 'direct';
  if (method === 'direct') return { value: numeric(data.value, 'Value'), rawInputs: undefined, calculationSnapshot: { method } };
  if (method !== 'percentage') { const error = new Error('Unsupported calculation method.'); error.status = 400; throw error; }
  const numerator = numeric(data.numerator, metric.numeratorLabel || 'Numerator');
  const denominator = numeric(data.denominator, metric.denominatorLabel || 'Denominator');
  if (denominator <= 0) { const error = new Error('Denominator must be greater than zero.'); error.status = 400; throw error; }
  const value = numerator / denominator * 100;
  if (!Number.isFinite(value)) { const error = new Error('Calculated value is not finite.'); error.status = 400; throw error; }
  return { value, rawInputs: { numerator, denominator }, calculationSnapshot: { method, numeratorLabel: metric.numeratorLabel, denominatorLabel: metric.denominatorLabel } };
}
module.exports = { calculate };
