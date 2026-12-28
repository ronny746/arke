const test = require('node:test');
const assert = require('node:assert/strict');
const { _securityForStudent } = require('./exam.controller');

test('free tests never ask for the camera; paid tests keep the setting', () => {
  const security = { enableProctoring: true, requireFullScreen: true };
  assert.deepEqual(_securityForStudent({ accessMode: 'FREE', security }), { enableProctoring: false, requireFullScreen: true });
  assert.deepEqual(_securityForStudent({ accessMode: 'BATCH', security }), security);
  assert.equal(security.enableProctoring, true);
});
