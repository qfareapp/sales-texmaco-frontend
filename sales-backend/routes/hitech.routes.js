const express = require('express');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const Metric = require('../models/HiTechMetric');
const Submission = require('../models/HiTechSubmission');
const DailyEntry = require('../models/HiTechDailyEntry');
const Target = require('../models/HiTechTarget');
const WorkbookPoint = require('../models/HiTechWorkbookPoint');
const WorkbookImport = require('../models/HiTechWorkbookImport');
const { calculate } = require('../services/hitechCalculations');
const workbookGroups = require('../services/hitechWorkbookFields');
const { definitions: hseDefinitions, summarizeMonthlyHse, validateDailyHse } = require('../services/hitechMonthlyHse');
const { isDerivedSafetyMetric, mockDrillAnalysis } = require('../services/hitechSafetyIntegration');

const router = express.Router();
router.use((req, res, next) => {
  const secret = process.env.HITECH_JWT_SECRET || '';
  const header = req.headers.authorization || '';
  if (secret.length < 32 || !header.startsWith('Bearer ')) return res.status(401).json({ message: 'Hi-Tech authentication required.' });
  try { req.user = jwt.verify(header.slice(7), secret, { algorithms: ['HS256'] }); }
  catch (_) { return res.status(401).json({ message: 'Invalid or expired Hi-Tech session.' }); }
  if (!['hitech-reviewer', 'hitech-employee'].includes(req.user.role)) return res.status(403).json({ message: 'Hi-Tech access denied.' });
  next();
});
const requireAdmin = (_req, _res, next) => next();
const requireEntry = (_req, _res, next) => next();
const validId = (id) => mongoose.isValidObjectId(id);
const handleError = (res, error) => {
  if (error.code === 11000) return res.status(409).json({ message: 'A record already exists for this metric and period.' });
  if (error.name === 'ValidationError' || error.name === 'CastError') return res.status(400).json({ message: error.message });
  if (error.status === 400) return res.status(400).json({ message: error.message });
  console.error('Hi-Tech request failed:', error.message);
  return res.status(500).json({ message: 'Unable to process the request.' });
};
router.get('/metrics', async (_req, res) => {
  try { res.json(await Metric.find().sort({ name: 1 }).lean()); } catch (e) { handleError(res, e); }
});
router.get('/workbook-fields', (_req, res) => res.json(workbookGroups));
router.get('/workbook-history', requireAdmin, async (_req, res) => {
  try {
    const batches = await Promise.all(['HSE', 'KPI'].map(workbook => WorkbookImport.findOne({ workbook }).sort({ completedAt: -1 }).lean()));
    const available = batches.filter(Boolean);
    const points = available.length ? await WorkbookPoint.find({ digest: { $in: available.map(batch => batch.digest) } }).sort({ period: 1, sourceKey: 1 }).lean() : [];
    res.json({ batches: available, points, note: 'Historical workbook values; not approved operational submissions.' });
  } catch (e) { handleError(res, e); }
});
router.post('/workbook-fields/setup', requireAdmin, async (_req, res) => {
  try {
    const fields = workbookGroups.flatMap(group => group.fields);
    let created = 0;
    for (const field of fields) {
      const result = await Metric.updateOne({ sourceKey: field.key }, { $setOnInsert: { sourceKey: field.key, name: field.name, unit: field.unit, department: field.department, frequency: field.frequency, source: field.source, calculationMethod: field.calculationMethod } }, { upsert: true, runValidators: true, setDefaultsOnInsert: true });
      created += result.upsertedCount || 0;
    }
    res.json({ created, total: fields.length });
  } catch (e) { handleError(res, e); }
});
router.post('/metrics', requireAdmin, async (req, res) => {
  try {
    const { name, unit, department, frequency, source, calculationMethod, numeratorLabel, denominatorLabel } = req.body;
    res.status(201).json(await Metric.create({ name, unit, department, frequency, source, calculationMethod, numeratorLabel, denominatorLabel }));
  } catch (e) { handleError(res, e); }
});
router.get('/targets', requireAdmin, async (_req, res) => {
  try { res.json(await Target.find().sort({ effectiveFrom: -1 }).lean()); } catch (e) { handleError(res, e); }
});
router.post('/targets', requireAdmin, async (req, res) => {
  try {
    const { metric, effectiveFrom, value, direction } = req.body;
    if (!validId(metric) || !(await Metric.exists({ _id: metric, active: true }))) return res.status(400).json({ message: 'Select an active metric.' });
    if (value === '' || value === null || value === undefined || !Number.isFinite(Number(value))) return res.status(400).json({ message: 'Enter a finite target.' });
    res.status(201).json(await Target.create({ metric, effectiveFrom, value: Number(value), direction, createdBy: req.user.username }));
  } catch (e) { handleError(res, e); }
});
router.get('/dashboard', requireAdmin, async (_req, res) => {
  try {
    const data = await Submission.find({ status: { $in: ['saved', 'approved'] } }).populate('metric', 'name unit department').sort({ period: -1 }).limit(500).lean();
    res.json(data);
  } catch (e) { handleError(res, e); }
});
router.get('/daily', async (req, res) => {
  try {
    const filter = req.user.role === 'hitech-employee' ? { createdBy: req.user.username } : {};
    const data = await DailyEntry.find(filter).populate('metric', 'name unit department frequency sourceKey').sort({ date: -1, updatedAt: -1 }).limit(500).lean();
    res.json(data);
  } catch (e) { handleError(res, e); }
});
router.get('/daily-dashboard', requireAdmin, async (req, res) => {
  try {
    const { date, month, year, metric } = req.query;
    if (date && !DailyEntry.isValidDate(date)) return res.status(400).json({ message: 'Invalid date.' });
    if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return res.status(400).json({ message: 'Invalid month.' });
    if (year && !/^\d{4}$/.test(year)) return res.status(400).json({ message: 'Invalid year.' });
    if (metric && !validId(metric)) return res.status(400).json({ message: 'Invalid parameter.' });
    const filter = { status: { $in: ['saved', 'approved'] } };
    if (date) filter.date = date;
    else if (month) filter.date = { $gte: `${month}-01`, $lte: `${month}-31` };
    else if (year) filter.date = { $gte: `${year}-01-01`, $lte: `${year}-12-31` };
    if (metric) filter.metric = metric;
    const data = await DailyEntry.find(filter).populate('metric', 'name unit department sourceKey').sort({ date: -1, _id: -1 }).limit(1001).lean();
    res.json({ records: data.slice(0, 1000), truncated: data.length > 1000 });
  } catch (e) { handleError(res, e); }
});
router.get('/hse-monthly-summary', requireAdmin, async (req, res) => {
  try {
    const { month } = req.query;
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month || '')) return res.status(400).json({ message: 'Select a valid month.' });
    const metrics = await Metric.find({ sourceKey: { $in: hseDefinitions.map(field => field.key) } }).select('_id sourceKey').lean();
    const entries = await DailyEntry.find({ status: { $in: ['saved', 'approved'] }, metric: { $in: metrics.map(metric => metric._id) }, date: { $gte: `${month}-01`, $lte: `${month}-31` } }).select('metric date value').lean();
    res.json({ month, fields: summarizeMonthlyHse(metrics, entries) });
  } catch (e) { handleError(res, e); }
});
router.get('/safety-kpis', requireAdmin, async (req, res) => {
  try {
    const fy = String(req.query.fy || '');
    if (!/^\d{4}$/.test(fy) || Number(fy) < 1900 || Number(fy) > 9998) return res.status(400).json({ message: 'Select a valid financial year.' });
    const drill = await Metric.findOne({ sourceKey: 'hse.drills' }).select('_id').lean();
    const entries = drill ? await DailyEntry.find({ metric: drill._id, status: { $in: ['saved', 'approved'] }, date: { $gte: `${fy}-04-01`, $lte: `${Number(fy) + 1}-03-31` } }).select('_id date value').sort({ date: 1 }).lean() : [];
    res.json(mockDrillAnalysis(Number(fy), entries));
  } catch (e) { handleError(res, e); }
});
router.post('/daily', requireEntry, async (req, res) => {
  try {
    const { metric, date } = req.body;
    if (!DailyEntry.isValidDate(date)) return res.status(400).json({ message: 'Select a valid reporting date.' });
    const definition = validId(metric) && await Metric.findOne({ _id: metric, active: true }).lean();
    if (!definition) return res.status(400).json({ message: 'Select an active metric.' });
    if (isDerivedSafetyMetric(definition.sourceKey)) return res.status(400).json({ message: 'Safety KPI values must be derived from HSE records.' });
    const result = calculate(definition, req.body);
    validateDailyHse(definition.sourceKey, result.value);
    res.status(201).json(await DailyEntry.create({ metric, date, ...result, status: 'saved', createdBy: req.user.username }));
  } catch (e) { handleError(res, e); }
});
router.patch('/daily/:id', requireEntry, async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'Invalid entry.' });
    const existing = await DailyEntry.findOne({ _id: req.params.id, createdBy: req.user.username, status: { $in: ['draft', 'pending', 'returned', 'approved', 'saved'] } }).lean();
    if (!existing) return res.status(404).json({ message: 'Editable entry not found.' });
    const definition = await Metric.findById(existing.metric).lean();
    if (!definition) return res.status(400).json({ message: 'Parameter not found.' });
    if (isDerivedSafetyMetric(definition.sourceKey)) return res.status(400).json({ message: 'Safety KPI values must be derived from HSE records.' });
    const result = calculate(definition, req.body);
    validateDailyHse(definition.sourceKey, result.value);
    const entry = await DailyEntry.findOneAndUpdate({ _id: req.params.id, createdBy: req.user.username, status: { $in: ['draft', 'pending', 'returned', 'approved', 'saved'] } }, { ...result, status: 'saved' }, { new: true, runValidators: true });
    if (!entry) return res.status(409).json({ message: 'Entry changed; refresh and try again.' });
    res.json(entry);
  } catch (e) { handleError(res, e); }
});
router.get('/submissions', async (req, res) => {
  try { const filter = req.user.role === 'hitech-employee' ? { createdBy: req.user.username } : {}; res.json(await Submission.find(filter).populate('metric', 'name unit department frequency calculationMethod numeratorLabel denominatorLabel').sort({ updatedAt: -1 }).limit(200).lean()); } catch (e) { handleError(res, e); }
});
router.post('/submissions', requireEntry, async (req, res) => {
  try {
    const { metric, period, remarks } = req.body;
    const definition = validId(metric) && await Metric.findOne({ _id: metric, active: true }).lean();
    if (!definition) return res.status(400).json({ message: 'Select an active metric.' });
    if (isDerivedSafetyMetric(definition.sourceKey)) return res.status(400).json({ message: 'Safety KPI values must be derived from HSE records.' });
    const result = calculate(definition, req.body);
    const target = await Target.findOne({ metric, effectiveFrom: { $lte: period } }).sort({ effectiveFrom: -1 }).lean();
    const targetSnapshot = target ? { value: target.value, direction: target.direction, effectiveFrom: target.effectiveFrom } : undefined;
    res.status(201).json(await Submission.create({ metric, period, ...result, remarks, targetSnapshot, status: 'saved', createdBy: req.user.username }));
  } catch (e) { handleError(res, e); }
});
router.patch('/submissions/:id', requireEntry, async (req, res) => {
  try {
    if (!validId(req.params.id)) return res.status(400).json({ message: 'Invalid submission.' });
    const existing = await Submission.findOne({ _id: req.params.id, createdBy: req.user.username, status: { $in: ['draft', 'pending', 'returned', 'approved', 'saved'] } }).lean();
    if (!existing) return res.status(404).json({ message: 'Editable submission not found.' });
    const definition = await Metric.findById(existing.metric).lean();
    if (!definition) return res.status(400).json({ message: 'Parameter not found.' });
    if (isDerivedSafetyMetric(definition.sourceKey)) return res.status(400).json({ message: 'Safety KPI values must be derived from HSE records.' });
    const result = calculate(definition, req.body);
    const record = await Submission.findOneAndUpdate({ _id: req.params.id, createdBy: req.user.username, status: { $in: ['draft', 'pending', 'returned', 'approved', 'saved'] } }, { ...result, remarks: req.body.remarks, status: 'saved' }, { new: true, runValidators: true });
    if (!record) return res.status(404).json({ message: 'Editable submission not found.' });
    res.json(record);
  } catch (e) { handleError(res, e); }
});
module.exports = router;
