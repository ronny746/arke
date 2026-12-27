const test = require('node:test');
const assert = require('node:assert/strict');
const { isStaleLiveClass } = require('./stale-live-class');

const at = (h) => new Date('2026-12-01T00:00:00Z').getTime() + h * 3600e3;
const cls = (over = {}) => ({ status: 'ONGOING', createdAt: new Date(at(0)), classScheduleId: { startTime: '19:00', endTime: '20:30' }, ...over });

test('a running class is shown until 2 hours after it should have ended', () => {
  assert.equal(isStaleLiveClass(cls(), at(1)), false);
  assert.equal(isStaleLiveClass(cls(), at(3.4)), false);
  assert.equal(isStaleLiveClass(cls(), at(3.6)), true);
});

test('missing timings count as one hour; past midnight works', () => {
  assert.equal(isStaleLiveClass(cls({ classScheduleId: null }), at(2.9)), false);
  assert.equal(isStaleLiveClass(cls({ classScheduleId: null }), at(3.1)), true);
  assert.equal(isStaleLiveClass(cls({ classScheduleId: { startTime: '23:00', endTime: '01:00' } }), at(3.9)), false);
});

test('finished classes are never stale', () => {
  assert.equal(isStaleLiveClass(cls({ status: 'COMPLETED' }), at(999)), false);
});
