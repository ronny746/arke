// "Class 11 + 12 (both)" on the exam pages: NEET and JEE papers use both years.
export const BOTH_CLASSES = 'class-11-12';

const idOf = (value: any): string => String((value && typeof value === 'object' ? value._id : value) || '');

/** The real classes behind the choice: Class 11 and 12 for "both", else the one picked. */
export function chosenClasses(selectedId: string, classes: any[]): any[] {
  if (selectedId !== BOTH_CLASSES) return classes.filter((c) => c._id === selectedId);
  return classes.filter((c) => /\b1[12]\b/.test(c.name || ''));
}

/** Both years must exist, or the choice makes no sense. */
export function hasBothClasses(classes: any[]): boolean {
  return ['11', '12'].every((n) => classes.some((c) => new RegExp(`\\b${n}\\b`).test(c.name || '')));
}

/** Does something with { class, className } belong to one of these classes? */
export function inClasses(item: any, chosen: any[]): boolean {
  const id = idOf(item?.class);
  const name = String(item?.className || '').toLowerCase();
  return chosen.some((c) => (id && id === c._id) || (name && name === String(c.name).toLowerCase()));
}

/**
 * Class 11 Physics and Class 12 Physics become one "Physics". Each chapter
 * keeps its real subject id (needed to load its questions) and shows its class.
 */
export function mergeSubjects(subjects: any[]): any[] {
  const byName = new Map<string, any>();
  const inOrder = [...subjects].sort((a, b) => String(a.className || '').localeCompare(String(b.className || ''), undefined, { numeric: true }));
  for (const s of inOrder) {
    const key = String(s.name || '').trim().toLowerCase();
    if (!byName.has(key)) byName.set(key, { _id: `both:${key}`, name: s.name, count: 0, chapters: [] });
    const merged = byName.get(key);
    merged.count += s.count || 0;
    merged.chapters.push(...Object.values(s.chapters || {}).map((c: any) => ({ ...c, subjectId: s._id, className: s.className })));
  }
  return [...byName.values()];
}
