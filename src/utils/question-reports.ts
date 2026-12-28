// Same keys as REASONS in server/modules/exams/question-report.model.js.
export const REPORT_REASONS: Record<string, string> = {
  WRONG_ANSWER: 'The marked answer is wrong',
  PICTURE: 'The picture is missing or not clear',
  QUESTION_TEXT: 'The question or an option has a mistake',
  SOLUTION: 'The solution is wrong or not clear',
  OTHER: 'Something else',
};
