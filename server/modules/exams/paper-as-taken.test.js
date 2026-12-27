const test = require('node:test');
const assert = require('node:assert/strict');
const { pickPaperIds, nameSubject } = require('./paper-as-taken');
const { gradeForReview } = require('./grading-snapshot');

// Paper uploaded on day 1 (a, b), uploaded again on day 5 (c, d).
const day = (n) => new Date(Date.UTC(2026, 10, n));
const rows = [
  { _id: 'a', createdAt: day(1), isDeleted: true, deletedAt: day(5) },
  { _id: 'b', createdAt: day(1), isDeleted: true, deletedAt: day(5) },
  { _id: 'c', createdAt: day(5) },
  { _id: 'd', createdAt: day(5), isDeleted: false },
];
const attempt = (extra) => ({
  status: 'SUBMITTED', endTime: day(3), totalCorrect: 1, totalWrong: 0, totalUnattempted: 1,
  answers: [{ questionId: 'a', selectedOptionId: 'x' }], ...extra,
});

test('an attempt from before the second upload gets the first paper', () => {
  assert.deepEqual(pickPaperIds(attempt(), rows), ['a', 'b']);
});

test('an attempt on the current paper needs nothing special', () => {
  assert.equal(pickPaperIds(attempt({ endTime: day(6), answers: [{ questionId: 'c', selectedOptionId: 'x' }] }), rows), null);
  assert.equal(pickPaperIds(attempt({ status: 'IN_PROGRESS' }), rows), null);
});

test('a paper that does not fit the attempt is not guessed', () => {
  assert.equal(pickPaperIds(attempt({ totalUnattempted: 5 }), rows), null, 'other number of questions');
  assert.equal(pickPaperIds(attempt({ answers: [{ questionId: 'gone', selectedOptionId: 'x' }] }), rows), null, 'answer outside the paper');
  assert.equal(pickPaperIds(attempt({ endTime: undefined }), rows), null);
});

test('the grading snapshot names the paper, unless a question is really gone', () => {
  const snap = (...ids) => attempt({ endTime: day(9), gradingSnapshot: ids.map((questionId) => ({ questionId })) });
  assert.deepEqual(pickPaperIds(snap('a', 'b'), rows), ['a', 'b']);
  assert.equal(pickPaperIds(snap('c', 'd'), rows), null);
  assert.equal(pickPaperIds(snap('a', 'gone'), rows), null);
});

test('the result saved on an old answer wins over a key edited later', () => {
  const q = { _id: 'a', type: 'MCQ', marks: 4, negativeMarks: 1, options: [{ _id: 'x', text: 'one', isCorrect: false }, { _id: 'y', text: 'two', isCorrect: true }] };
  const answer = { questionId: 'a', selectedOptionId: 'x', isCorrect: true, marksObtained: 4 };
  assert.equal(gradeForReview(q, answer, { submitted: true }).isCorrect, true);
  assert.equal(gradeForReview(q, answer, { submitted: true }).marksObtained, 4);
  assert.equal(gradeForReview(q, answer, {}).isCorrect, false, 'not submitted: graded now');
});

test('a "General" subject of an old upload takes the only subject of the current paper', () => {
  const maths = { _id: 'm', name: 'Mathematics' };
  const old = () => [{ subject: { name: 'General' } }, { subject: null }, { subject: { name: 'Physics' } }];
  const one = old();
  nameSubject(one, [{ subject: maths }, { subject: maths }]);
  assert.deepEqual(one.map((q) => q.subject.name), ['Mathematics', 'Mathematics', 'Physics']);
  const many = old();
  nameSubject(many, [{ subject: maths }, { subject: { name: 'Physics' } }]);
  assert.equal(many[0].subject.name, 'General');
});
