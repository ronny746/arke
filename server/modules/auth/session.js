// Sign-in sessions: one per platform, so a student can stay signed in on the
// app and the website together. A new sign-in on the same platform (another
// phone, another browser) still ends the older session there.
//
// Staff (every role except student and parent) often share an account or use
// several browsers, so on the website they keep the last few sessions alive
// in `activeSessions.webList`.
//
// `webList` is not in the User schema (users.model.js), so it is written with
// `strict: false` and read with `doc.get()`, which sees stored fields that the
// schema does not declare.
const crypto = require('crypto');

const PLATFORMS = ['app', 'web'];
const SINGLE_SESSION_ROLES = ['student', 'parent'];
const STAFF_WEB_SESSIONS = 5;

const isStaffRole = (role) => Boolean(role) && !SINGLE_SESSION_ROLES.includes(String(role).toLowerCase());

const readWebList = (user) => {
  let list;
  if (user && typeof user.get === 'function') {
    try { list = user.get('activeSessions.webList'); } catch { list = undefined; }
  }
  if (list === undefined) list = user?.activeSessions?.webList;
  return Array.isArray(list) ? list : [];
};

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
 * Staff signing in on the website also keep their last few web sessions.
 * Returns the claims to put in the token: { sessionId, platform }.
 */
const startSession = async (UserModel, user, req) => {
  const platform = clientPlatform(req);
  const sessionId = crypto.randomUUID();
  const set = { [`activeSessions.${platform}`]: sessionId, lastLoginAt: new Date() };
  // Kept for code that only checks whether someone ever signed in.
  if (!user.activeSessionId) set.activeSessionId = sessionId;
  const multiWeb = platform === 'web' && isStaffRole(user.role);
  const update = { $set: set };
  if (multiWeb) {
    update.$push = { 'activeSessions.webList': { $each: [sessionId], $slice: -STAFF_WEB_SESSIONS } };
  }
  await UserModel.updateOne({ _id: user._id }, update, multiWeb ? { strict: false } : undefined);
  const previous = user.activeSessions?.toObject?.() || user.activeSessions || {};
  const sessions = { ...previous, [platform]: sessionId };
  if (multiWeb) sessions.webList = [...readWebList(user), sessionId].slice(-STAFF_WEB_SESSIONS);
  user.activeSessions = sessions;
  if (set.activeSessionId) user.activeSessionId = sessionId;
  return { sessionId, platform };
};

/**
 * Is the token's session still the live one?
 * - New tokens carry `platform`: they must match that platform's session
 *   (or, for staff on the website, one of their last few web sessions).
 * - Older tokens (before per-platform sessions) are valid while their id is
 *   still the account's legacy session.
 * - Tokens without a sessionId (developer / service tokens) are not checked here.
 */
const isSessionValid = (user, decoded) => {
  if (!decoded?.sessionId) return true;
  const sessions = user?.activeSessions || {};
  if (decoded.platform && PLATFORMS.includes(decoded.platform)) {
    if (sessions[decoded.platform] === decoded.sessionId) return true;
    // Staff keep several web sessions. The role comes from the account, not
    // the token, so a staff list never keeps a student signed in twice.
    if (decoded.platform === 'web' && isStaffRole(user?.role)) {
      return readWebList(user).includes(decoded.sessionId);
    }
    return false;
  }
  return Boolean(user?.activeSessionId) && user.activeSessionId === decoded.sessionId;
};

// Password reset: every device must sign in again.
const endAllSessions = (user) => {
  user.activeSessionId = null;
  user.activeSessions = { app: null, web: null, webList: [] };
  // A mongoose document drops webList above (not in the schema); set it
  // explicitly so the saved value really is empty.
  if (typeof user.set === 'function') user.set('activeSessions.webList', [], { strict: false });
};

module.exports = { PLATFORMS, STAFF_WEB_SESSIONS, isStaffRole, clientPlatform, startSession, isSessionValid, endAllSessions };
