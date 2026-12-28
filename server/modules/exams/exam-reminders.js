// Push reminders for part tests and full mocks: the evening before (19:00 IST)
// and the morning of the test (07:00 IST, or 1 hour before an earlier start).
// Admins get a notice 48 hours before any exam that is not ready.
// Runs inside the server every few minutes; each reminder is claimed in the
// database first, so it is sent once even if two servers run it.
const { testKind } = require('./test-kind');

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const IST_OFFSET = 5 * HOUR + 30 * MIN;
const CHECK_EVERY_MS = 5 * MIN;

// Midnight IST of the day `ms` falls on, as a UTC timestamp.
const istMidnight = (ms) => Math.floor((ms + IST_OFFSET) / DAY) * DAY - IST_OFFSET;

const reminderSchedule = (startTime) => {
  const start = new Date(startTime).getTime();
  if (!Number.isFinite(start)) return null;
  const dayStart = istMidnight(start);
  return {
    start,
    eveningAt: dayStart - DAY + 19 * HOUR,
    morningAt: Math.min(dayStart + 7 * HOUR, start - HOUR),
  };
};

const isReminderKind = (exam) => ['PART', 'FULL'].includes(testKind(exam?.title));

// Which reminder is due now: 'EVENING', 'MORNING' or null. A late-created test
// gets only the morning one (never both at once).
const dueReminder = (exam, now = Date.now()) => {
  if (!isReminderKind(exam)) return null;
  const s = reminderSchedule(exam?.settings?.startTime);
  if (!s || now >= s.start) return null;
  const sent = String(exam?.reminders?.startTime ? new Date(exam.reminders.startTime).getTime() : '') === String(s.start)
    ? exam.reminders : {};
  if (now >= s.morningAt) return sent.morningSentAt ? null : 'MORNING';
  if (now >= s.eveningAt) return sent.eveningSentAt ? null : 'EVENING';
  return null;
};

const formatIstTime = (ms) => new Date(ms).toLocaleTimeString('en-IN', {
  timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit', hour12: true,
});

const reminderText = (exam, when) => {
  const start = new Date(exam.settings.startTime).getTime();
  const label = testKind(exam.title) === 'FULL' ? 'Full mock' : 'Part test';
  const at = formatIstTime(start);
  if (when === 'EVENING') {
    return {
      title: `${label} tomorrow: ${exam.title}`,
      message: `Starts tomorrow at ${at}. Kal ${at} baje test hai, aaj jaldi so jaana.`,
    };
  }
  return {
    title: `${label} today: ${exam.title}`,
    message: `Starts today at ${at}. Aaj ${at} baje test hai. All the best!`,
  };
};

// Claim the reminder in the database; true only for the one caller that wins.
const FIELDS = { EVENING: 'eveningSentAt', MORNING: 'morningSentAt', ADMIN: 'adminWarnedAt' };
const claim = async (Exam, exam, when, now) => {
  const start = new Date(exam.settings.startTime);
  // A moved test starts its reminders afresh.
  await Exam.updateOne(
    { _id: exam._id, 'reminders.startTime': { $ne: start } },
    { $set: { reminders: { startTime: start } } },
  );
  const field = `reminders.${FIELDS[when]}`;
  const res = await Exam.updateOne(
    { _id: exam._id, 'reminders.startTime': start, [field]: { $exists: false } },
    { $set: { [field]: new Date(now) } },
  );
  return res.modifiedCount === 1;
};

