const test = require('node:test');
const assert = require('node:assert/strict');
const Resource = require('./resources.model');
const BatchModel = require('../batches/batches.model');
const service = require('./resources.service');

const run = async (t, before, after) => {
  const pulls = [];
  const doc = { _id: 'r1', type: 'NOTES', folderPath: '/', title: 'x', save: async () => {} };
  t.mock.method(Resource, 'findOne', async () => doc);
  t.mock.method(Resource, 'distinct', async () => before);
  t.mock.method(Resource, 'updateMany', async (f, u) => { pulls.push(u); });
  t.mock.method(BatchModel, 'find', (q) => ({ distinct: async () => q.courseId.$in.map((c) => `batch-of-${c}`) }));
  await service.assignCourses({ instituteId: 'i1' }, 'r1', after);
  return pulls;
};

test('removing a course locks the file for that course only', async (t) => {
  assert.deepEqual(await run(t, ['A', 'B'], ['B']), [{ $pull: { unlockedBatches: { $in: ['batch-of-A'] } } }]);
});

test('adding a course changes no unlocks', async (t) => {
  assert.deepEqual(await run(t, ['A'], ['A', 'B']), []);
});
