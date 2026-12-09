const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  metric: { type: mongoose.Schema.Types.ObjectId, ref: 'HiTechMetric', required: true },
  period: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
  value: { type: Number, required: true },
  rawInputs: { numerator: Number, denominator: Number },
  calculationSnapshot: { method: String, numeratorLabel: String, denominatorLabel: String },
  remarks: { type: String, default: '', maxlength: 2000 },
  status: { type: String, enum: ['draft', 'pending', 'approved', 'returned', 'saved'], default: 'draft' },
  createdBy: { type: String, required: true },
  reviewedBy: { type: String, default: '' },
  reviewNote: { type: String, default: '', maxlength: 2000 },
  targetSnapshot: { value: Number, direction: { type: String, enum: ['higher', 'lower', 'exact'] }, effectiveFrom: String },
}, { timestamps: true });
schema.index({ metric: 1, period: 1 }, { unique: true });
module.exports = mongoose.model('HiTechSubmission', schema);
