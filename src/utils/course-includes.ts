// What a course really gives, from the switches the admin set on it. Pages that
// sell a course use this, so they never promise something that is switched off.
type Access = { liveClasses?: boolean; studyMaterials?: boolean; dpps?: boolean; testSeries?: boolean } | null | undefined;

export type CourseInclude = { key: 'live' | 'recorded' | 'doubts' | 'notes' | 'dpps' | 'tests' | 'analysis'; title: string; desc: string };

export function courseIncludes(access: Access): CourseInclude[] {
  // A switch that was never set counts as on, like the course model's defaults.
  const on = (flag?: boolean) => flag !== false;
  const list: CourseInclude[] = [];
  if (on(access?.liveClasses)) {
    list.push(
      { key: 'live', title: 'Live Classes', desc: 'Live lectures where you can ask questions' },
      { key: 'recorded', title: 'Class Recordings', desc: 'Watch recorded classes again for revision' },
      { key: 'doubts', title: 'Doubt Support', desc: 'Ask the teachers of your batch' },
    );
  }
  if (on(access?.studyMaterials)) list.push({ key: 'notes', title: 'Study Material', desc: 'Notes and files for your course' });
  if (on(access?.dpps)) list.push({ key: 'dpps', title: 'Daily Practice (DPPs)', desc: 'Practice questions with solutions' });
  if (on(access?.testSeries)) {
    list.push(
      { key: 'tests', title: 'Online Tests', desc: 'Computer-based tests in the exam pattern' },
      { key: 'analysis', title: 'Test Analysis', desc: 'Solutions and chapter-wise analysis after each test' },
    );
  }
  return list;
}

export function courseMode(access: Access): string {
  if (access?.liveClasses !== false) return 'Live & Recorded';
  if (access?.studyMaterials === false && access?.dpps === false) return 'Online tests';
  return 'Online';
}
