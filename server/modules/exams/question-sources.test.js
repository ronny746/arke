const test = require('node:test');
const assert = require('node:assert/strict');
const QuestionBank = require('./question-bank.model');
const Exam = require('./exam.model');
const { getHierarchy, getQuestionsByHierarchy } = require('./question-bank.controller');

const ID = (n) => String(n).padStart(24, '0');
const res = () => ({ status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } });
const spy = (t) => {
  const seen = [];
  t.mock.method(QuestionBank, 'aggregate', (p) => { seen.push(JSON.stringify(p)); return Object.assign(Promise.resolve([]), { allowDiskUse: () => Promise.resolve([]) }); });
  require('mongoose').connection.db = { collection: () => ({ find: () => ({ toArray: async () => [] }) }) };
  t.after(() => { require('mongoose').connection.db = undefined; });
  t.mock.method(Exam, 'find', () => ({ distinct: async () => [] }));
  return seen;
};

test('an admin exam page also gets questions from earlier exams; others get banks only', async (t) => {
  const seen = spy(t);
  const ask = (role, query) => getHierarchy({ query, user: { role, instituteId: ID(1) } }, res());
  await ask('admin', { includeExams: '1' });
  await ask('admin', {});
  await ask('teacher', { includeExams: '1' });
  assert.deepEqual(seen.map((p) => p.includes('examquestions')), [true, false, false]);
});

test('loading a topic from exams needs all three ids', async (t) => {
  const seen = spy(t);
  const user = { role: 'admin', instituteId: ID(1) };
  const bad = res();
  await getQuestionsByHierarchy({ query: { includeExams: '1', subject: ID(2) }, user }, bad);
  assert.equal(bad.code, 400);
  const good = res();
  await getQuestionsByHierarchy({ query: { includeExams: '1', subject: ID(2), chapter: ID(3), topic: ID(4), examId: ID(5) }, user }, good);
  assert.equal(good.code, 200);
  assert.equal(seen.length, 1);
});
