const derivedSafetyKeys = new Set(['kpi.accident_kpi', 'kpi.drill_kpi']);
const isDerivedSafetyMetric = key => derivedSafetyKeys.has(key);

function mockDrillAnalysis(startYear, records) {
  const months = Array.from({ length: 12 }, (_, index) => {
    const year = startYear + (index >= 9 ? 1 : 0);
    const month = ((index + 3) % 12) + 1;
    const period = `${year}-${String(month).padStart(2, '0')}`;
    const sources = records.filter(row => row.date.startsWith(period));
    return { period, value: sources.length ? sources.reduce((sum, row) => sum + row.value, 0) : null, sources: sources.map(row => ({ id: String(row._id), date: row.date, value: row.value })) };
  });
  const quarters = Array.from({ length: 4 }, (_, index) => {
    const part = months.slice(index * 3, index * 3 + 3);
    const available = part.filter(item => item.value !== null);
    return { quarter: index + 1, observedCount: available.length ? available.reduce((sum, item) => sum + item.value, 0) : null, monthsWithEntries: available.length, months: part };
  });
  const available = months.filter(item => item.value !== null);
  return { financialYear: startYear, quarters, observedTotal: available.length ? available.reduce((sum, item) => sum + item.value, 0) : null, monthsWithEntries: available.length,
    coverage: 'unconfirmed', milestoneStatus: 'unavailable', accidentsAndInjuries: { value: null, reason: 'Counting basis and eligible incident categories require Safety approval.' } };
}
module.exports = { isDerivedSafetyMetric, mockDrillAnalysis };
