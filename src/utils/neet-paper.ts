// Same rule as the server's isNeetPaper (server/modules/exams/jee-percentile.js):
// the title decides when it names an exam, otherwise the courses it is given to.
export function isNeetPaper(title: string, targetExams: string[] = []) {
  if (/\bjee\b/i.test(title || '')) return false;
  if (/\bneet\b/i.test(title || '')) return true;
  return targetExams.length > 0 && targetExams.every((t) => /^neet\b/i.test(String(t || '').trim()));
}
