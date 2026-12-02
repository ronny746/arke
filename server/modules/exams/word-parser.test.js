const test = require('node:test');
const assert = require('node:assert/strict');
const { parseQuestionsFromHtml } = require('./word-parser');

const html = (...lines) => lines.map((l) => `<p>${l}</p>`).join('');

test('a plain MCQ: 4 options, answer and solution', () => {
  const [q] = parseQuestionsFromHtml(html(
    '[Q] What is 2+2?', '(A) 3', '(B) 4', '(C) 5', '(D) 6', 'Ans: B', '[Sol] Because 2+2 = 4.',
  ));
  assert.equal(q.type, 'MCQ');
  assert.deepEqual(q.options.map((o) => o.text), ['3', '4', '5', '6']);
  assert.deepEqual(q.options.map((o) => o.isCorrect), [false, true, false, false]);
  assert.equal(q.explanation, 'Because 2+2 = 4.');
});

test('solution lines that start like options stay in the solution', () => {
  const [q, q2] = parseQuestionsFromHtml(html(
    '[Q] Pick one', '(A) one', '(B) two', '(C) three', '(D) four', 'Ans: C',
    '[Sol] Check each:', '(a) wrong because x', 'A. still the solution', 'b) also solution', '[C] is right',
    '[Q] Next', 'A. p', 'B. q', 'C. r', 'D. s', 'Ans: A',
  ));
  assert.equal(q.options.length, 4);
  assert.equal(q.options[2].isCorrect, true);
  assert.match(q.explanation, /\(a\) wrong because x/);
  assert.match(q.explanation, /A\. still the solution/);
  assert.match(q.explanation, /b\) also solution/);
  assert.match(q.explanation, /\[C\] is right/);
  assert.equal(q2.options.length, 4);
  assert.equal(q2.options[0].isCorrect, true);
});

test('lines after Ans (before Sol) are not options either', () => {
  const [q] = parseQuestionsFromHtml(html(
    '[Q] Q', '(A) 1', '(B) 2', '(C) 3', '(D) 4', 'Ans: D', '(a) note',
  ));
  assert.equal(q.options.length, 4);
});

test('"Answer is ..." inside a solution does not reset the answer', () => {
  const [q] = parseQuestionsFromHtml(html(
    '[Q] Q', '(A) 1', '(B) 2', '(C) 3', '(D) 4', 'Ans: B', '[Sol] Work it out.', 'Answer is clearly not A',
  ));
  assert.equal(q.correctAnswerText, 'B');
  assert.deepEqual(q.options.map((o) => o.isCorrect), [false, true, false, false]);
  assert.match(q.explanation, /Answer is clearly not A/);
});

test('Ans after the solution still works when no answer was set', () => {
  const [q] = parseQuestionsFromHtml(html(
    '[Q] Q', '(A) 1', '(B) 2', '(C) 3', '(D) 4', '[Sol] Because.', 'Ans: A',
  ));
  assert.equal(q.options[0].isCorrect, true);
});

test('single-correct MCQ stops at 4 options; E/F only for questions that have them', () => {
  const [q, q2] = parseQuestionsFromHtml(html(
    '[Q] Single', '(A) 1', '(B) 2', '(C) 3', '(D) 4', '(E) leftover line', 'Ans: B',
    '[Q] Five choices', '(A) 1', '(B) 2', '(C) 3', '(D) 4', '(E) 5', 'Ans: A, E',
  ));
  assert.equal(q.options.length, 4);
  assert.match(q.options[3].text, /leftover line/);
  assert.equal(q2.type, 'MULTIPLE_CORRECT');
  assert.equal(q2.options.length, 5);
  assert.deepEqual(q2.options.map((o) => o.isCorrect), [true, false, false, false, true]);
});

test('an out-of-sequence label after 4 options is not a new option', () => {
  const [q] = parseQuestionsFromHtml(html(
    '[Q] Q', '(A) 1', '(B) 2', '(C) 3', '(D) 4', '(a) more of D', 'Ans: D',
  ));
  assert.equal(q.options.length, 4);
  assert.match(q.options[3].text, /more of D/);
});

test('integer question without options', () => {
  const [q] = parseQuestionsFromHtml(html('[Q] How many?', 'Ans: 12', '[Sol] Count them.'));
  assert.equal(q.type, 'INTEGER');
  assert.equal(q.correctAnswerText, '12');
  assert.equal(q.options.length, 0);
});
