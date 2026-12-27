const test = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const CourseModel = require('./courses.model');

// C9: mongoose 9 stopped passing `next` to hooks, so the slug hook's `next()`
// threw "next is not a function" on every save. validate() runs the same
// pre('validate') hooks without a database.
test('Course validation sets the slug from the name (pre-validate hook runs without next)', async () => {
  const course = new CourseModel({ instituteId: new mongoose.Types.ObjectId(), name: 'JEE Main Crash Course 2027' });
  await course.validate();
  assert.equal(course.slug, 'jee-main-crash-course-2027');
});

test('Course validation keeps an explicit slug and updates it when the name changes', async () => {
  const course = new CourseModel({ instituteId: new mongoose.Types.ObjectId(), name: 'NEET', slug: 'neet-custom' });
  course.$__reset?.();
  course.isNew = false;
  await course.validate();
  assert.equal(course.slug, 'neet-custom');
  course.name = 'NEET Dropper Batch';
  await course.validate();
  assert.equal(course.slug, 'neet-dropper-batch');
});

test('Course validation still reports missing required fields', async () => {
  const course = new CourseModel({ name: 'No institute' });
  await assert.rejects(course.validate(), (err) => err.name === 'ValidationError' && Boolean(err.errors.instituteId));
});

test('createCourse turns validation problems into 400, not 500', async (t) => {
  const CourseService = require('./courses.service');
  await assert.rejects(
    CourseService.createCourse({ role: 'teacher', instituteId: null }, { name: 'X' }),
    (err) => err.statusCode === 400
  );
  t.mock.method(CourseModel, 'exists', async () => null);
  t.mock.method(CourseModel.prototype, 'save', async function () {
    const err = new mongoose.Error.ValidationError(this);
    throw err;
  });
  await assert.rejects(
    CourseService.createCourse({ role: 'admin', instituteId: new mongoose.Types.ObjectId() }, { name: 'X' }),
    (err) => err.name === 'ValidationError' && err.statusCode === 400
  );
});
