const mongoose = require('mongoose');

// "Report this question": a student says a question is wrong or unclear.
// One report per student and question; reporting again replaces it.
const REASONS = ['WRONG_ANSWER', 'PICTURE', 'QUESTION_TEXT', 'SOLUTION', 'OTHER'];

const questionReportSchema = new mongoose.Schema({
  institute: { type: mongoose.Schema.Types.ObjectId, ref: 'Institute', required: true },
  exam: { type: mongoose.Schema.Types.ObjectId, ref: 'OnlineExam', required: true },
  question: { type: mongoose.Schema.Types.ObjectId, ref: 'ExamQuestion', required: true },
  student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, enum: REASONS, required: true },
  note: { type: String, default: '', maxlength: 500 },
  status: { type: String, enum: ['OPEN', 'CLOSED'], default: 'OPEN' },
  closedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  closedAt: Date,
}, { timestamps: true });

questionReportSchema.index({ question: 1, student: 1 }, { unique: true });
questionReportSchema.index({ institute: 1, status: 1, createdAt: -1 });

module.exports = mongoose.models.QuestionReport || mongoose.model('QuestionReport', questionReportSchema);
module.exports.REASONS = REASONS;
