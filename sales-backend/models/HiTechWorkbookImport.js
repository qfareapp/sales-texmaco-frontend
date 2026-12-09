const mongoose = require('mongoose');
const schema = new mongoose.Schema({
  digest: { type: String, required: true, unique: true },
  workbook: { type: String, required: true, enum: ['HSE', 'KPI'] },
  fileName: { type: String, required: true },
  pointCount: { type: Number, required: true },
  completedAt: { type: Date, required: true },
}, { timestamps: true });
module.exports = mongoose.model('HiTechWorkbookImport', schema);
