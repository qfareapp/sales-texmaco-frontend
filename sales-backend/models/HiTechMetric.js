const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 200 },
  unit: { type: String, required: true, trim: true, maxlength: 50 },
  department: { type: String, required: true, trim: true, maxlength: 100 },
  frequency: { type: String, required: true, enum: ['monthly', 'quarterly', 'half-yearly', 'annual'] },
  source: { type: String, default: '', trim: true, maxlength: 300 },
  sourceKey: { type: String, trim: true },
  calculationMethod: { type: String, enum: ['direct', 'percentage'], default: 'direct' },
  numeratorLabel: { type: String, trim: true, maxlength: 100, required() { return this.calculationMethod === 'percentage'; } },
  denominatorLabel: { type: String, trim: true, maxlength: 100, required() { return this.calculationMethod === 'percentage'; } },
  active: { type: Boolean, default: true },
}, { timestamps: true });
schema.index({ sourceKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('HiTechMetric', schema);
