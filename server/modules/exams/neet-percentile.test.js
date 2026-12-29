const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const {
  DEFAULT_TABLE, DEFAULT_G_VALUES, DEFAULT_CANDIDATES,
  tableProblem, resolveNeetConfig, resolveNeetLevel, expectedNeet,
} = require('./neet-percentile');
const Exam = require('./exam.model');
const ExamQuestion = require('./exam-question.model');
const ExamSubmission = require('./exam-submission.model');
const SystemConfig = require('../system-config/system-config.model');
const FlagService = require('../performance-flags/performance-flags.service');
const { updateConfigSchema } = require('../system-config/system-config.validation');
const ctrl = require('./exam.controller');

const at = (score, totalMarks, level, config) => expectedNeet({ score, totalMarks, level, config });

// "tests" of neet_percentile_config.json: marks, full marks, level, percentile, rank.
const EXAMPLES = [
  [720, 720, 3, 100, 1],
  [650, 720, 3, 99.93, 1500],
  [600, 720, 3, 99.49, 10159],
  [600, 720, 4, 99.7, 6061],
  [500, 720, 3, 95.46, 90795],
  [360, 720, 3, 80.8, 383980],
  [360, 720, 4, 85.93, 281428],
  [213, 720, 3, 50.0, 999948],
  [177, 720, 3, 40.0, 1199937],
  [0, 720, 3, 1.2, 1975896],
  [-10, 720, 3, 0.8, 1983896],
  [-180, 720, 3, 0.0, 1999895],
  [180, 180, 2, 100, 1],
  [144, 180, 2, 97.95, 41041],
  [120, 180, 2, 89.51, 209833],
  [90, 180, 2, 71.46, 570713],
  [45, 180, 2, 24.72, 1505516],
  [6, 180, 2, 1.86, 1962771],
  [200, 360, 3, 86.0, 279985],
  [90, 180, 1, 61.0, 779902],
  [90, 180, 5, 90.49, 190109],
  [715, 720, 3, 99.99, 2],
];
for (const [marks, full, level, percentile, rank] of EXAMPLES) {
  test(`example: ${marks}/${full} at level ${level}`, () => {
    assert.deepEqual(at(marks, full, level), { percentile, rank });
  });
}

test('level 4 of the examples: 600/720 = 99.7, rank 6061', () => {
  assert.deepEqual(at(600, 720, 4), { percentile: 99.7, rank: 6061 });
});

test('negative marks: no power, so the level makes no difference', () => {
  for (const level of [1, 2, 3, 4, 5]) assert.deepEqual(at(-10, 720, level), { percentile: 0.8, rank: 1983896 });
  assert.deepEqual(at(-45, 180, 5), { percentile: 0, rank: 1999895 }); // J = -180
  assert.deepEqual(at(-300, 720, 3), { percentile: 0, rank: 1999895 }); // below the table
});

test('100 and rank 1 only for full marks', () => {
  assert.deepEqual(at(720, 720, 1), { percentile: 100, rank: 1 });
  assert.deepEqual(at(180, 180, 5), { percentile: 100, rank: 1 });
  assert.deepEqual(at(184, 180, 3), { percentile: 100, rank: 1 }); // bonus marks
  for (const level of [1, 2, 3, 4, 5]) {
    for (const marks of [715, 716, 719, 719.9]) {
      const r = at(marks, 720, level);
      assert.equal(r.percentile, 99.99 >= r.percentile ? r.percentile : 'above 99.99');
      assert.ok(r.rank >= 2, `${marks} at level ${level}: rank ${r.rank}`);
    }
  }
});

test('other full marks are scaled to 720', () => {
  for (const level of [1, 2, 3, 4, 5]) assert.deepEqual(at(90, 180, level), at(360, 720, level));
});

test('marks that cannot be used give null', () => {
  for (const [s, f] of [[10, 0], [NaN, 720], [undefined, 720], [null, 720], [10, undefined], [10, -5]]) assert.equal(at(s, f, 3), null);
});

test('level: saved level wins, chapter test 2, part and full tests 3', () => {
  assert.equal(resolveNeetLevel({ jeeLevel: 5, title: 'NEET Chapter Test P-01' }), 5);
  assert.equal(resolveNeetLevel({ title: 'NEET Chapter Test P-01: Vectors' }), 2);
  assert.equal(resolveNeetLevel({ title: 'NEET Part Test 1 (Builder)' }), 3);
  assert.equal(resolveNeetLevel({ title: 'NEET Full Syllabus Test 13: Boost – High-Weightage Chapters' }), 3);
  assert.equal(resolveNeetLevel(null), 3);
});

test('empty or broken settings fall back to the defaults, part by part', () => {
  const defaults = { table: DEFAULT_TABLE, gValues: DEFAULT_G_VALUES, candidates: DEFAULT_CANDIDATES };
  for (const bad of [undefined, null, {}, 'x', { table: [], gValues: null, candidates: 0 }, { table: [['a', 1], [720, 100]], gValues: { 1: -2, 3: 'x' }, candidates: 'many' }]) {
    assert.deepEqual(resolveNeetConfig(bad), defaults);
    assert.deepEqual(at(650, 720, 3, bad), { percentile: 99.93, rank: 1500 });
  }
  assert.equal(resolveNeetConfig({ table: 'bad', candidates: 1000 }).candidates, 1000);
});

