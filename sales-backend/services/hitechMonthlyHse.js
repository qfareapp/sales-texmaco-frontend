const workbookGroups = require('./hitechWorkbookFields');
const meanKeys = new Set(['hse.employees', 'hse.hours']);
const optionalIncidentKeys = new Set(['hse.first_aid_cases', 'hse.lost_time', 'hse.restricted', 'hse.fatality', 'hse.minor', 'hse.near_miss', 'hse.dangerous', 'hse.fire', 'hse.environment', 'hse.unsafe', 'hse.complaints']);
const definitions = workbookGroups.filter(group => group.source === 'HSE').flatMap(group => group.fields).map(field => ({
  ...field,
  aggregation: meanKeys.has(field.key) ? 'average' : 'sum',
}));
function validateDailyHse(sourceKey, value) {
  if (!sourceKey || !sourceKey.startsWith('hse.')) return;
  if (value < 0) { const error = new Error('HSE daily values cannot be negative.'); error.status = 400; throw error; }
  if (!['hse.hours', 'hse.safe_hours', 'hse.first_aid'].includes(sourceKey) && !Number.isInteger(value)) {
    const error = new Error('Enter a whole number for daily manpower or event counts.'); error.status = 400; throw error;
  }
}

function summarizeMonthlyHse(metrics, entries) {
  const keyById = new Map(metrics.map(metric => [String(metric._id), metric.sourceKey]));
  const configuredKeys = new Set(metrics.map(metric => metric.sourceKey));
  const values = new Map();
  for (const entry of entries) {
    const key = keyById.get(String(entry.metric));
    if (!key || !Number.isFinite(entry.value)) continue;
    const current = values.get(key) || { sum: 0, count: 0 };
    current.sum += entry.value; current.count += 1;
    values.set(key, current);
  }
  return definitions.filter(field => field.key !== 'hse.first_aid_cases').map(field => {
    // The workbook calls this a rate, but the agreed monthly measure is the count.
    // Ignore legacy values entered directly against the old rate field.
    const inputKey = field.key === 'hse.first_aid' ? 'hse.first_aid_cases' : field.key;
    const data = values.get(inputKey) || { sum: 0, count: 0 };
    const noApprovedEntries = !data.count && configuredKeys.has(inputKey) && optionalIncidentKeys.has(inputKey);
    return { key: field.key, name: field.name, aggregation: field.aggregation, reportedDays: data.count, noApprovedEntries,
      value: !data.count ? null : field.aggregation === 'average' ? data.sum / data.count : data.sum };
  });
}
module.exports = { definitions, summarizeMonthlyHse, validateDailyHse };
