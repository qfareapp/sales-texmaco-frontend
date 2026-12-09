const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  digest: { type: String, required: true },
  workbook: { type: String, required: true, enum: ['HSE', 'KPI'] },
  fileName: { type: String, required: true },
  sheet: { type: String, required: true },
  address: { type: String, required: true },
  headerAddress: { type: String, required: true },
  period: { type: String, required: true },
  label: { type: String, required: true },
  sourceKey: { type: String, required: true },
  unit: { type: String, default: '' },
  department: { type: String, default: '' },
  value: { type: Number, required: true },
  displayed: { type: String, default: '' },
  formula: { type: String, default: '' },
  percentFormat: { type: Boolean, default: false },
  targetValue: Number,
  targetAddress: String,
  targetDisplayed: String,
  targetValue: Number,
  targetAddress: String,
  targetDisplayed: String,
}, { timestamps: true });
schema.index({ digest: 1, sheet: 1, address: 1 }, { unique: true });
schema.index({ workbook: 1, digest: 1, period: 1, sourceKey: 1 });
module.exports = mongoose.model('HiTechWorkbookPoint', schema);
