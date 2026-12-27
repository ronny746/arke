// A submitted attempt keeps what each answer was graded against (the
// submission's gradingSnapshot), so editing or re-uploading the questions
// later never changes a past result. Attempts from before the snapshot are
// re-graded against the current questions only where the ids still match;
// where they don't, the review is marked unavailable instead of "skipped".
const { gradeAnswer, stripHtml, answerHasValue } = require('./answer-grading');

const SUBMITTED = ['SUBMITTED', 'AUTO_SUBMITTED'];
const TEXT_LIMIT = 300;

const short = (v) => stripHtml(v).slice(0, TEXT_LIMIT);

// One compact snapshot row for a question graded at submit.
const snapshotEntry = (q, graded) => {
  const correct = (Array.isArray(q?.options) ? q.options : []).filter((o) => o?.isCorrect);
  return {
    questionId: q._id,
    type: q.type,
    correctOptionIds: correct.map((o) => o._id).filter(Boolean),
    correctOptionTexts: correct.map((o) => short(o.text)),
    correctAnswerText: short(q.correctAnswerText),
    marks: q.marks !== undefined && q.marks !== null ? Number(q.marks) : 4,
    negativeMarks: q.negativeMarks !== undefined && q.negativeMarks !== null ? Number(q.negativeMarks) : 1,
    attempted: Boolean(graded.attempted),
    isCorrect: Boolean(graded.isCorrect),
    marksObtained: Number(graded.marksObtained) || 0,
  };
};

const optionIdsOf = (q) => new Set((Array.isArray(q?.options) ? q.options : []).map((o) => String(o?._id)));

// Does a saved answer still point at this question's current options?
const answerMatchesQuestion = (q, ans) => {
  if (!ans) return false;
  const ids = optionIdsOf(q);
  const selected = [
    ...(ans.selectedOptionId ? [ans.selectedOptionId] : []),
    ...(Array.isArray(ans.selectedOptionIds) ? ans.selectedOptionIds : []),
  ].map(String);
  return selected.every((id) => ids.has(id));
};

// True when some answer of the attempt no longer matches the current paper
// (its question or option was replaced by a re-upload).
const isStaleAttempt = (submission, questions) => {
  const byId = new Map((questions || []).map((q) => [String(q._id), q]));
  return (submission?.answers || []).some((a) => {
    if (!a?.questionId || !answerHasValue(a)) return false;
    const q = byId.get(String(a.questionId));
    return !q || !answerMatchesQuestion(q, a);
  });
};

const snapshotMap = (submission) => {
  const rows = Array.isArray(submission?.gradingSnapshot) ? submission.gradingSnapshot : [];
  return rows.length ? new Map(rows.map((r) => [String(r.questionId), r])) : null;
};

const UNAVAILABLE = { attempted: false, isCorrect: false, marksObtained: 0, reviewUnavailable: true };

/**
 * How one current question shows in the review of an attempt.
 * ctx: { snapshotById: Map|null, stale: boolean, submitted?: boolean }
 */
const gradeForReview = (q, userAns, ctx = {}) => {
  if (ctx.snapshotById) {
    const snap = ctx.snapshotById.get(String(q._id));
    // Not in the snapshot: the question was added after this attempt.
    if (!snap) return { ...UNAVAILABLE };
    return {
      attempted: Boolean(snap.attempted),
      isCorrect: Boolean(snap.isCorrect),
      marksObtained: Number(snap.marksObtained) || 0,
      reviewUnavailable: false,
      snapshot: snap,
    };
  }
  if (ctx.stale && !(answerHasValue(userAns) && answerMatchesQuestion(q, userAns))) {
    return { ...UNAVAILABLE };
  }
  // Attempts from before the snapshot saved the result on each answer. It wins
  // over the current key, which may have been edited since.
  if (ctx.submitted && answerHasValue(userAns) && Number(userAns.marksObtained)) {
    return { attempted: true, isCorrect: Boolean(userAns.isCorrect), marksObtained: Number(userAns.marksObtained), reviewUnavailable: false, savedResult: true };
  }
  return { ...gradeAnswer(q, userAns), reviewUnavailable: false };
};

// The numbers saved at submit, for a submitted attempt; null otherwise.
const storedTotals = (submission) => {
  if (!submission || !SUBMITTED.includes(submission.status)) return null;
  return {
    score: Number(submission.score) || 0,
    totalCorrect: Number(submission.totalCorrect) || 0,
    totalWrong: Number(submission.totalWrong) || 0,
    totalUnattempted: Number(submission.totalUnattempted) || 0,
  };
};

module.exports = {
  snapshotEntry,
  answerMatchesQuestion,
  isStaleAttempt,
  snapshotMap,
  gradeForReview,
  storedTotals,
};
