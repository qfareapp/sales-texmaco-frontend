const XLSX = require('xlsx');
const crypto = require('crypto');
const path = require('path');
const groups = require('./hitechWorkbookFields');
const normalize = value => String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
const fieldKeys = new Map(groups.flatMap(g => g.fields).map(f => [`${f.key.split('.')[0]}:${normalize(f.name)}`, f.key]));
const months = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };

function parseMonth(text) {
  const match = String(text || '').trim().match(/^([a-z]+)\s*[-'’]\s*(\d{2}|\d{4})$/i);
  if (!match || !months[match[1].slice(0, 3).toLowerCase()]) return null;
  const year = Number(match[2]) + (match[2].length === 2 ? 2000 : 0);
  return `${year}-${String(months[match[1].slice(0, 3).toLowerCase()]).padStart(2, '0')}`;
}
function extractWorkbook(buffer, fileName, type) {
  if (!['HSE', 'KPI'].includes(type)) throw new Error('Invalid workbook type.');
  const digest = crypto.createHash('sha256').update(buffer).digest('hex');
  const workbook = XLSX.read(buffer, { type: 'buffer', cellFormula: true, cellStyles: true, cellDates: true });
  const points = []; const issues = [];
  for (const sheet of workbook.SheetNames) {
    const ws = workbook.Sheets[sheet];
    const headerRow = type === 'HSE' ? 8 : 5;
    const columns = [];
    let targetCol = null;
    for (let col = 0; col < 40; col++) {
      const address = XLSX.utils.encode_cell({ r: headerRow - 1, c: col });
      const period = parseMonth(ws[address]?.w || ws[address]?.v);
      if (period) columns.push({ col, period, address });
      if (type === 'KPI' && normalize(ws[address]?.v) === 'target') targetCol = col;
    }
    if (columns.length !== 12) { issues.push({ sheet, issue: `Expected 12 month headers, found ${columns.length}; skipped sheet.` }); continue; }
    const lastRow = type === 'HSE' ? 24 : 19;
    for (let row = type === 'HSE' ? 9 : 6; row <= lastRow; row++) {
      const label = String(ws[`${type === 'HSE' ? 'B' : 'A'}${row}`]?.v || '').trim();
      if (!label) continue;
      let sourceKey = fieldKeys.get(`${type.toLowerCase()}:${normalize(label)}`);
      if (type === 'HSE' && sourceKey === 'hse.first_aid') sourceKey = 'hse.first_aid_cases';
      if (!sourceKey) { issues.push({ sheet, row, issue: `Unmapped label: ${label}` }); continue; }
      const unit = type === 'KPI' ? String(ws[`B${row}`]?.v || '').trim() : '';
      const department = type === 'KPI' ? String(ws[`C${row}`]?.v || '').trim() : '';
      const targetAddress = targetCol === null ? '' : XLSX.utils.encode_cell({ r: row - 1, c: targetCol });
      const targetCell = targetAddress ? ws[targetAddress] : null;
      const targetPercent = unit === '%' && String(targetCell?.w || '').includes('%');
      const targetValue = targetCell && typeof targetCell.v === 'number' && Number.isFinite(targetCell.v) && (unit !== '%' || targetPercent) ? (targetPercent ? targetCell.v * 100 : targetCell.v) : undefined;
      for (const column of columns) {
        const address = XLSX.utils.encode_cell({ r: row - 1, c: column.col });
        const cell = ws[address];
        if (!cell || cell.v === '' || cell.v == null) continue;
        if (typeof cell.v !== 'number' || !Number.isFinite(cell.v)) { issues.push({ sheet, address, issue: 'Non-numeric value skipped.' }); continue; }
        const percentFormat = unit === '%' && String(cell.w || '').includes('%');
        if (unit === '%' && !percentFormat) { issues.push({ sheet, address, issue: 'Percentage format ambiguous; skipped.' }); continue; }
        points.push({ digest, workbook: type, fileName: path.basename(fileName), sheet, address, headerAddress: column.address, period: column.period,
          label, sourceKey, unit, department, value: percentFormat ? cell.v * 100 : cell.v, displayed: String(cell.w || cell.v), formula: cell.f || '', percentFormat,
          targetValue, targetAddress: targetValue === undefined ? '' : targetAddress, targetDisplayed: targetValue === undefined ? '' : String(targetCell.w || targetCell.v) });
      }
    }
  }
  return { digest, workbook: type, fileName: path.basename(fileName), points, issues };
}
module.exports = { extractWorkbook, parseMonth };
