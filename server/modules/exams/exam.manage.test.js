// C8 (updateExam keeps access fields), C7 (archive / delete), C10 (edit one
// question), B2 (analysis shows the saved result; addQuestions keeps ids).
const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');

const Exam = require('./exam.model');
const ExamQuestion = require('./exam-question.model');
const ExamSubmission = require('./exam-submission.model');
const { QuestionCategory, QuestionChapter, QuestionTopic } = require('./category.model');
const ctrl = require('./exam.controller');

const oid = () => new mongoose.Types.ObjectId();

const res = () => {
  const r = { statusCode: null, body: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};

const chain = (result) => ({
  select() { return this; },
  sort() { return this; },
  populate() { return this; },
  lean() { return this; },
  then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
});

const user = { userId: 'u1', instituteId: 'inst1', role: 'super_admin' };

// --- C8 ---
test('updateExam: saving only dates leaves accessMode/accessPrice alone', async (t) => {
  let update = null;
  t.mock.method(Exam, 'findOneAndUpdate', (filter, u) => { update = u; return Promise.resolve({ _id: 'e1' }); });
  const r = res();
  await ctrl.updateExam({ params: { id: 'e1' }, user, body: { settings: { startTime: '2026-12-10', endTime: '2026-12-11', durationMinutes: 60 } } }, r);
  assert.equal(r.statusCode, 200);
  assert.ok(!('accessMode' in update), 'accessMode not touched');
  assert.ok(!('accessPrice' in update), 'accessPrice not touched');
});

test('updateExam: access fields are still saved when sent', async (t) => {
  let update = null;
  t.mock.method(Exam, 'findOneAndUpdate', (filter, u) => { update = u; return Promise.resolve({ _id: 'e1' }); });
  await ctrl.updateExam({ params: { id: 'e1' }, user, body: { accessMode: 'FREE', accessPrice: '0' } }, res());
  assert.equal(update.accessMode, 'FREE');
  assert.equal(update.accessPrice, 0);
  await ctrl.updateExam({ params: { id: 'e1' }, user, body: { accessMode: 'PAID', accessPrice: '499' } }, res());
  assert.equal(update.accessMode, 'PAID');
  assert.equal(update.accessPrice, 499);
});

// --- C7 ---
test('archiveExam sets ARCHIVED, and back to DRAFT on unarchive', async (t) => {
  const updates = [];
  t.mock.method(Exam, 'findOneAndUpdate', (filter, u) => { updates.push({ filter, u }); return Promise.resolve({ _id: 'e1', ...u }); });
  const r1 = res();
  await ctrl.archiveExam({ params: { id: 'e1' }, user, body: { archived: true } }, r1);
  const r2 = res();
  await ctrl.archiveExam({ params: { id: 'e1' }, user, body: { archived: false } }, r2);
  assert.equal(r1.statusCode, 200);
  assert.equal(updates[0].u.status, 'ARCHIVED');
  assert.equal(updates[1].u.status, 'DRAFT');
  assert.equal(updates[0].filter.institute, 'inst1');
});

test('deleteExam refuses (409) an exam with attempts', async (t) => {
  t.mock.method(Exam, 'findOne', () => chain({ _id: 'e1', title: 'T' }));
  t.mock.method(ExamSubmission, 'countDocuments', () => Promise.resolve(3));
  const del = t.mock.method(Exam, 'deleteOne', () => Promise.resolve());
  const r = res();
  await ctrl.deleteExam({ params: { id: 'e1' }, user }, r);
  assert.equal(r.statusCode, 409);
  assert.match(r.body.message, /archive/i);
  assert.equal(del.mock.callCount(), 0);
});

test('deleteExam deletes an exam with no attempts, with its questions', async (t) => {
  t.mock.method(Exam, 'findOne', () => chain({ _id: 'e1', title: 'T' }));
  t.mock.method(ExamSubmission, 'countDocuments', () => Promise.resolve(0));
  const delQ = t.mock.method(ExamQuestion, 'deleteMany', () => Promise.resolve());
  const del = t.mock.method(Exam, 'deleteOne', () => Promise.resolve());
  const r = res();
  await ctrl.deleteExam({ params: { id: 'e1' }, user }, r);
  assert.equal(r.statusCode, 200);
  assert.equal(delQ.mock.callCount(), 1);
  assert.equal(del.mock.callCount(), 1);
});

test('student lists only ever ask for PUBLISHED exams (archived never reach students)', async (t) => {
  const StudentTests = require('./student-tests.controller');
  const Batch = require('../batches/batches.model');
  const queries = [];
  t.mock.method(Batch, 'find', () => chain([]));
  t.mock.method(Exam, 'find', (q) => { queries.push(q); return chain([]); });
  t.mock.method(ExamSubmission, 'find', () => chain([]));
  const req = { user: { userId: 's1', instituteId: 'inst1', role: 'student' } };
  await StudentTests.getFreeTests(req, res());
  await StudentTests.getNextTest(req, res());
  assert.equal(queries.length, 2);
  queries.forEach((q) => assert.equal(q.status, 'PUBLISHED'));

  t.mock.method(Exam, 'findById', () => Promise.resolve({ _id: 'e1', status: 'ARCHIVED', settings: {} }));
  const r = res();
  await ctrl.startExam({ params: { id: 'e1' }, user: req.user, query: {} }, r);
  assert.equal(r.statusCode, 400);
});

// --- shared fixtures for question tests ---
const mockCategories = (t) => {
  const named = (name) => (id) => Promise.resolve({ _id: id, name });
  t.mock.method(QuestionCategory, 'findById', named('Physics'));
  t.mock.method(QuestionChapter, 'findById', named('Kinematics'));
  t.mock.method(QuestionTopic, 'findById', named('Motion'));
};

const incoming = (extra = {}) => ({
  type: 'MCQ',
  questionText: 'Q',
  subject: String(oid()),
  chapter: String(oid()),
  topic: String(oid()),
  marks: 4,
  negativeMarks: 1,
  options: [{ text: 'a', isCorrect: true }, { text: 'b' }, { text: 'c' }, { text: 'd' }],
  ...extra,
});

// --- B2 (c) ---
for (const attempted of [false, true]) test(`addQuestions keeps existing ids, inserts new ones and removes only the ones left out (${attempted ? 'attempted: kept as deleted' : 'no attempts: deleted'})`, async (t) => {
  mockCategories(t);
  t.mock.method(ExamSubmission, 'exists', () => Promise.resolve(attempted ? { _id: oid() } : null));
  const keepId = oid();
  const goneId = oid();
  const optId = oid();
  const exam = { _id: oid(), save: t.mock.fn(async () => {}) };
  t.mock.method(Exam, 'findById', () => Promise.resolve(exam));
  t.mock.method(ExamQuestion, 'find', () => chain([{ _id: keepId }, { _id: goneId }]));
  let writes = null;
  t.mock.method(ExamQuestion, 'bulkWrite', (w) => { writes = w; return Promise.resolve(); });
  const delAll = t.mock.method(ExamQuestion, 'deleteMany', () => Promise.resolve());

  const r = res();
  await ctrl.addQuestions({
    params: { id: String(exam._id) },
    user,
    body: {
      questions: [
        incoming({ _id: String(keepId), options: [{ _id: String(optId), text: 'a', isCorrect: true }, { text: 'b' }, { text: 'c' }, { text: 'd' }] }),
        incoming({ _id: String(oid()) }), // id from elsewhere: inserted as a new question
      ],
    },
  }, r);

  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  assert.equal(delAll.mock.callCount(), 0, 'no delete-all');
  const [upd, ins, del] = writes;
  assert.equal(String(upd.updateOne.filter._id), String(keepId));
  assert.equal(String(upd.updateOne.update.$set.options[0]._id), String(optId), 'option id kept');
  assert.ok(ins.insertOne.document._id, 'new question gets a fresh id');
  assert.deepEqual(Object.keys(del), [attempted ? 'updateMany' : 'deleteMany']);
  if (attempted) assert.equal(del.updateMany.update.$set.isDeleted, true);
  const kept = (del.updateMany || del.deleteMany).filter._id.$nin.map(String);
  assert.ok(kept.includes(String(keepId)));
  assert.ok(!kept.includes(String(goneId)), 'removed question is deleted');
  assert.equal(exam.totalQuestions, 2);
  assert.equal(exam.totalMarks, 8);
});

// --- C10 ---
test('updateQuestion edits one question in place and recounts totals when marks change', async (t) => {
  mockCategories(t);
  const qId = oid();
  const optIds = [oid(), oid(), oid(), oid()];
  const exam = { _id: oid(), save: t.mock.fn(async () => {}) };
  t.mock.method(Exam, 'findOne', () => Promise.resolve(exam));
  const question = new ExamQuestion({
    _id: qId, exam: exam._id, questionText: 'old', marks: 4, negativeMarks: 1,
    options: optIds.map((_id, i) => ({ _id, text: `o${i}`, isCorrect: i === 0 })),
  });
  const save = t.mock.method(question, 'save', async function () { return this; });
  t.mock.method(ExamQuestion, 'findOne', () => Promise.resolve(question));
  t.mock.method(ExamQuestion, 'find', () => chain([{ marks: 5 }, { marks: 4 }]));

  const r = res();
  await ctrl.updateQuestion({
    params: { id: String(exam._id), questionId: String(qId) },
    user,
    body: incoming({
      _id: String(qId),
      questionText: 'new text',
      marks: 5,
      options: optIds.map((_id, i) => ({ _id: String(_id), text: `n${i}`, isCorrect: i === 1 })),
    }),
  }, r);

  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  assert.equal(save.mock.callCount(), 1);
  assert.equal(String(question._id), String(qId));
  assert.equal(question.questionText, 'new text');
  assert.deepEqual(question.options.map((o) => String(o._id)), optIds.map(String), 'option ids kept');
  assert.equal(question.options[1].isCorrect, true);
  assert.equal(exam.totalMarks, 9);
  assert.equal(exam.totalQuestions, 2);
});

test('updateQuestion 404s for a question of another exam', async (t) => {
  t.mock.method(Exam, 'findOne', () => Promise.resolve({ _id: oid() }));
  t.mock.method(ExamQuestion, 'findOne', () => Promise.resolve(null));
  const r = res();
  await ctrl.updateQuestion({ params: { id: 'e1', questionId: String(oid()) }, user, body: {} }, r);
  assert.equal(r.statusCode, 404);
});

// --- B2 (a) ---
const analysisReq = { params: { id: String(oid()) }, user: { userId: 's1', instituteId: 'inst1', role: 'student' }, query: {} };

const mockAnalysis = (t, submission, questions) => {
  submission.exam = oid();
  questions.forEach((q) => { q.exam = submission.exam; });
  t.mock.method(ExamSubmission, 'findOne', () => Promise.resolve(submission));
  t.mock.method(ExamSubmission, 'aggregate', () => Promise.resolve([]));
  t.mock.method(Exam, 'findById', () => chain({ _id: 'e1', title: 'Test', settings: { durationMinutes: 60 } }));
  t.mock.method(ExamQuestion, 'find', () => chain(questions));
};

const questionDoc = (fields) => new ExamQuestion({ exam: oid(), chapterName: 'Ch', ...fields });

test('analysis of an old attempt whose questions were re-uploaded shows the stored score', async (t) => {
  // The attempt answered questions that no longer exist (new ids after a re-upload).
  const submission = {
    status: 'SUBMITTED', score: -3, totalCorrect: 0, totalWrong: 3, totalUnattempted: 22, expectedJeePercentile: 1,
    answers: [1, 2, 3].map(() => ({ questionId: oid(), selectedOptionId: oid(), status: 'ANSWERED' })),
  };
  const questions = Array.from({ length: 25 }, () => questionDoc({
    questionText: 'Q', options: [{ text: 'a', isCorrect: true }, { text: 'b' }, { text: 'c' }, { text: 'd' }],
  }));
  mockAnalysis(t, submission, questions);

  const r = res();
  await ctrl.getExamAnalysis(analysisReq, r);
  assert.equal(r.statusCode, 200, JSON.stringify(r.body));
  const d = r.body.data;
  assert.equal(d.score, -3);
  assert.equal(d.totalCorrect, 0);
  assert.equal(d.totalWrong, 3);
  assert.equal(d.summary.score, -3);
  assert.equal(d.summary.wrong, 3);
  assert.equal(d.reviewUnavailableCount, 25);
  assert.ok(d.detailedQuestions.every((q) => q.reviewUnavailable === true));
});

test('analysis keeps the per-question review when ids still match, with the stored totals', async (t) => {
  const q1 = questionDoc({ questionText: 'Q1', options: [{ text: 'a', isCorrect: true }, { text: 'b' }, { text: 'c' }, { text: 'd' }] });
  const q2 = questionDoc({ questionText: 'Q2', options: [{ text: 'a', isCorrect: true }, { text: 'b' }, { text: 'c' }, { text: 'd' }] });
  const submission = {
    status: 'SUBMITTED', score: 3, totalCorrect: 1, totalWrong: 1, totalUnattempted: 0, expectedJeePercentile: 1,
    answers: [
      { questionId: q1._id, selectedOptionId: q1.options[0]._id, status: 'ANSWERED' },
      { questionId: q2._id, selectedOptionId: q2.options[1]._id, status: 'ANSWERED' },
    ],
  };
  mockAnalysis(t, submission, [q1, q2]);
  const r = res();
  await ctrl.getExamAnalysis(analysisReq, r);
  const d = r.body.data;
  assert.equal(d.score, 3);
  assert.equal(d.reviewUnavailableCount, 0);
  assert.deepEqual(d.detailedQuestions.map((q) => q.isCorrect), [true, false]);
});

test('analysis prefers the grading snapshot over the current answer key', async (t) => {
  const q1 = questionDoc({ questionText: 'Q1', options: [{ text: 'a' }, { text: 'b', isCorrect: true }, { text: 'c' }, { text: 'd' }] });
  // At submit the key was option a, and the student chose a: correct (+4).
  const submission = {
    status: 'SUBMITTED', score: 4, totalCorrect: 1, totalWrong: 0, totalUnattempted: 0, expectedJeePercentile: 1,
    answers: [{ questionId: q1._id, selectedOptionId: q1.options[0]._id, status: 'ANSWERED' }],
    gradingSnapshot: [{
      questionId: q1._id, type: 'MCQ', correctOptionIds: [q1.options[0]._id], correctOptionTexts: ['a'],
      marks: 4, negativeMarks: 1, attempted: true, isCorrect: true, marksObtained: 4,
    }],
  };
  mockAnalysis(t, submission, [q1]);
  const r = res();
  await ctrl.getExamAnalysis(analysisReq, r);
  const d = r.body.data;
  assert.equal(d.score, 4);
  assert.equal(d.totalMarks, 4);
  assert.equal(d.detailedQuestions[0].isCorrect, true);
  assert.equal(d.detailedQuestions[0].marksObtained, 4);
  assert.equal(d.subjectStats.General.score, 4);
});
