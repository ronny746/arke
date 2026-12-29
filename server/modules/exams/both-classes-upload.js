// Word upload with "Class 11 + 12 (both)". There is no such class in the
// database, so every question is saved under Class 11 or Class 12:
//   1. the class written in the file ([CLASS: Class 12]),
//   2. else the class whose subject has the question's chapter; when both
//      have it, the one with more questions in that chapter,
//   3. else Class 11, and the chapter is reported so the admin can check it.

const norm = (v) => String(v || '').trim().toLowerCase().replace(/&/g, 'and').replace(/\s+/g, ' ');

// 11, 12 or null. "Class 11 + 12" names no single class.
const yearOf = (name) => {
  const text = String(name || '');
  const is11 = /\b(11|xi)\b/i.test(text);
  const is12 = /\b(12|xii)\b/i.test(text);
  return is11 === is12 ? null : is11 ? 11 : 12;
};

/**
 * @param {object} q        { className, chapterName }
 * @param {Array}  homes    [{ year, questionClass, subject, chapters: [{ _id, name, used }] }], Class 11 first
 * @returns {{ home, chapter, unsure }} chapter is null when it must be created
 */
const placeQuestion = (q, homes) => {
  const chapterIn = (home) => home.chapters.find((c) => norm(c.name) === norm(q.chapterName)) || null;
  const written = homes.find((h) => h.year === yearOf(q.className));
  if (written) return { home: written, chapter: chapterIn(written), unsure: false };

  const found = homes.map((home) => ({ home, chapter: chapterIn(home) })).filter((x) => x.chapter);
  if (found.length) {
    const best = found.reduce((a, b) => (b.chapter.used > a.chapter.used ? b : a));
    return { ...best, unsure: false };
  }
  return { home: homes[0], chapter: null, unsure: homes.length > 1 };
};

// Class 11 and 12 of this institute that have the subject, with its chapters.
const loadHomes = async ({ subjectName, instituteId }) => {
  const { QuestionClass, QuestionCategory, QuestionChapter } = require('./category.model');
  const ExamQuestion = require('./exam-question.model');
  const QuestionBank = require('./question-bank.model');

  const classes = (await QuestionClass.find({ institute: instituteId }).lean())
    .map((questionClass) => ({ year: yearOf(questionClass.name), questionClass }))
    .filter((c) => c.year)
    .sort((a, b) => a.year - b.year);
  const subjects = await QuestionCategory.find({ institute: instituteId, class: { $in: classes.map((c) => c.questionClass._id) } }).lean();
  const homes = classes
    .map((c) => ({ ...c, subject: subjects.find((s) => String(s.class) === String(c.questionClass._id) && norm(s.name) === norm(subjectName)) }))
    .filter((c) => c.subject);
  const chapters = await QuestionChapter.find({ subject: { $in: homes.map((h) => h.subject._id) } }).select('name subject').lean();

  const ids = chapters.map((c) => c._id);
  const [inExams, inBanks] = await Promise.all([
    ExamQuestion.aggregate([{ $match: { chapter: { $in: ids } } }, { $group: { _id: '$chapter', n: { $sum: 1 } } }]),
    QuestionBank.aggregate([
      { $match: { 'questions.chapter': { $in: ids } } },
      { $project: { 'questions.chapter': 1 } },
      { $unwind: '$questions' },
      { $match: { 'questions.chapter': { $in: ids } } },
      { $group: { _id: '$questions.chapter', n: { $sum: 1 } } },
    ]),
  ]);
  const used = new Map();
  [...inExams, ...inBanks].forEach((r) => used.set(String(r._id), (used.get(String(r._id)) || 0) + r.n));
  return homes.map((h) => ({
    ...h,
    chapters: chapters.filter((c) => String(c.subject) === String(h.subject._id)).map((c) => ({ ...c, used: used.get(String(c._id)) || 0 })),
  }));
};

module.exports = { yearOf, placeQuestion, loadHomes };
