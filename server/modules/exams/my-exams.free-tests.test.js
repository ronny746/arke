const test = require('node:test');
const assert = require('node:assert/strict');

const Exam = require('./exam.model');
const ExamSubmission = require('./exam-submission.model');
const Batch = require('../batches/batches.model');
const { getStudentExams } = require('./exam.controller');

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
