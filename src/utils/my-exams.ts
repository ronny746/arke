// Sorting and filtering for the student's My Exams page.
export type ExamTab = 'todo' | 'upcoming' | 'done' | 'missed';

const DONE = ['SUBMITTED', 'AUTO_SUBMITTED', 'EVALUATED'];
const time = (d: any) => new Date(d || 0).getTime() || 0;

export const isDone = (exam: any) => DONE.includes(exam.submissionStatus);

/** Which tab a test belongs to right now. */
export function tabOf(exam: any, now = Date.now()): ExamTab {
  if (isDone(exam)) return 'done';
  if (time(exam.settings?.startTime) > now) return 'upcoming';
  if (time(exam.settings?.endTime) < now) return 'missed';
  return 'todo';
}

/** The tests of one tab, the one to open first on top. */
export function sortForTab(exams: any[], tab: ExamTab): any[] {
  const start = (e: any) => time(e.settings?.startTime);
  const end = (e: any) => time(e.settings?.endTime);
  const running = (e: any) => (e.submissionStatus === 'IN_PROGRESS' ? 0 : 1);
  const order: Record<ExamTab, (a: any, b: any) => number> = {
    // Started ones first, then the ones that close soonest, then the newest.
    todo: (a, b) => running(a) - running(b) || end(a) - end(b) || start(b) - start(a),
    upcoming: (a, b) => start(a) - start(b),
    done: (a, b) => time(b.submittedAt) - time(a.submittedAt),
    missed: (a, b) => end(b) - end(a),
  };
  return [...exams].sort(order[tab]);
}

export type ExamFilters = { search: string; series: string; subject: string; kind: string };
export const NO_FILTERS: ExamFilters = { search: '', series: '', subject: '', kind: '' };

export function matchesFilters(exam: any, f: ExamFilters): boolean {
  const title = String(exam.title || '').toLowerCase();
  // Every word typed must be in the title, in any order.
  if (!f.search.toLowerCase().split(/\s+/).filter(Boolean).every((word) => title.includes(word))) return false;
  if (f.series === 'FREE' ? exam.accessMode !== 'FREE' : f.series && !(exam.series || []).includes(f.series)) return false;
  // A test of all subjects is not a "Physics" test.
  if (f.subject && !(exam.subjects?.length === 1 && exam.subjects[0] === f.subject)) return false;
  return !f.kind || exam.kind === f.kind;
}

/** The different values in a list, for a filter's choices. */
export const choices = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));
