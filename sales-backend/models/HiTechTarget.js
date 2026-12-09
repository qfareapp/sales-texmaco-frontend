const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  metric: { type: mongoose.Schema.Types.ObjectId, ref: 'HiTechMetric', required: true },
  effectiveFrom: { type: String, required: true, match: /^\d{4}-(0[1-9]|1[0-2])$/ },
  value: { type: Number, required: true },
  direction: { type: String, required: true, enum: ['higher', 'lower', 'exact'] },
  createdBy: { type: String, required: true },
}, { timestamps: true });
schema.index({ metric: 1, effectiveFrom: 1 }, { unique: true });
module.exports = mongoose.model('HiTechTarget', schema);
