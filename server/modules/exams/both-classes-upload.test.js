const test = require('node:test');
const assert = require('node:assert/strict');
const { yearOf, placeQuestion } = require('./both-classes-upload');

const home = (year, chapters) => ({ year, chapters: Object.entries(chapters).map(([name, used]) => ({ _id: `${year}-${name}`, name, used })) });
const homes = [
  home(11, { 'Laws of Motion': 90, Waves: 40, 'Human Reproduction': 2 }),
  home(12, { 'Laws of Motion': 3, 'Current Electricity': 50, 'Human Reproduction': 70 }),
];
const place = (chapterName, className = '') => {
  const r = placeQuestion({ chapterName, className }, homes);
  return [r.home.year, r.chapter?._id ?? null, r.unsure];
};

test('class names', () => {
  assert.deepEqual(['Class 11', 'Class - 12', 'XI', 'class xii', 'Class 11 + 12', 'Class - 10', '', undefined].map(yearOf), [11, 12, 11, 12, null, null, null, null]);
});

test('the chapter decides the class', () => {
  assert.deepEqual(place('Waves'), [11, '11-Waves', false]);
  assert.deepEqual(place(' current  ELECTRICITY '), [12, '12-Current Electricity', false]);
});

test('a chapter in both classes goes where most of its questions are', () => {
  assert.deepEqual(place('Laws of Motion'), [11, '11-Laws of Motion', false]);
  assert.deepEqual(place('Human Reproduction'), [12, '12-Human Reproduction', false]);
});

test('the class written in the file wins, also for a new chapter', () => {
  assert.deepEqual(place('Laws of Motion', 'Class 12'), [12, '12-Laws of Motion', false]);
  assert.deepEqual(place('New chapter', 'XII'), [12, null, false]);
  assert.deepEqual(place('Waves', 'Class 11 + 12'), [11, '11-Waves', false]);
});

test('an unknown chapter goes to Class 11 and is reported', () => {
  assert.deepEqual(place('Something new'), [11, null, true]);
});

test('a subject that only one class has: no doubt', () => {
  assert.deepEqual(placeQuestion({ chapterName: 'New' }, [homes[1]]).unsure, false);
});

test('upload: each question is saved under its own class, subject and chapter', async (t) => {
  const mongoose = require('mongoose');
  const id = () => new mongoose.Types.ObjectId();
  const { QuestionClass, QuestionCategory, QuestionChapter, QuestionTopic } = require('./category.model');
  const ExamService = require('./exam.service');
  const { s3Client } = require('../../config/s3');
  const c11 = { _id: id(), name: 'Class 11' }; const c12 = { _id: id(), name: 'Class 12' };
  const s11 = { _id: id(), name: 'Physics', class: c11._id }; const s12 = { _id: id(), name: 'Physics', class: c12._id };
  const waves = { _id: id(), name: 'Waves', subject: s11._id }; const current = { _id: id(), name: 'Current Electricity', subject: s12._id };
  const chain = (v) => ({ select() { return this; }, lean: async () => v });
  t.mock.method(ExamService, 'parseWordTemplate', async () => [['Waves', ''], ['Current Electricity', ''], ['Optics X', ''], ['Optics X', '']].map(([chapterName, className]) => ({
    type: 'MCQ', questionText: 'Q', options: [], chapterName, className, subjectName: 'General', topicName: 'T',
  })));
  t.mock.method(QuestionClass, 'find', () => chain([c12, { _id: id(), name: 'Class - 10' }, c11]));
  t.mock.method(QuestionCategory, 'find', () => chain([s12, s11]));
  t.mock.method(QuestionChapter, 'find', () => chain([waves, current]));
  t.mock.method(require('./exam-question.model'), 'aggregate', async () => []);
  t.mock.method(require('./question-bank.model'), 'aggregate', async () => []);
  const created = [];
  t.mock.method(QuestionChapter, 'findOne', async (f) => created.find((c) => c.name === f.name && c.subject === f.subject) || null);
  t.mock.method(QuestionChapter, 'create', async (c) => { created.push({ _id: id(), ...c }); return created.at(-1); });
  t.mock.method(QuestionTopic, 'findOne', async () => ({ _id: id() }));
  t.mock.method(s3Client, 'send', async () => ({}));

  const res = { status(c) { this.code = c; return this; }, json(b) { this.body = b; return this; } };
  await require('./question-bank.controller').uploadDocx({
    file: { buffer: Buffer.from('') }, user: { instituteId: id(), userId: id() }, body: { bankType: 'SUBJECT_WISE', bothClasses: 'true', subjectName: 'Physics' },
  }, res);
  assert.equal(res.code, 200, JSON.stringify(res.body));
  const got = res.body.data.map((q) => [q.className, String(q.subject), String(q.chapter), q.subjectName]);
  assert.deepEqual(got.slice(0, 2), [['Class 11', String(s11._id), String(waves._id), 'Physics'], ['Class 12', String(s12._id), String(current._id), 'Physics']]);
  assert.deepEqual([created.length, got[2][0], got[3][0]], [1, 'Class 11', 'Class 11']);
  assert.deepEqual(res.body.placement, { counts: { 'Class 11': 3, 'Class 12': 1 }, unsureChapters: ['Optics X'] });
});
