const test = require('node:test');
const assert = require('node:assert/strict');
const XLSX = require('xlsx');
const { extractWorkbook, parseMonth } = require('../services/hitechWorkbookImport');

test('reads monthly source cells with provenance and normalizes only formatted percentages', () => {
  const wb = XLSX.utils.book_new();
  const sheet = XLSX.utils.aoa_to_sheet([[], [], [], [], ['Parameters', 'Unit', 'Owner', 'Duration', ...['Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec','Jan','Feb','Mar'].map((m, i) => `${m}'${i < 9 ? '23' : '24'}`), 'YTD', 'Target'], ['Total Dispatch', '%', 'Production', 'Monthly', 0.8, 0.9]]);
  sheet.E6.z = '0%';
  sheet.F6.z = '0.00';
  sheet.R6 = { t: 'n', v: 1, z: '0%' };
  sheet['!ref'] = 'A1:R6';
  XLSX.utils.book_append_sheet(wb, sheet, '2023-24');
  const source = XLSX.write(wb, { type: 'buffer', bookType: 'xls' });
  const result = extractWorkbook(source, 'source.xls', 'KPI');
  assert.equal(result.points.length, 1);
  assert.equal(result.points[0].sourceKey, 'kpi.dispatch');
  assert.equal(result.points[0].period, '2023-04');
  assert.equal(result.points[0].value, 80);
  assert.equal(result.points[0].address, 'E6');
  assert.equal(result.points[0].headerAddress, 'E5');
  assert.equal(result.points[0].targetValue, 100);
  assert.equal(result.points[0].targetAddress, 'R6');
  assert.equal(result.issues.length, 1);
  assert.equal(result.issues[0].address, 'F6');
});

test('recognizes source month headings without inventing missing dates', () => {
  assert.equal(parseMonth("June'26"), '2026-06');
  assert.equal(parseMonth('Jan-27'), '2027-01');
  assert.equal(parseMonth('YTD'), null);
});