test('own table, g values and candidates are used, in any row order', () => {
  const config = { table: [[720, 100], [0, 0]], gValues: { 3: 2 }, candidates: 1000 };
  assert.deepEqual(at(360, 720, 3, config), { percentile: 25, rank: 750 });
});

test('a wrong table is refused', () => {
  assert.equal(tableProblem(DEFAULT_TABLE), null);
  for (const bad of [null, [[720, 100]], [[0, 1], [0, 2], [720, 100]], [[0, 50], [100, 40], [720, 100]], [[0, 0], [700, 100]], [[0, 0], [720, 99]], [[0, -1], [720, 100]], [[0, 0], [800, 100]]]) {
    assert.ok(tableProblem(bad), JSON.stringify(bad));
  }
});

test('System Settings: good NEET settings are accepted, wrong ones are not saved', () => {
  const good = { table: DEFAULT_TABLE.map((r) => [...r]), gValues: { ...DEFAULT_G_VALUES }, candidates: 2100000 };
  const check = (change) => updateConfigSchema.validate({ neetPercentileConfig: { ...good, ...change } }).error;
  assert.equal(check({}), undefined);
  assert.match(check({ table: [[0, 50], [100, 40], [720, 100]] }).message, /higher mark/);
  for (const change of [{ table: [] }, { table: undefined }, { gValues: { ...DEFAULT_G_VALUES, 2: 0 } }, { gValues: {} }, { candidates: 0 }, { candidates: 1.5 }, { candidates: undefined }]) {
    assert.ok(check(change), JSON.stringify(change));
  }
  const doc = new SystemConfig({ instituteId: new mongoose.Types.ObjectId(), neetPercentileConfig: good }).toObject();
  assert.deepEqual(resolveNeetConfig(doc.neetPercentileConfig), good); // survives the database model
});

// --- through the API ---
const oid = () => new mongoose.Types.ObjectId();
const chain = (result) => ({
  select() { return this; }, sort() { return this; }, populate() { return this; }, lean() { return this; },
  then(ok, no) { return Promise.resolve(result).then(ok, no); },
});
const call = async (fn, req = {}) => {
  const r = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await fn({ params: { id: String(oid()) }, query: {}, body: {}, headers: {}, user: { userId: String(oid()), instituteId: String(oid()) }, ...req }, r);
  return r;
};
const NEET = { title: 'NEET Part Test 1', institute: 'inst1' };
const JEE = { title: 'JEE Main Mock 1', institute: 'inst1' };
const EMPTY = { expectedNeetPercentile: null, expectedNeetRank: null, expectedNeetLevel: null };

test('result: NEET paper has only NEET, JEE paper has only JEE', async (t) => {
  t.mock.method(SystemConfig, 'findOne', () => chain(null));
  // Attempts from before this feature: worked out when the result is opened.
  assert.deepEqual(await ctrl._expectedNeetForResult({}, NEET, 600, 720), { expectedNeetPercentile: 99.49, expectedNeetRank: 10159, expectedNeetLevel: 3 });
  assert.equal((await ctrl._expectedPercentileForResult({}, NEET, 600, 720)).expectedJeePercentile, null);
  assert.deepEqual(await ctrl._expectedNeetForResult({}, JEE, 162, 300), EMPTY);
  assert.deepEqual(await ctrl._expectedNeetForResult({ expectedNeetPercentile: 90, expectedNeetRank: 5 }, JEE, 162, 300), EMPTY);
  assert.equal((await ctrl._expectedPercentileForResult({}, JEE, 162, 300)).expectedJeePercentile, 99.14);
  // The saved number wins.
  assert.deepEqual(await ctrl._expectedNeetForResult({ expectedNeetPercentile: 88.8, expectedNeetRank: 77, expectedNeetLevel: 4 }, NEET, 600, 720), { expectedNeetPercentile: 88.8, expectedNeetRank: 77, expectedNeetLevel: 4 });
});

const attempt = (t, exam) => {
  const examId = oid();
  const questions = [0, 1].map(() => new ExamQuestion({ exam: examId, marks: 4, negativeMarks: 1, questionText: 'Q', options: [{ text: 'a', isCorrect: true }, { text: 'b' }] }));
  const submission = new ExamSubmission({
    exam: examId, student: oid(), status: 'IN_PROGRESS', startTime: new Date(),
    answers: [{ questionId: questions[0]._id, selectedOptionId: questions[0].options[0]._id, status: 'ANSWERED' }],
  });
  submission.save = async () => submission;
  t.mock.method(ExamSubmission, 'findOne', () => Promise.resolve(submission));
  t.mock.method(ExamSubmission, 'aggregate', () => Promise.resolve([]));
  t.mock.method(Exam, 'findById', () => chain({ settings: { durationMinutes: 60 }, ...exam }));
  t.mock.method(ExamQuestion, 'find', () => chain(questions));
  t.mock.method(SystemConfig, 'findOne', () => chain(null));
  t.mock.method(FlagService, 'upsertFlags', async () => {});
  return submission;
};

