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
