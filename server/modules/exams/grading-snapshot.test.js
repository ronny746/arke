const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { gradeAnswer } = require('./answer-grading');
const { snapshotEntry, isStaleAttempt, gradeForReview, snapshotMap, storedTotals } = require('./grading-snapshot');

const oid = () => new mongoose.Types.ObjectId();
const mcq = () => {
  const options = [0, 1, 2, 3].map((i) => ({ _id: oid(), text: `<p>opt ${i}</p>`, isCorrect: i === 2 }));
  return { _id: oid(), type: 'MCQ', marks: 4, negativeMarks: 1, options };
};

test('snapshotEntry records the key, marks and the result, compactly', () => {
  const q = mcq();
  const ans = { questionId: q._id, selectedOptionId: q.options[2]._id };
  const row = snapshotEntry(q, gradeAnswer(q, ans));
  assert.equal(String(row.questionId), String(q._id));
  assert.deepEqual(row.correctOptionIds.map(String), [String(q.options[2]._id)]);
  assert.deepEqual(row.correctOptionTexts, ['opt 2']);
  assert.equal(row.marks, 4);
  assert.equal(row.negativeMarks, 1);
  assert.equal(row.attempted, true);
  assert.equal(row.isCorrect, true);
  assert.equal(row.marksObtained, 4);
});

test('a re-uploaded paper makes an old attempt stale; matching ids do not', () => {
  const q = mcq();
  const fresh = { answers: [{ questionId: q._id, selectedOptionId: q.options[0]._id }] };
  assert.equal(isStaleAttempt(fresh, [q]), false);
  const oldQ = { answers: [{ questionId: oid(), selectedOptionId: oid() }] };
  assert.equal(isStaleAttempt(oldQ, [q]), true);
  const oldOpt = { answers: [{ questionId: q._id, selectedOptionId: oid() }] };
  assert.equal(isStaleAttempt(oldOpt, [q]), true);
});

test('gradeForReview: snapshot wins; questions added later are unavailable', () => {
  const q = mcq();
  const sub = { gradingSnapshot: [{ questionId: q._id, attempted: true, isCorrect: false, marksObtained: -1 }] };
  const ctx = { snapshotById: snapshotMap(sub) };
  // Even if the current key now says the answer is right, the snapshot decides.
  const r = gradeForReview(q, { selectedOptionId: q.options[2]._id }, ctx);
  assert.equal(r.isCorrect, false);
  assert.equal(r.marksObtained, -1);
  assert.equal(gradeForReview(mcq(), undefined, ctx).reviewUnavailable, true);
});

test('gradeForReview: stale attempt without a snapshot never reads as "skipped"', () => {
  const q = mcq();
  const r = gradeForReview(q, undefined, { snapshotById: null, stale: true });
  assert.equal(r.reviewUnavailable, true);
  assert.equal(r.attempted, false);
});

test('storedTotals only for submitted attempts', () => {
  assert.equal(storedTotals({ status: 'IN_PROGRESS', score: 5 }), null);
  assert.deepEqual(storedTotals({ status: 'AUTO_SUBMITTED', score: -3, totalCorrect: 0, totalWrong: 3, totalUnattempted: 7 }),
    { score: -3, totalCorrect: 0, totalWrong: 3, totalUnattempted: 7 });
});
