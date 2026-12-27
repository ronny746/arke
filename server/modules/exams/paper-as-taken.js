// The questions a student really had in an attempt. Uploading a paper again
// replaces its questions; the replaced ones stay in the database marked
// isDeleted, so a past result can still be shown with its own questions.
const { answerHasValue } = require('./answer-grading');

const SUBMITTED = ['SUBMITTED', 'AUTO_SUBMITTED'];
// Naming isDeleted in the filter makes softDeletePlugin include replaced rows.
const WITH_REPLACED = { isDeleted: { $in: [true, false, null] } };
const time = (v) => (v ? new Date(v).getTime() : NaN);

/**
 * Ids of the paper of one attempt, or null when today's paper is the right
 * one (or the old one cannot be told for certain).
 * rows: every question of the exam, replaced ones included
 * ({ _id, createdAt, isDeleted, deletedAt }).
 */
const pickPaperIds = (submission, rows) => {
  if (!SUBMITTED.includes(submission?.status)) return null;
  const known = new Set(rows.map((q) => String(q._id)));
  const current = new Set(rows.filter((q) => q.isDeleted !== true).map((q) => String(q._id)));
  const unlessCurrent = (ids) => (ids.length === current.size && ids.every((id) => current.has(id)) ? null : ids);

  // Attempts since the grading snapshot list their questions.
  const snapshot = (submission.gradingSnapshot || []).map((r) => String(r.questionId));
  if (snapshot.length) return snapshot.every((id) => known.has(id)) ? unlessCurrent(snapshot) : null;

  // Older ones: the questions in use when the attempt was submitted. Trusted
  // only if they hold every answer and match the number graded at submit.
  const at = time(submission.endTime);
  if (!Number.isFinite(at)) return null;
  const ids = rows
    .filter((q) => time(q.createdAt) <= at && (q.isDeleted !== true || time(q.deletedAt) > at))
    .map((q) => String(q._id));
  const paper = new Set(ids);
  const graded = (Number(submission.totalCorrect) || 0) + (Number(submission.totalWrong) || 0) + (Number(submission.totalUnattempted) || 0);
  const holdsAnswers = (submission.answers || [])
    .filter((a) => a?.questionId && answerHasValue(a))
    .every((a) => paper.has(String(a.questionId?._id || a.questionId)));
  return ids.length > 0 && ids.length === graded && holdsAnswers ? unlessCurrent(ids) : null;
};

// Some early uploads were saved under the subject "General". When today's paper
// has a single subject (a chapter test), the replaced questions had it too.
const nameSubject = (oldQuestions, currentQuestions) => {
  const isNamed = (q) => q.subject?.name && q.subject.name !== 'General';
  const subjects = new Map(currentQuestions.filter((q) => q.subject?.name).map((q) => [q.subject.name, q.subject]));
  if (subjects.size !== 1 || subjects.has('General')) return;
  const [subject] = subjects.values();
  oldQuestions.forEach((q) => { if (!isNamed(q)) q.subject = subject; });
};

const examIdOf = (submission) => String(submission?.exam?._id || submission?.exam || '');

/** Map of submission id -> its questions, in paper order. */
const loadPapers = async (submissions, { lean = false } = {}) => {
  const ExamQuestion = require('./exam-question.model');
  const examIds = [...new Set(submissions.map(examIdOf).filter(Boolean))];
  const fetch = (filter) => {
    const query = ExamQuestion.find(filter).populate('subject', 'name').populate('topic', 'name').sort('order');
    return lean ? query.lean() : query;
  };
  const [rows, currentQuestions] = await Promise.all([
    ExamQuestion.find({ exam: { $in: examIds }, ...WITH_REPLACED }).select('exam createdAt isDeleted deletedAt').lean(),
    fetch({ exam: { $in: examIds } }),
  ]);

  const group = (list) => list.reduce((map, q) => {
    const key = String(q.exam);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(q);
    return map;
  }, new Map());
  const rowsByExam = group(rows);
  const currentByExam = group(currentQuestions);

  const picked = new Map(submissions.map((s) => [String(s._id), pickPaperIds(s, rowsByExam.get(examIdOf(s)) || [])]));
  const byId = new Map(currentQuestions.map((q) => [String(q._id), q]));
  const missing = [...new Set([...picked.values()].flatMap((ids) => ids || []))].filter((id) => !byId.has(id));
  if (missing.length) {
    const replaced = await fetch({ _id: { $in: missing }, ...WITH_REPLACED });
    group(replaced).forEach((questions, examId) => nameSubject(questions, currentByExam.get(examId) || []));
    replaced.forEach((q) => byId.set(String(q._id), q));
  }

  return new Map(submissions.map((s) => {
    const ids = picked.get(String(s._id));
    const questions = ids
      ? ids.map((id) => byId.get(id)).filter(Boolean).sort((a, b) => (a.order || 0) - (b.order || 0))
      : currentByExam.get(examIdOf(s)) || [];
    return [String(s._id), questions];
  }));
};

const loadPaper = async (submission, options) => (await loadPapers([submission], options)).get(String(submission._id));

module.exports = { WITH_REPLACED, pickPaperIds, nameSubject, loadPapers, loadPaper };
