const test = require('node:test');
const assert = require('node:assert/strict');

const Exam = require('./exam.model');
const ExamSubmission = require('./exam-submission.model');
const Batch = require('../batches/batches.model');
const ExamQuestion = require('./exam-question.model');
const { QuestionCategory } = require('./category.model');
const { getStudentExams } = require('./exam.controller');

const mockSubjects = (t, pairs = [], categories = []) => {
  t.mock.method(ExamQuestion, 'aggregate', async () => pairs);
  t.mock.method(QuestionCategory, 'find', () => ({ select: () => ({ lean: async () => categories }) }));
};

const chain = (result) => ({
  select() { return this; },
  sort() { return this; },
  populate() { return Promise.resolve(result); },
  then(resolve, reject) { return Promise.resolve(result).then(resolve, reject); },
});

const res = () => {
  const r = { statusCode: null, body: null };
  r.status = (c) => { r.statusCode = c; return r; };
  r.json = (b) => { r.body = b; return r; };
  return r;
};

const req = { user: { userId: 'stu1', instituteId: 'inst1', role: 'STUDENT' } };

test('my-exams: a new student without a plan gets the FREE tests (no 403)', async (t) => {
  let examQuery = null;
  mockSubjects(t);
  t.mock.method(Batch, 'find', () => chain([]));
  t.mock.method(Exam, 'find', (q) => {
    examQuery = q;
    return chain([{ _id: 'e1', toObject: () => ({ _id: 'e1', title: 'Free 1', accessMode: 'FREE' }) }]);
  });
  t.mock.method(ExamSubmission, 'find', () => Promise.resolve([]));

  const r = res();
  await getStudentExams(req, r);

  assert.equal(r.statusCode, 200);
  assert.deepEqual(examQuery.$or, [{ accessMode: 'FREE' }], 'only FREE tests without the test series');
  assert.equal(examQuery.institute, 'inst1');
  assert.equal(examQuery.status, 'PUBLISHED');
  assert.equal(r.body.data.length, 1);
  assert.equal(r.body.data[0].submissionStatus, 'NOT_STARTED');
});

test('my-exams: a student with the test series also gets their batch tests', async (t) => {
  let examQuery = null;
  mockSubjects(t);
  t.mock.method(Batch, 'find', () => chain([{ _id: 'b1', courseId: { access: { testSeries: true } } }]));
  t.mock.method(Exam, 'find', (q) => { examQuery = q; return chain([]); });
  t.mock.method(ExamSubmission, 'find', () => Promise.resolve([]));

  const r = res();
  await getStudentExams(req, r);

  assert.equal(r.statusCode, 200);
  assert.equal(examQuery.$or.length, 2);
  assert.deepEqual(examQuery.$or[0], { accessMode: 'FREE' });
  assert.deepEqual(examQuery.$or[1].assignedBatches.$in, ['b1']);
});

test('my-exams: each test carries its series, subjects and kind for the filters', async (t) => {
  mockSubjects(t, [{ _id: 'e1', subjects: ['s1', 's2'] }], [{ _id: 's1', name: 'PHYSICS' }, { _id: 's2', name: 'Physics' }]);
  t.mock.method(Batch, 'find', () => chain([{ _id: 'b1', name: 'Shakti', courseId: { access: { testSeries: true } } }]));
  t.mock.method(Exam, 'find', () => chain([{ _id: 'e1', toObject: () => ({ _id: 'e1', title: 'Chapter Test: Units', assignedBatches: ['b1', 'other-batch'] }) }]));
  t.mock.method(ExamSubmission, 'find', () => Promise.resolve([{ exam: 'e1', status: 'SUBMITTED', score: 4, endTime: 'then' }]));

  const r = res();
  await getStudentExams(req, r);

  const [exam] = r.body.data;
  assert.deepEqual([exam.series, exam.subjects, exam.kind, exam.submittedAt], [['Shakti'], ['Physics'], 'CHAPTER', 'then']);
});
