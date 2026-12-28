const test = require('node:test');
const assert = require('node:assert/strict');
const Exam = require('./exam.model');
const ExamQuestion = require('./exam-question.model');
const User = require('../users/users.model');
const NotificationService = require('../notifications/notifications.service');
const { problemsOf, whenOf, findExamWarnings } = require('./exam-readiness');
const { warnAdmins, adminWarningText } = require('./exam-reminders');

const NOW = Date.parse('2026-12-28T06:00:00Z');
const inHours = (h) => new Date(NOW + h * 36e5);
const exam = (id, hours, extra = {}) => ({
  _id: id, title: `Exam ${id}`, institute: 'i1', accessMode: 'PAID', examType: 'INTERNAL', assignedBatches: ['b1'],
  settings: { startTime: inHours(hours), endTime: inHours(500) }, ...extra,
});
const chain = (value) => { const c = { select: () => c, sort: () => c, lean: async () => value }; return c; };
const good = { type: 'MCQ', questionText: 'Q', options: [1, 2, 3, 4].map((n) => ({ text: `o${n}`, isCorrect: n === 1 })) };

const mockDb = (t, { exams, counts = {}, questions = [good] }) => {
  t.mock.method(Exam, 'find', () => chain(exams));
  t.mock.method(ExamQuestion, 'aggregate', async () => Object.entries(counts).map(([_id, count]) => ({ _id, count })));
  return t.mock.method(ExamQuestion, 'find', () => chain(questions));
};

test('problems: no questions, no batch; free and public exams need no batch', () => {
  assert.deepEqual(problemsOf(exam('a', 1)), ['No questions']);
  assert.deepEqual(problemsOf(exam('a', 1, { assignedBatches: [] }), { questionCount: 5 }), ['No batch, so no student can see it']);
  assert.deepEqual(problemsOf(exam('a', 1, { assignedBatches: [], accessMode: 'FREE' }), { questionCount: 5 }), []);
  assert.deepEqual(problemsOf(exam('a', 1, { assignedBatches: [], examType: 'PUBLIC' }), { questionCount: 5 }), []);
  assert.deepEqual(problemsOf(exam('a', 1), { questionCount: 5, issueCount: 1 }), ['1 question needs fixing']);
});

test('48 hours is the line between soon and later', () => {
  assert.deepEqual([-1, 47, 48, 49].map((h) => whenOf(exam('a', h), NOW)), ['OPEN', 'SOON', 'SOON', 'LATER']);
});

test('ready exams are left out; questions are read only for exams opening soon', async (t) => {
  const read = mockDb(t, {
    exams: [exam('open', -5), exam('soon', 10), exam('later', 900), exam('empty', 901)],
    counts: { open: 3, soon: 1, later: 2 },
    questions: [{ ...good, options: good.options.slice(0, 3) }],
  });
  const found = await findExamWarnings({ now: NOW });
  assert.deepEqual(found.map((w) => [w.exam._id, w.when, w.problems]), [
    ['soon', 'SOON', ['1 question needs fixing']],
    ['empty', 'LATER', ['No questions']],
  ]);
  assert.equal(read.mock.callCount(), 1);
});

test('admins get one notice for all exams, and only once per exam', async (t) => {
  const warned = exam('old', 20, { reminders: { startTime: inHours(20), adminWarnedAt: inHours(-2) } });
  mockDb(t, { exams: [exam('a', 10), exam('b', 12), warned] });
  t.mock.method(Exam, 'updateOne', async () => ({ modifiedCount: 1 }));
  t.mock.method(User, 'find', (q) => { assert.equal(q.role, 'admin'); return chain([{ _id: 'u1' }, { _id: 'u2' }]); });
  const send = t.mock.method(NotificationService, 'createForUsers', async () => []);
  await warnAdmins({ now: NOW });
  assert.equal(send.mock.callCount(), 1);
  const [args] = send.mock.calls[0].arguments;
  assert.deepEqual(args.userIds, ['u1', 'u2']);
  assert.deepEqual(args.metadata.examIds, ['a', 'b']);
});

test('another server already sent it: nothing is sent', async (t) => {
  mockDb(t, { exams: [exam('a', 10)] });
  t.mock.method(Exam, 'updateOne', async () => ({ modifiedCount: 0 }));
  const send = t.mock.method(NotificationService, 'createForUsers', async () => []);
  await warnAdmins({ now: NOW });
  assert.equal(send.mock.callCount(), 0);
});

test('the notice names the exam, its IST time and the problem', () => {
  const text = adminWarningText([{ exam: exam('a', 0.5), problems: ['No questions'] }]);
  assert.equal(text.title, 'Exam not ready: Exam a');
  assert.match(text.message, /28 Dec, 12:00\spm\): No questions\./i);
});
