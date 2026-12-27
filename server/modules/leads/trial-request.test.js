const test = require('node:test');
const assert = require('node:assert/strict');
const Lead = require('./leads.model');
const Institute = require('../institutes/institutes.model');
const { readTrialRequest, createLimiter, submitTrialRequest } = require('./trial-request');

const form = { name: ' Asha  Rao ', phone: '+91 98765 43210', email: 'Asha@Example.com', targetYear: '2027' };
const INSTITUTE = '66a000000000000000000001';

function response() {
  return { status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
}
const send = async (body) => {
  const res = response();
  await submitTrialRequest({ body, headers: {}, ip: '1.1.1.1' }, res, (error) => { throw error; });
  return res;
};

test('cleans the form values', () => {
  assert.deepEqual(readTrialRequest(form).values, {
    studentName: 'Asha Rao', mobileNumber: '9876543210', email: 'asha@example.com', inquiryFor: 'NEET 2027'
  });
  assert.equal(readTrialRequest({ ...form, phone: '09876543210' }).values.mobileNumber, '9876543210');
  assert.equal(readTrialRequest({ ...form, phone: '+971 50 123 4567' }).values.mobileNumber, '971501234567');
});

test('refuses missing or wrong values, and values that are not text', () => {
  for (const change of [{ name: '' }, { phone: '12345' }, { phone: { $gt: '' } }, { email: 'asha' }, { email: { $ne: null } }, { targetYear: '' }]) {
    assert.ok(readTrialRequest({ ...form, ...change }).error, JSON.stringify(change));
  }
  assert.ok(readTrialRequest(undefined).error);
  assert.ok(readTrialRequest(null).error);
});

test('saves a request as a new lead of the institute', async (t) => {
  t.mock.method(Lead, 'exists', async () => null);
  t.mock.method(Institute, 'findOne', () => ({ select: () => ({ lean: async () => ({ _id: INSTITUTE }) }) }));
  const create = t.mock.method(Lead, 'create', async (value) => value);
  const res = await send({ ...form, status: 'Converted', instituteId: 'x' });
  assert.equal(res.code, 201);
  const saved = create.mock.calls[0].arguments[0];
  assert.equal(saved.instituteId, INSTITUTE);
  assert.equal(saved.source, 'Free Trial');
  assert.equal(saved.status, undefined, 'the visitor cannot choose a status');
  assert.equal(new Lead(saved).validateSync(), undefined);
  assert.equal(new Lead(saved).email, 'asha@example.com');
});

test('the same phone within a day is not saved twice', async (t) => {
  t.mock.method(Lead, 'exists', async () => ({ _id: 'l1' }));
  const create = t.mock.method(Lead, 'create', async () => {});
  assert.equal((await send(form)).code, 201);
  assert.equal(create.mock.callCount(), 0);
});

test('a wrong form gets a 400 with a message', async () => {
  const res = await send({ ...form, phone: '1' });
  assert.equal(res.code, 400);
  assert.match(res.body.message, /phone/);
});

test('the limiter blocks one address and opens again in the next window', () => {
  const allow = createLimiter({ max: 2, windowMs: 1000 });
  assert.deepEqual([allow('a', 5000), allow('a', 5001), allow('a', 5002), allow('b', 5002), allow('a', 6000)], [true, true, false, true, true]);
});
