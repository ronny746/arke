// Sign-in sessions: one per platform, so a student can stay signed in on the
// app and the website together. A new sign-in on the same platform (another
// phone, another browser) still ends the older session there.
const crypto = require('crypto');

const PLATFORMS = ['app', 'web'];

// The Flutter app talks to the API through Dart's HTTP client ("Dart/3.x
// (dart:io)") and newer builds also send X-Client-Platform: app. Everything
// else (browsers) is the website.
const clientPlatform = (req) => {
  const header = String(req?.headers?.['x-client-platform'] || req?.get?.('x-client-platform') || '').toLowerCase();
  if (PLATFORMS.includes(header)) return header;
  const ua = String(req?.headers?.['user-agent'] || req?.get?.('user-agent') || '');
  return /^Dart\//i.test(ua) || /okhttp/i.test(ua) ? 'app' : 'web';
};

/**
 * Starts a new session for `user` on the platform of `req` and saves it.
 * Returns the claims to put in the token: { sessionId, platform }.
 */
const startSession = async (UserModel, user, req) => {
  const platform = clientPlatform(req);
  const sessionId = crypto.randomUUID();
  const set = { [`activeSessions.${platform}`]: sessionId, lastLoginAt: new Date() };
  // Kept for code that only checks whether someone ever signed in.
  if (!user.activeSessionId) set.activeSessionId = sessionId;
  await UserModel.updateOne({ _id: user._id }, { $set: set });
  user.activeSessions = { ...(user.activeSessions?.toObject?.() || user.activeSessions || {}), [platform]: sessionId };
  if (set.activeSessionId) user.activeSessionId = sessionId;
  return { sessionId, platform };
};

/**
 * Is the token's session still the live one?
 * - New tokens carry `platform`: they must match that platform's session.
 * - Older tokens (before per-platform sessions) are valid while their id is
 *   still the account's legacy session.
 * - Tokens without a sessionId (developer / service tokens) are not checked here.
 */
const isSessionValid = (user, decoded) => {
  if (!decoded?.sessionId) return true;
  const sessions = user?.activeSessions || {};
  if (decoded.platform && PLATFORMS.includes(decoded.platform)) {
    return sessions[decoded.platform] === decoded.sessionId;
  }
  return Boolean(user?.activeSessionId) && user.activeSessionId === decoded.sessionId;
};

// Password reset: every device must sign in again.
const endAllSessions = (user) => {
  user.activeSessionId = null;
  user.activeSessions = { app: null, web: null };
};

module.exports = { PLATFORMS, clientPlatform, startSession, isSessionValid, endAllSessions };
