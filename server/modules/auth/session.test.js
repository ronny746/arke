const test = require('node:test');
const assert = require('node:assert/strict');
const { clientPlatform, startSession, isSessionValid, endAllSessions } = require('./session');

const req = (headers) => ({ headers });

test('clientPlatform: the Flutter app (Dart client or header) is "app", browsers are "web"', () => {
  assert.equal(clientPlatform(req({ 'user-agent': 'Dart/3.5 (dart:io)' })), 'app');
  assert.equal(clientPlatform(req({ 'x-client-platform': 'app', 'user-agent': 'Mozilla/5.0' })), 'app');
  assert.equal(clientPlatform(req({ 'user-agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile' })), 'web');
  assert.equal(clientPlatform(req({})), 'web');
  assert.equal(clientPlatform(null), 'web');
});

test('startSession: saves the session under the platform and keeps the other one', async () => {
  const updates = [];
  const UserModel = { updateOne: async (filter, update) => updates.push({ filter, update }) };
  const user = { _id: 'u1', activeSessionId: 'legacy', activeSessions: { app: null, web: 'w-old' } };

  const { sessionId, platform } = await startSession(UserModel, user, req({ 'user-agent': 'Dart/3.5 (dart:io)' }));

  assert.equal(platform, 'app');
  assert.equal(updates.length, 1);
  assert.equal(updates[0].update.$set['activeSessions.app'], sessionId);
  assert.equal(updates[0].update.$set.activeSessionId, undefined, 'legacy session is not replaced');
  assert.equal(user.activeSessions.web, 'w-old');
  assert.equal(user.activeSessions.app, sessionId);
});

test('startSession: the first ever sign-in also fills the legacy field', async () => {
  const updates = [];
  const UserModel = { updateOne: async (filter, update) => updates.push(update) };
  const user = { _id: 'u2' };
  const { sessionId } = await startSession(UserModel, user, req({ 'user-agent': 'Mozilla/5.0' }));
  assert.equal(updates[0].$set.activeSessionId, sessionId);
  assert.equal(updates[0].$set['activeSessions.web'], sessionId);
});

test('isSessionValid: app and website stay signed in together', () => {
  const user = { activeSessionId: 'legacy', activeSessions: { app: 'a1', web: 'w1' } };
  assert.equal(isSessionValid(user, { sessionId: 'a1', platform: 'app' }), true);
  assert.equal(isSessionValid(user, { sessionId: 'w1', platform: 'web' }), true);
});

test('isSessionValid: a newer sign-in on the same platform ends the older one', () => {
  const user = { activeSessions: { app: 'a2', web: 'w1' } };
  assert.equal(isSessionValid(user, { sessionId: 'a1', platform: 'app' }), false);
  assert.equal(isSessionValid(user, { sessionId: 'w1', platform: 'app' }), false, 'ids are not shared across platforms');
});

test('isSessionValid: tokens from before per-platform sessions use the legacy id', () => {
  const user = { activeSessionId: 'legacy', activeSessions: { app: 'a1', web: null } };
  assert.equal(isSessionValid(user, { sessionId: 'legacy' }), true);
  assert.equal(isSessionValid(user, { sessionId: 'old-other' }), false);
  assert.equal(isSessionValid({ activeSessionId: null }, { sessionId: 'x' }), false);
});

test('isSessionValid: tokens without a session id are not checked', () => {
  assert.equal(isSessionValid({}, { userId: 'dev' }), true);
});

test('endAllSessions: password reset signs every device out', () => {
  const user = { activeSessionId: 'legacy', activeSessions: { app: 'a1', web: 'w1' } };
  endAllSessions(user);
  assert.equal(isSessionValid(user, { sessionId: 'a1', platform: 'app' }), false);
  assert.equal(isSessionValid(user, { sessionId: 'w1', platform: 'web' }), false);
  assert.equal(isSessionValid(user, { sessionId: 'legacy' }), false);
});

test('startSession: staff on the website keep their last web sessions', async () => {
  const calls = [];
  const UserModel = { updateOne: async (filter, update, options) => calls.push({ update, options }) };
  const user = { _id: 'a1', role: 'admin', activeSessionId: 'legacy', activeSessions: { app: null, web: 'w0', webList: ['w0'] } };

  const { sessionId, platform } = await startSession(UserModel, user, req({ 'user-agent': 'Mozilla/5.0' }));

  assert.equal(platform, 'web');
  assert.equal(calls[0].update.$set['activeSessions.web'], sessionId);
  assert.deepEqual(calls[0].update.$push['activeSessions.webList'], { $each: [sessionId], $slice: -5 });
  assert.equal(calls[0].options?.strict, false, 'webList is not in the schema, so strict must be off');
  assert.deepEqual(user.activeSessions.webList, ['w0', sessionId]);
});

test('startSession: students and parents do not get a web list; staff on the app neither', async () => {
  for (const [role, ua] of [['student', 'Mozilla/5.0'], ['parent', 'Mozilla/5.0'], ['admin', 'Dart/3.5 (dart:io)']]) {
    const calls = [];
    const UserModel = { updateOne: async (filter, update, options) => calls.push({ update, options }) };
    await startSession(UserModel, { _id: 'x', role, activeSessionId: 'l' }, req({ 'user-agent': ua }));
    assert.equal(calls[0].update.$push, undefined, `${role} / ${ua}`);
    assert.equal(calls[0].options, undefined);
  }
});

test('isSessionValid: staff stay signed in on several browsers', () => {
  const admin = { role: 'admin', activeSessions: { app: null, web: 'w3', webList: ['w1', 'w2', 'w3'] } };
  assert.equal(isSessionValid(admin, { sessionId: 'w1', platform: 'web' }), true);
  assert.equal(isSessionValid(admin, { sessionId: 'w3', platform: 'web' }), true);
  assert.equal(isSessionValid(admin, { sessionId: 'w0', platform: 'web' }), false, 'dropped off the list');
  assert.equal(isSessionValid(admin, { sessionId: 'w1', platform: 'app' }), false, 'the list is for the website only');
  const teacher = { role: 'teacher', activeSessions: { web: 'b', webList: ['a', 'b'] } };
  assert.equal(isSessionValid(teacher, { sessionId: 'a', platform: 'web' }), true);
});

test('isSessionValid: students and parents keep one web session even if a list exists', () => {
  for (const role of ['student', 'parent']) {
    const user = { role, activeSessions: { web: 'w2', webList: ['w1', 'w2'] } };
    assert.equal(isSessionValid(user, { sessionId: 'w1', platform: 'web' }), false, role);
    assert.equal(isSessionValid(user, { sessionId: 'w2', platform: 'web' }), true, role);
  }
});

test('isSessionValid: reads webList from a mongoose document (field not in the schema)', () => {
  const UserModel = require('../users/users.model');
  const doc = UserModel.hydrate({ _id: '507f1f77bcf86cd799439011', role: 'admin', activeSessions: { app: null, web: 'w2', webList: ['w1', 'w2'] } });
  assert.equal(isSessionValid(doc, { sessionId: 'w1', platform: 'web' }), true);
  endAllSessions(doc);
  assert.equal(isSessionValid(doc, { sessionId: 'w1', platform: 'web' }), false);
  assert.deepEqual(doc.get('activeSessions.webList'), []);
});

test('endAllSessions: also clears the staff web list', () => {
  const user = { role: 'admin', activeSessions: { web: 'w2', webList: ['w1', 'w2'] } };
  endAllSessions(user);
  assert.equal(isSessionValid(user, { sessionId: 'w1', platform: 'web' }), false);
});
