const mongoose = require('mongoose');

const LLMReportSchema = new mongoose.Schema({
  ticker: { type: String, required: true, uppercase: true },
  region: String,
  summary: String,
  riskLevel: { type: String, enum: ['Low', 'Medium', 'High'] },
  recommendation: String,
  score: Number,
  keyFactors: [String],
  catalysts: [String],
  risks: [String],
  rawResponse: String,
  generatedAt: { type: Date, default: Date.now },
});

// Keep reports for 1 hour
LLMReportSchema.index({ generatedAt: 1 }, { expireAfterSeconds: 3600 });

module.exports = mongoose.model('LLMReport', LLMReportSchema);
