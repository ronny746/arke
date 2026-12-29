const mongoose = require('mongoose');

const examSubmissionSchema = new mongoose.Schema({
  exam: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'OnlineExam',
    required: true,
  },
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    // required: true, // Optional now for public users
  },
  publicUser: {
    name: String,
    email: String,
    phone: String,
  },
  status: {
    type: String,
    enum: ['IN_PROGRESS', 'SUBMITTED', 'AUTO_SUBMITTED', 'REJECTED'], // REJECTED for cheating
    default: 'IN_PROGRESS',
  },
  startTime: {
    type: Date,
    required: true,
  },
  endTime: {
    type: Date,
  },
  // Captures dwell time even for questions that were viewed but left unanswered.
  timeSpentPerQuestion: {
    type: Map,
    of: Number,
    default: {},
  },
  answers: [{
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExamQuestion',
    },
    selectedOptionId: {
      type: mongoose.Schema.Types.ObjectId, // For MCQs
    },
    selectedOptionIds: [{
      type: mongoose.Schema.Types.ObjectId, // For Multiple Correct
    }],
    subjectiveAnswerText: {
      type: String, // For Subjective / Text
    },
    numericAnswer: {
      type: String, // For Integer / Numerical
    },
    status: {
      type: String,
      enum: ['ANSWERED', 'NOT_ANSWERED', 'MARKED_FOR_REVIEW', 'ANSWERED_AND_MARKED_FOR_REVIEW'],
      default: 'NOT_ANSWERED'
    },
    isCorrect: {
      type: Boolean,
      default: false
    },
    marksObtained: {
      type: Number,
      default: 0
    },
    // Accumulated client-visible dwell time for this question. Older attempts
    // safely remain at zero and are excluded from cohort-average calculations.
    timeSpentSeconds: {
      type: Number,
      min: 0,
      default: 0
    }
  }],
  // What each question was graded against at submit (grading-snapshot.js),
  // so re-uploading or editing questions later never changes this result.
  gradingSnapshot: [{
    _id: false,
    questionId: { type: mongoose.Schema.Types.ObjectId },
    type: { type: String },
    correctOptionIds: [{ type: mongoose.Schema.Types.ObjectId }],
    correctOptionTexts: [{ type: String }],
    correctAnswerText: { type: String },
    marks: { type: Number },
    negativeMarks: { type: Number },
    attempted: { type: Boolean },
    isCorrect: { type: Boolean },
    marksObtained: { type: Number },
  }],
  score: {
    type: Number,
    default: 0,
  },
  totalCorrect: {
    type: Number,
    default: 0,
  },
  totalWrong: {
    type: Number,
    default: 0,
  },
  totalUnattempted: {
    type: Number,
    default: 0,
  },
  // Expected JEE Main percentile, worked out on submit (jee-percentile.js)
  // with the paper level used. Recalculated by the admin re-run button.
  expectedJeePercentile: {
    type: Number,
  },
  expectedJeeLevel: {
    type: Number,
  },
  // The same for NEET papers (neet-percentile.js), kept apart from JEE.
  expectedNeetPercentile: {
    type: Number,
  },
  expectedNeetRank: {
    type: Number,
  },
  expectedNeetLevel: {
    type: Number,
  },
  violations: {
    tabSwitches: {
      type: Number,
      default: 0,
    },
    fullScreenExits: {
      type: Number,
      default: 0,
    },
    otherWarnings: [{
      message: String,
      timestamp: Date
    }]
  }
}, { timestamps: true });

// Removed strict unique index to allow multiple public submissions (where student is null/undefined)
// We will handle duplicate checks logically or use a sparse index if needed.
// examSubmissionSchema.index({ exam: 1, student: 1 }, { unique: true });

module.exports = mongoose.models.ExamSubmission || mongoose.model('ExamSubmission', examSubmissionSchema);