test('submit saves percentile, rank and level of a NEET paper, and no JEE percentile', async (t) => {
  const submission = attempt(t, NEET);
  const r = await call(ctrl.submitExam);
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(submission.score, 4); // 4 of 8 = 360 of 720
  assert.deepEqual([submission.expectedNeetPercentile, submission.expectedNeetRank, submission.expectedNeetLevel], [80.8, 383980, 3]);
  assert.equal(submission.expectedJeePercentile, undefined);
  assert.equal(r.body.data.expectedNeetPercentile, 80.8);

  const result = await call(ctrl.getExamAnalysis);
  assert.equal(result.code, 200, JSON.stringify(result.body));
  const d = result.body.data;
  assert.deepEqual([d.expectedNeetPercentile, d.expectedNeetRank, d.expectedJeePercentile], [80.8, 383980, null]);
  assert.deepEqual([d.summary.expectedNeetPercentile, d.summary.expectedNeetRank], [80.8, 383980]);
});

test('submit of a JEE paper saves no NEET numbers', async (t) => {
  const submission = attempt(t, JEE);
  const r = await call(ctrl.submitExam);
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(submission.expectedJeePercentile, 98.85); // 50% at level 3
  assert.deepEqual([submission.expectedNeetPercentile, submission.expectedNeetRank, submission.expectedNeetLevel], [undefined, undefined, undefined]);
  const d = (await call(ctrl.getExamAnalysis)).body.data;
  assert.deepEqual([d.expectedJeePercentile, d.expectedNeetPercentile, d.expectedNeetRank], [98.85, null, null]);
  assert.ok(!('expectedNeetPercentile' in d.summary));
});

test('held-back result: saved, but not sent on submit or by the result page', async (t) => {
  const submission = attempt(t, { ...NEET, settings: { durationMinutes: 60, showResultsAfterSubmit: false, endTime: new Date(Date.now() + 864e5) } });
  const r = await call(ctrl.submitExam);
  assert.equal(r.code, 200, JSON.stringify(r.body));
  assert.equal(submission.expectedNeetRank, 383980);
  assert.doesNotMatch(JSON.stringify(r.body), /expectedNeet/);
  const result = await call(ctrl.getExamAnalysis);
  assert.equal(result.code, 403);
  assert.doesNotMatch(JSON.stringify(result.body), /expectedNeet/);
});

test('Re-run: NEET papers get NEET numbers from the paper each student had', async (t) => {
  const writes = [];
  const subs = [{ _id: 's1', score: 90, gradingSnapshot: Array.from({ length: 45 }, () => ({ marks: 4 })) }, { _id: 's2', score: 360 }];
  t.mock.method(Exam, 'findOne', () => chain({ _id: 'e1', title: 'NEET Part Test 1', jeeLevel: 2 }));
  t.mock.method(ExamQuestion, 'find', () => chain(Array.from({ length: 180 }, () => ({ marks: 4 }))));
  t.mock.method(ExamSubmission, 'find', () => chain(subs));
  t.mock.method(ExamSubmission, 'bulkWrite', async (ops) => { writes.push(...ops); });
  t.mock.method(SystemConfig, 'findOne', () => chain({ neetPercentileConfig: { candidates: 1000000 } }));
  const r = await call(ctrl.recalculateJeePercentiles);
  assert.deepEqual(r.body.data, { updated: 2, jeeLevel: 2 });
  for (const w of writes) {
    assert.deepEqual(w.updateOne.update.$set, { expectedJeeLevel: 2, expectedNeetLevel: 2, expectedNeetPercentile: 71.46, expectedNeetRank: Math.round(570713 / 1.999895) });
    assert.ok('expectedJeePercentile' in w.updateOne.update.$unset);
  }
});

test('NEET "Re-run all" leaves JEE papers alone; JEE papers get the same write as before', async (t) => {
  const writes = [];
  const touched = [];
  t.mock.method(Exam, 'find', () => chain([{ _id: 'jee', ...JEE }, { _id: 'neet', ...NEET }]));
  t.mock.method(ExamQuestion, 'find', () => chain([{ marks: 4 }, { marks: 4 }]));
  t.mock.method(ExamSubmission, 'find', (f) => { touched.push(f.exam); return chain([{ _id: `s-${f.exam}`, score: 4 }]); });
  t.mock.method(ExamSubmission, 'bulkWrite', async (ops) => { writes.push(...ops); });
  t.mock.method(SystemConfig, 'findOne', () => chain(null));
  const r = await call(ctrl.recalculateAllNeetPercentiles);
  assert.deepEqual(r.body.data, { exams: 1, updated: 1 });
  assert.deepEqual(touched, ['neet']);

  writes.length = 0;
  await call(ctrl.recalculateAllJeePercentiles);
  assert.deepEqual(writes[0], { updateOne: { filter: { _id: 's-jee' }, update: { $set: { expectedJeePercentile: 98.85, expectedJeeLevel: 3 } } } });
});
