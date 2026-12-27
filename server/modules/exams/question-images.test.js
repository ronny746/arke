const test = require('node:test');
const assert = require('node:assert/strict');
const { checkQuestionsWithImages } = require('./question-images');
const { _examTimesError } = require('./exam.controller');

const S3 = 'https://lms-media-storage-2026.s3.ap-south-1.amazonaws.com/';
const opts = Array.from({ length: 4 }, (_, i) => ({ text: `opt ${i}`, isCorrect: i === 0 }));

test('broken pictures are reported against their question', async () => {
  const asked = [];
  const fakeFetch = async (url) => { asked.push(url); return { ok: !url.includes('bad') }; };
  const r = await checkQuestionsWithImages([
    { type: 'MCQ', questionText: `ok <img src="${S3}good.png">`, options: opts },
    { type: 'MCQ', questionText: 'Q2', questionImageUrl: `${S3}bad.png`, options: opts },
    { type: 'MCQ', questionText: 'Q3', options: [{ text: '', imageUrl: `${S3}bad.png` }, ...opts.slice(1)] },
    { type: 'MCQ', questionText: 'other site <img src="https://169.254.169.254/x.png">', options: opts },
  ], fakeFetch);
  assert.equal(r.ok, false);
  assert.deepEqual(r.issues.map((i) => i.number), [2, 3]);
  assert.deepEqual(r.issues[0].problems, ['1 picture(s) do not open']);
  assert.equal(r.issues[1].problems.length, 2); // also has no correct answer
  assert.equal(asked.length, 2); // each picture once, never another host
});

test('all pictures open: no problems', async () => {
  const r = await checkQuestionsWithImages([{ type: 'MCQ', questionText: 'Q', questionImageUrl: `${S3}a.png`, options: opts }], async () => ({ ok: true }));
  assert.equal(r.ok, true);
});

test('exam must end after it starts', () => {
  const t = (startTime, endTime) => _examTimesError({ startTime, endTime });
  assert.equal(t('2026-12-01T10:00Z', '2026-12-01T12:00Z'), null);
  assert.match(t('2026-12-01T10:00Z', '2026-12-01T09:00Z'), /after the start/);
  assert.match(t('2026-12-01T10:00Z', '2026-12-01T10:00Z'), /after the start/);
  assert.equal(_examTimesError(undefined), null);
});
