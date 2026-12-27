const test = require('node:test');
const assert = require('node:assert/strict');
const User = require('../users/users.model');
const AuthController = require('./auth.controller');

const mockRes = () => {
  const res = { statusCode: 200, body: null };
  res.status = (c) => { res.statusCode = c; return res; };
  res.json = (b) => { res.body = b; return res; };
  return res;
};

test('123456 does not sign a teacher in either (no master code)', async (t) => {
  const OtpModel = require('../../models/otp.model');
  t.mock.method(User, 'findOne', async () => ({ _id: 't1', role: 'teacher', phone: '9000000001', metadata: {} }));
  t.mock.method(OtpModel, 'findOne', async () => null);
  const updates = t.mock.method(User, 'updateOne', async () => ({}));
  const res = mockRes();
  let nextErr;
  await AuthController.verifyOtp({ body: { phone: '9000000001', otp: '123456', role: 'teacher' } }, res, (e) => { nextErr = e; });
  assert.equal(nextErr, undefined);
  assert.equal(res.statusCode, 400);
  assert.equal(updates.mock.callCount(), 0, 'no session was created');
});

test('123456 does not sign an admin in by email OTP', async (t) => {
  const OtpModel = require('../../models/otp.model');
  t.mock.method(User, 'findOne', async () => ({ _id: 'a1', role: 'admin', email: 'a@example.com' }));
  t.mock.method(OtpModel, 'findOne', async () => null);
  const updates = t.mock.method(User, 'updateOne', async () => ({}));
  const res = mockRes();
  await AuthController.verifyEmailOtp({ body: { email: 'a@example.com', otp: '123456', role: 'admin' } }, res, () => {});
  assert.equal(res.statusCode, 401);
  assert.equal(updates.mock.callCount(), 0);
});

test('master code can only be switched on outside production', () => {
  const saved = { env: process.env.NODE_ENV, flag: process.env.MASTER_OTP_ENABLED };
  try {
    process.env.MASTER_OTP_ENABLED = 'true';
    process.env.NODE_ENV = 'production';
    assert.equal(AuthController._isMasterCode('admin', '123456'), false);
    process.env.NODE_ENV = 'development';
    assert.equal(AuthController._isMasterCode('admin', '123456'), true);
    assert.equal(AuthController._isMasterCode('student', '123456'), false);
    delete process.env.MASTER_OTP_ENABLED;
    assert.equal(AuthController._isMasterCode('admin', '123456'), false);
  } finally {
    process.env.NODE_ENV = saved.env;
    if (saved.flag === undefined) delete process.env.MASTER_OTP_ENABLED; else process.env.MASTER_OTP_ENABLED = saved.flag;
  }
});

test('email OTP that cannot be sent returns 503 and saves no OTP', async (t) => {
  const OtpModel = require('../../models/otp.model');
  const savedUser = process.env.SMTP_USER;
  delete process.env.SMTP_USER; // email service not configured
  try {
    t.mock.method(User, 'findOne', async () => ({ _id: 'a1', role: 'admin', email: 'a@example.com' }));
    const created = t.mock.method(OtpModel, 'create', async () => ({}));
    const res = mockRes();
    await AuthController.requestEmailOtp({ body: { email: 'a@example.com', role: 'admin' } }, res, (e) => { throw e; });
    assert.equal(res.statusCode, 503);
    assert.equal(created.mock.callCount(), 0);
  } finally {
    if (savedUser !== undefined) process.env.SMTP_USER = savedUser;
  }
});

test('123456 does not sign a student in; only the OTP that was sent works', async (t) => {
  const OtpModel = require('../../models/otp.model');
  t.mock.method(User, 'findOne', async () => ({ _id: 'u1', role: 'student', phone: '9000000001', metadata: {} }));
  t.mock.method(OtpModel, 'findOne', async () => null); // no such OTP was sent
  const updates = t.mock.method(User, 'updateOne', async () => ({}));
  const res = mockRes();
  await AuthController.verifyOtp({ body: { phone: '9000000001', otp: '123456', role: 'student' } }, res, () => {});
  assert.equal(res.statusCode, 400);
  assert.match(res.body.message, /Invalid or expired OTP/);
  assert.equal(updates.mock.callCount(), 0, 'no session was created');
});

test('123456 does not work for a student email OTP either', async (t) => {
  const OtpModel = require('../../models/otp.model');
  t.mock.method(User, 'findOne', async () => ({ _id: 'u1', role: 'student', email: 's@example.com' }));
  t.mock.method(OtpModel, 'findOne', async () => null);
  const res = mockRes();
  await AuthController.verifyEmailOtp({ body: { email: 's@example.com', otp: '123456', role: 'student' } }, res, () => {});
  assert.equal(res.statusCode, 401);
});

test('refresh issues a new 30-day token that keeps the same session', async () => {
  const jwt = require('jsonwebtoken');
  const env = require('../../config/env');
  const now = Math.floor(Date.now() / 1000);
  const req = {
    user: {
      userId: 'u1', role: 'student', instituteId: 'i1', branchId: null,
      sessionId: 's1', permissions: [], iat: now - 3600, exp: now + 60,
    },
  };
  const res = mockRes();
  let nextErr;
  await AuthController.refreshToken(req, res, (e) => { nextErr = e; });
  assert.equal(nextErr, undefined);
  assert.equal(res.statusCode, 200);
  const decoded = jwt.verify(res.body.data.token, env.JWT_SECRET);
  assert.equal(decoded.userId, 'u1');
  assert.equal(decoded.sessionId, 's1', 'single-device session is kept');
  assert.ok(decoded.exp - decoded.iat >= 29 * 24 * 3600, 'lasts about 30 days');
});

test('developer-mode tokens cannot be refreshed', async () => {
  const res = mockRes();
  await AuthController.refreshToken({ user: { userId: 'u1', isDeveloper: true } }, res, () => {});
  assert.equal(res.statusCode, 403);
});