const runOnce = async ({ io, now = Date.now() } = {}) => {
  const Exam = require('./exam.model');
  const Batch = require('../batches/batches.model');
  const NotificationService = require('../notifications/notifications.service');

  const exams = await Exam.find({
    status: 'PUBLISHED',
    'settings.startTime': { $gt: new Date(now), $lt: new Date(now + 2 * DAY) },
  }).select('title institute assignedBatches settings.startTime reminders').lean();

  let sent = 0;
  for (const exam of exams) {
    const when = dueReminder(exam, now);
    if (!when) continue;
    if (!(await claim(Exam, exam, when, now))) continue;
    const batches = await Batch.find({ _id: { $in: exam.assignedBatches || [] } }).select('students').lean();
    const userIds = [...new Set(batches.flatMap((b) => (b.students || []).map(String)))];
    if (!userIds.length) continue;
    const { title, message } = reminderText(exam, when);
    await NotificationService.createForUsers({
      instituteId: exam.institute,
      userIds,
      title,
      message,
      type: 'ALERT', // push data type comes from metadata.type
      metadata: { examId: String(exam._id), when, type: 'EXAM_REMINDER' },
      io,
    });
    sent += userIds.length;
    console.info(`[reminders] ${when} reminder for "${exam.title}" to ${userIds.length} student(s)`);
  }
  return sent;
};

const formatIstDate = (ms) => new Date(ms).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' });

const adminWarningText = (warnings) => ({
  title: warnings.length === 1 ? `Exam not ready: ${warnings[0].exam.title}` : `${warnings.length} exams opening soon are not ready`,
  message: warnings.map(({ exam, problems }) => {
    const start = new Date(exam.settings.startTime).getTime();
    return `${exam.title} (opens ${formatIstDate(start)}, ${formatIstTime(start)}): ${problems.join('; ')}.`;
  }).join(' '),
});

// Tell the admins once about each exam that opens within 48 hours and has no
// questions, broken questions or no batch.
const warnAdmins = async ({ io, now = Date.now() } = {}) => {
  const Exam = require('./exam.model');
  const User = require('../users/users.model');
  const { ROLES } = require('../../config/constants');
  const NotificationService = require('../notifications/notifications.service');
  const { WARN_BEFORE_MS, findExamWarnings } = require('./exam-readiness');

  const found = await findExamWarnings({
    now,
    openPictures: true,
    filter: {
      'settings.startTime': { $gt: new Date(now), $lte: new Date(now + WARN_BEFORE_MS) },
      // Just created: the admin is most likely still adding the questions.
      createdAt: { $lt: new Date(now - HOUR) },
    },
  });
  const byInstitute = new Map();
  for (const warning of found) {
    const { exam } = warning;
    const sameStart = new Date(exam.reminders?.startTime || 0).getTime() === new Date(exam.settings.startTime).getTime();
    if (sameStart && exam.reminders?.adminWarnedAt) continue;
    if (!(await claim(Exam, exam, 'ADMIN', now))) continue;
    const key = String(exam.institute);
    byInstitute.set(key, [...(byInstitute.get(key) || []), warning]);
  }
  for (const [instituteId, warnings] of byInstitute) {
    const admins = await User.find({ instituteId, role: ROLES.ADMIN, isActive: { $ne: false } }).select('_id').lean();
    if (!admins.length) continue;
    await NotificationService.createForUsers({
      instituteId,
      userIds: admins.map((a) => a._id),
      ...adminWarningText(warnings),
      type: 'ALERT',
      metadata: { type: 'EXAM_NOT_READY', examIds: warnings.map((w) => String(w.exam._id)) },
      io,
    });
    console.info(`[reminders] told ${admins.length} admin(s) about ${warnings.length} exam(s) that are not ready`);
  }
  return found.length;
};

let timer = null;
const start = ({ io } = {}) => {
  if (timer || String(process.env.EXAM_REMINDERS || '').toLowerCase() === 'off') return;
  let adminsAt = 0;
  const tick = async () => {
    await runOnce({ io }).catch((e) => console.error('[reminders] failed:', e.message));
    // Opens every picture of the coming exams, so once an hour is enough.
    if (Date.now() - adminsAt < HOUR) return;
    adminsAt = Date.now();
    await warnAdmins({ io }).catch((e) => console.error('[reminders] admin warning failed:', e.message));
  };
  timer = setInterval(tick, CHECK_EVERY_MS);
  timer.unref?.();
  setTimeout(tick, 30 * 1000).unref?.();
};

module.exports = { reminderSchedule, dueReminder, reminderText, adminWarningText, runOnce, warnAdmins, start, isReminderKind };
