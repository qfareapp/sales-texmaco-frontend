const mongoose = require('mongoose');
const isValidDate = value => /^\d{4}-\d{2}-\d{2}$/.test(value || '') && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const schema = new mongoose.Schema({
  metric: { type: mongoose.Schema.Types.ObjectId, ref: 'HiTechMetric', required: true },
  date: { type: String, required: true, validate: { validator: isValidDate, message: 'Invalid reporting date.' } },
  value: { type: Number, required: true },
  rawInputs: { numerator: Number, denominator: Number },
  calculationSnapshot: { method: String, numeratorLabel: String, denominatorLabel: String },
  status: { type: String, enum: ['draft', 'pending', 'approved', 'returned', 'saved'], default: 'draft' },
  createdBy: { type: String, required: true },
  reviewedBy: { type: String, default: '' },
  reviewNote: { type: String, default: '', maxlength: 2000 },
}, { timestamps: true });
schema.index({ metric: 1, date: 1 }, { unique: true });
schema.index({ status: 1, date: -1 });
module.exports = mongoose.model('HiTechDailyEntry', schema);
module.exports.isValidDate = isValidDate;
