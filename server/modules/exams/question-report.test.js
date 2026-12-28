const test = require('node:test');
const assert = require('node:assert/strict');
const Exam = require('./exam.model');
const ExamQuestion = require('./exam-question.model');
const ExamSubmission = require('./exam-submission.model');
const QuestionReport = require('./question-report.model');
const C = require('./question-report.controller');

const ID = (n) => String(n).padStart(24, '0');
const chain = (value) => { const c = { select: () => c, sort: () => c, limit: () => c, populate: () => c, lean: async () => value }; return c; };
const call = async (fn, req) => {
  const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await fn({ user: { userId: ID(9), instituteId: ID(8) }, params: {}, query: {}, body: {}, ...req }, res);
  return res;
};
const mocks = (t, { submission = { _id: ID(5) }, question = { _id: ID(2) } } = {}) => {
  t.mock.method(ExamSubmission, 'findOne', () => chain(submission));
  t.mock.method(ExamQuestion, 'findOne', () => chain(question));
  t.mock.method(Exam, 'findById', () => chain({ _id: ID(1), institute: ID(8) }));
  return t.mock.method(QuestionReport, 'updateOne', async () => ({}));
};
const params = { id: ID(1), questionId: ID(2) };

test('a student who submitted the test can report; reporting again opens it again', async (t) => {
  const save = mocks(t);
  const r = await call(C.reportQuestion, { params, body: { reason: 'WRONG_ANSWER', note: ` ${'x'.repeat(600)} ` } });
  assert.equal(r.code, 200);
  const [filter, change, options] = save.mock.calls[0].arguments;
  assert.deepEqual(filter, { question: ID(2), student: ID(9) });
  assert.equal(change.$set.status, 'OPEN');
  assert.equal(change.$set.note.length, 500);
  assert.equal(options.upsert, true);
});

test('refused: not submitted, unknown question, bad reason, OTHER without a note', async (t) => {
  const save = mocks(t, { submission: null });
  assert.equal((await call(C.reportQuestion, { params, body: { reason: 'PICTURE' } })).code, 403);
  t.mock.restoreAll();
  const save2 = mocks(t, { question: null });
  assert.equal((await call(C.reportQuestion, { params, body: { reason: 'PICTURE' } })).code, 404);
  assert.equal((await call(C.reportQuestion, { params, body: { reason: { $ne: 1 } } })).code, 400);
  assert.equal((await call(C.reportQuestion, { params, body: { reason: 'OTHER', note: '  ' } })).code, 400);
  assert.equal((await call(C.reportQuestion, { params: { id: 'x', questionId: ID(2) }, body: { reason: 'PICTURE' } })).code, 400);
  assert.equal(save.mock.callCount() + save2.mock.callCount(), 0);
});

test('admin list: one entry per question, most reported first, with its number', async (t) => {
  const rep = (q, name) => ({ question: ID(q), exam: ID(1), reason: 'PICTURE', note: '', student: { firstName: name }, updatedAt: new Date() });
  const find = t.mock.method(QuestionReport, 'find', () => chain([rep(3, 'A'), rep(2, 'A'), rep(2, 'B'), rep(4, 'C')]));
  t.mock.method(Exam, 'find', () => chain([{ _id: ID(1), title: 'Mock' }]));
  t.mock.method(ExamQuestion, 'find', (f) => chain(f.exam
    ? [{ _id: ID(3), exam: ID(1) }, { _id: ID(2), exam: ID(1) }]
    : [2, 3, 4].map((n) => ({ _id: ID(n), questionText: `T${n}`, options: [{ text: 'a', isCorrect: true }] }))));
  const r = await call(C.listReports, { query: { status: { $ne: 'x' } } });
  assert.equal(find.mock.calls[0].arguments[0].status, 'OPEN');
  assert.equal(find.mock.calls[0].arguments[0].institute, ID(8));
  assert.deepEqual(r.body.data.map((q) => [q.questionText, q.number, q.reports.length, q.examTitle]).sort(), [
    ['T2', 2, 2, 'Mock'], ['T3', 1, 1, 'Mock'], ['T4', null, 1, 'Mock'],
  ]);
  assert.equal(r.body.data[0].questionText, 'T2');
});

test('closing touches only this institute', async (t) => {
  const up = t.mock.method(QuestionReport, 'updateMany', async () => ({ matchedCount: 1 }));
  assert.equal((await call(C.setReportStatus, { params, body: { status: 'CLOSED' } })).code, 200);
  assert.deepEqual(up.mock.calls[0].arguments[0], { question: ID(2), institute: ID(8) });
  assert.equal((await call(C.setReportStatus, { params, body: { status: 'GONE' } })).code, 400);
});
