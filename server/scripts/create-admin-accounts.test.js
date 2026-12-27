const test = require('node:test');
const assert = require('node:assert/strict');
const { parseAdminList, planForExisting, placeholderEmail } = require('./create-admin-accounts');

test('admin list: emails, optional names, duplicates and bad lines', () => {
  const { rows, invalid } = parseAdminList([
    '# team',
    'Ravi.Kumar@Example.com',
    'neha@example.com, Neha, Sharma',
    'ravi.kumar@example.com',
    'not-an-email',
    '',
  ].join('\n'));
  assert.deepEqual(rows, [
    { email: 'ravi.kumar@example.com', firstName: 'Ravi Kumar', lastName: '' },
    { email: 'neha@example.com', firstName: 'Neha', lastName: 'Sharma' },
  ]);
  assert.deepEqual(invalid, [{ line: 5, value: 'not-an-email' }]);
});

test('existing accounts: admins skipped, students moved only with the flag and a phone', () => {
  assert.equal(planForExisting(null, false), 'create');
  assert.equal(planForExisting({ role: 'admin' }, true), 'skip-admin');
  assert.equal(planForExisting({ role: 'student', phone: '9876543210' }, false), 'skip-other');
  assert.equal(planForExisting({ role: 'student', phone: '9876543210' }, true), 'move-student');
  assert.equal(planForExisting({ role: 'student' }, true), 'skip-no-phone');
  assert.equal(planForExisting({ role: 'teacher', phone: '1' }, true), 'skip-other');
  assert.equal(placeholderEmail({ phone: '+91 98765-43210', _id: 'abcdef123456' }), 'student_9876543210_123456@arkescholars.com');
});
