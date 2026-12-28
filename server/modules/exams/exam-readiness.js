// Is a published exam ready for its students? Used by the warning box on the
// admin exams page and by the notice admins get 48 hours before an exam opens.
const { checkQuestions } = require('./question-check');
const { checkQuestionsWithImages } = require('./question-images');

const HOUR = 60 * 60 * 1000;
const WARN_BEFORE_MS = 48 * HOUR;

const needsBatch = (exam) => exam.accessMode !== 'FREE' && exam.examType !== 'PUBLIC';

const problemsOf = (exam, { questionCount = 0, issueCount = 0 } = {}) => {
  const problems = [];
  if (!questionCount) problems.push('No questions');
  if (issueCount) problems.push(`${issueCount} question${issueCount === 1 ? ' needs' : 's need'} fixing`);
  if (needsBatch(exam) && !(exam.assignedBatches || []).length) problems.push('No batch, so no student can see it');
  return problems;
};

// OPEN: students can start it now. SOON: opens within 48 hours. LATER: after that.
const whenOf = (exam, now = Date.now()) => {
  const start = new Date(exam.settings?.startTime || 0).getTime();
  if (start <= now) return 'OPEN';
  return start - now <= WARN_BEFORE_MS ? 'SOON' : 'LATER';
};

/**
 * Published, not yet closed exams that have a problem, the earliest first.
 * The questions themselves are read only for exams opening within 48 hours;
 * for the others it is enough to know whether there are any. `openPictures`
 * also downloads every picture, too slow for a page load.
 */
const findExamWarnings = async ({ filter = {}, now = Date.now(), openPictures = false } = {}) => {
  const Exam = require('./exam.model');
  const ExamQuestion = require('./exam-question.model');

  const exams = await Exam.find({ ...filter, status: 'PUBLISHED', 'settings.endTime': { $gt: new Date(now) } })
    .select('title institute assignedBatches accessMode examType createdAt settings.startTime settings.endTime reminders')
    .sort({ 'settings.startTime': 1 }).lean();
  const counts = new Map((await ExamQuestion.aggregate([
    { $match: { exam: { $in: exams.map((e) => e._id) } } },
    { $group: { _id: '$exam', count: { $sum: 1 } } },
  ])).map((c) => [String(c._id), c.count]));

  const warnings = [];
  for (const exam of exams) {
    const when = whenOf(exam, now);
    const questionCount = counts.get(String(exam._id)) || 0;
    let issueCount = 0;
    if (when === 'SOON' && questionCount) {
      const questions = await ExamQuestion.find({ exam: exam._id })
        .select('type questionText questionImageUrl options explanation correctAnswerText marks order')
        .sort({ order: 1 }).lean();
      issueCount = (await (openPictures ? checkQuestionsWithImages : checkQuestions)(questions)).issueCount;
    }
    const problems = problemsOf(exam, { questionCount, issueCount });
    if (problems.length) warnings.push({ exam, when, problems });
  }
  return warnings;
};

module.exports = { WARN_BEFORE_MS, problemsOf, whenOf, findExamWarnings };
