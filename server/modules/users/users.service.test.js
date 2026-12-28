const test = require('node:test');
const assert = require('node:assert/strict');
const UserModel = require('./users.model');
const UserService = require('./users.service');

test('students and parents cannot list the institute\'s students/parents', async (t) => {
  const find = t.mock.method(UserModel, 'find', () => { throw new Error('should not query'); });
  assert.deepEqual(await UserService.getAllUsers({ role: 'student', userId: 'u1', instituteId: 'i1' }, { role: 'student' }), []);
  assert.deepEqual(await UserService.getAllUsers({ role: 'parent', userId: 'p1', instituteId: 'i1' }, {}), []);
  assert.equal(find.mock.callCount(), 0);
});

test('a student reading another user only gets a teacher public profile', async (t) => {
  let captured;
  t.mock.method(UserModel, 'findOne', (q) => {
    captured = q;
    const b = { select: (p) => { captured.projection = p; return b; }, populate: () => b, exec: async () => null };
    return b;
  });
  await UserService.getUserById('other', { role: 'student', userId: 'u1', instituteId: 'i1' });
  assert.equal(captured.role, 'teacher');
  assert.doesNotMatch(captured.projection, /email|phone|-password/);
});

test('a student can narrow the teacher list to one of their own batches only', async (t) => {
  const BatchModel = require('../batches/batches.model');
  const CourseModel = require('../courses/courses.model');
  t.mock.method(CourseModel, 'find', () => ({ select: async () => [] }));
  let filter;
  t.mock.method(BatchModel, 'find', () => {
    const list = Promise.resolve([{ _id: 'b1', batchTeacherId: 't1', teachers: [] }, { _id: 'b2', batchTeacherId: 't2', teachers: [] }]);
    return Object.assign(list, { populate: () => list, select: () => list, lean: () => list });
  });
  t.mock.method(UserModel, 'find', (q) => {
    filter = q;
    const b = { select: () => b, populate: () => b, sort: () => b, limit: () => b, lean: () => b, exec: async () => [], then: (r) => r([]) };
    return b;
  });
  const me = { role: 'student', userId: 'u1', instituteId: 'i1' };
  await UserService.getAllUsers(me, { role: 'teacher', batchId: 'b2' });
  assert.deepEqual(filter._id, { $in: ['t2'] });
  assert.equal(filter.batchId, undefined);
  await UserService.getAllUsers(me, { role: 'teacher', batchId: 'someone-elses' });
  assert.deepEqual(filter._id, { $in: [] });
  await UserService.getAllUsers(me, { role: 'teacher' });
  assert.deepEqual(filter._id, { $in: ['t1', 't2'] });
});
