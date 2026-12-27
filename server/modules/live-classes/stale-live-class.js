// A class the teacher never ended stays ONGOING in the database, and students
// kept seeing "Live class now" for weeks. Students and parents stop seeing it
// 2 hours after the class should have finished.
const GRACE_MINUTES = 120;
const MIN_CLASS_MINUTES = 60;

const minutesOf = (time) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(time || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

const isStaleLiveClass = (liveClass, now = Date.now()) => {
  if (liveClass?.status !== 'ONGOING') return false;
  const startedAt = new Date(liveClass.createdAt).getTime();
  if (!Number.isFinite(startedAt)) return false;
  const start = minutesOf(liveClass.classScheduleId?.startTime);
  const end = minutesOf(liveClass.classScheduleId?.endTime);
  const planned = start === null || end === null ? 0 : (end - start + 1440) % 1440;
  return now > startedAt + (Math.max(planned, MIN_CLASS_MINUTES) + GRACE_MINUTES) * 60 * 1000;
};

module.exports = { isStaleLiveClass };
