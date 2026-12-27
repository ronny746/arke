const cheerio = require('cheerio');

// Pure part of the Word upload: turns the HTML that mammoth made from the
// .docx into structured questions. Kept apart from mammoth/S3 so it can be
// tested with plain HTML (word-parser.test.js).
const OPTION_RE = /^(?:\[([A-F])\]|\(([A-F])\)|([A-F])[.)]\s+)/i;

// An option line is only taken while the question or its options are being
// read, never once the Ans/Sol marker of that question has started. After
// 4 options, E/F are taken only in sequence (a question that really has them).
const isOptionLine = (text, question, target, answerStarted) => {
  if (!question || answerStarted) return false;
  if (target !== 'QUESTION' && target !== 'OPTION') return false;
  const m = text.match(OPTION_RE);
  if (!m) return false;
  const label = (m[1] || m[2] || m[3]).toUpperCase();
  if (question.options.length >= 4) {
    return label === String.fromCharCode(65 + question.options.length);
  }
  return true;
};

const parseQuestionsFromHtml = (html) => {
  // Now parse the HTML with Cheerio
  const $ = cheerio.load(html);

  const questions = [];
  let currentQuestion = null;
  let currentClass = '';
  let currentSubject = 'General';
  let currentChapter = 'General';
  let currentTopic = 'General';
  let currentDifficulty = 'Medium';
  let currentParagraph = '';
  let currentAppendTarget = 'QUESTION'; // 'PARAGRAPH', 'QUESTION', 'OPTION', 'EXPLANATION'
  // Set once the Ans or Sol marker of the current question has been seen:
  // after that, a line like "(a) ..." or "B. ..." is solution text, not an option.
  let answerStarted = false;

  // A comprehensive state machine by iterating over all root elements in the generated HTML
  $('body').children().each((i, el) => {
    const text = $(el).text().trim();
    const preserveTags = ['table', 'ul', 'ol', 'img', 'pre', 'blockquote'];
    const htmlContent = preserveTags.includes(el.name) ? $.html(el) : ($(el).html() || '').trim();

    // Look for tags like [CLASS: name], [SUBJECT: name], CHAPTER: name, TOPIC: name, [Para], [Q], [A], [Ans], [Sol]
    if (text.match(/^\[?CLASS\s*:\s*([^\]]+)/i)) {
      currentClass = text.match(/^\[?CLASS\s*:\s*([^\]]+)/i)[1].trim();
      if (currentQuestion && currentQuestion.options.length === 0 && !currentQuestion.explanation) {
        currentQuestion.className = currentClass;
      }
    } else if (text.match(/^\[?SUBJECT\s*:\s*([^\]]+)/i)) {
      currentSubject = text.match(/^\[?SUBJECT\s*:\s*([^\]]+)/i)[1].trim();
      currentParagraph = ''; // Reset comprehension passage on subject change
      if (currentQuestion && currentQuestion.options.length === 0 && !currentQuestion.explanation) {
        currentQuestion.subjectName = currentSubject;
      }
    } else if (text.match(/^\[?CHAPTER\s*:\s*([^\]]+)/i)) {
      currentChapter = text.match(/^\[?CHAPTER\s*:\s*([^\]]+)/i)[1].trim();
      currentParagraph = ''; // Reset comprehension passage on chapter change
      if (currentQuestion && currentQuestion.options.length === 0 && !currentQuestion.explanation) {
        currentQuestion.chapterName = currentChapter;
      }
    } else if (text.match(/^\[?TOPIC\s*:\s*([^\]]+)/i)) {
      currentTopic = text.match(/^\[?TOPIC\s*:\s*([^\]]+)/i)[1].trim();
      if (currentQuestion && currentQuestion.options.length === 0 && !currentQuestion.explanation) {
        currentQuestion.topicName = currentTopic;
      }
    } else if (text.match(/^-{3,}$/)) {
      // Horizontal divider ends any active comprehension paragraph block
      currentParagraph = '';
    } else if (text.match(/^\[?DIFFICULTY\s*:\s*(Easy|Medium|Hard)\]?/i)) {
      const matched = text.match(/^\[?DIFFICULTY\s*:\s*(Easy|Medium|Hard)\]?/i)[1];
      currentDifficulty = matched.charAt(0).toUpperCase() + matched.slice(1).toLowerCase();
      if (currentQuestion && currentQuestion.options.length === 0 && !currentQuestion.explanation) {
        currentQuestion.difficulty = currentDifficulty;
      }
    } else if (text.match(/^\[?(?:Para|Paragraph|Comprehension)[.\s]*\]/i)) {
      // Start of a comprehension / paragraph block
      currentParagraph = htmlContent.replace(/^(?:\s*<[^>]+>)*\s*\[?(?:Para|Paragraph|Comprehension)[.\s]*\]\s*(?:<\/[^>]+>\s*)*\s*/i, '');
      currentAppendTarget = 'PARAGRAPH';
    } else if (text.startsWith('[Q]') || text.startsWith('Q ') || text.match(/^Q\d+[.:\s]*/i) || text.match(/^\[Question\]/i)) {
      if (currentQuestion) questions.push(currentQuestion);

      let qText = htmlContent.replace(/^(?:\s*<[^>]+>)*\s*(?:\[Q\]|\[Question\]|Q\s*|Q\d+[.:\s]*)\s*(?:<\/[^>]+>\s*)*\s*/i, '');
      if (currentParagraph) {
        const passageBox = `<div class="passage-box mb-3 p-3 bg-gray-50 border border-gray-200 rounded-lg text-gray-800"><strong class="text-xs font-bold uppercase tracking-wider text-primary-700 block mb-1">Comprehension Passage:</strong>${currentParagraph}</div>`;
        qText = passageBox + qText;
      }

      currentQuestion = {
        type: currentParagraph ? 'PARAGRAPH' : 'MCQ',
        className: currentClass,
        subjectName: currentSubject,
        chapterName: currentChapter,
        topicName: currentTopic,
        difficulty: currentDifficulty,
        paragraphText: currentParagraph || '',
        questionText: qText,
        options: [],
        correctAnswerText: '',
        explanation: '',
        marks: 4,
        negativeMarks: 1,
        order: questions.length + 1
      };
      currentAppendTarget = 'QUESTION';
      answerStarted = false;
    } else if (isOptionLine(text, currentQuestion, currentAppendTarget, answerStarted)) {
      const optMatch = text.match(OPTION_RE);
      const optionLabel = (optMatch[1] || optMatch[2] || optMatch[3]).toUpperCase();
      currentQuestion.options.push({
        label: optionLabel,
        text: htmlContent.replace(/^(?:\s*<[^>]+>)*\s*(?:\[[A-F]\]|\([A-F]\)|[A-F][.)]\s*)\s*(?:<\/[^>]+>\s*)*\s*/i, ''),
        isCorrect: false
      });
      currentAppendTarget = 'OPTION';
    } else if (currentQuestion && text.match(/^\[?Ans(?:wer)?\.?\s*\]?\s*[:\-]?/i)
      // "Answer is ..." inside a solution is solution text once the answer is set.
      && !(currentAppendTarget === 'EXPLANATION' && currentQuestion.correctAnswerText)) {
      answerStarted = true;
      const rawAns = text.replace(/^\[?Ans(?:wer)?\.?\s*\]?\s*[:\-]?\s*/i, '').trim();
      currentQuestion.correctAnswerText = rawAns;

      // If options were given, match option letters (e.g. A, or multiple: A, C, D)
      const letters = rawAns.toUpperCase().match(/[A-F]/g);
      if (currentQuestion.options.length > 0 && letters && letters.length > 0) {
        letters.forEach(letter => {
          const opt = currentQuestion.options.find(o => o.label === letter);
          if (opt) opt.isCorrect = true;
        });

        if (letters.length > 1) {
          currentQuestion.type = 'MULTIPLE_CORRECT';
        } else if (/^[A-D]$/.test(letters[0]) && currentQuestion.options.length > 4) {
          // Single-correct MCQs have 4 options: lines read as E/F belong to D.
          const extra = currentQuestion.options.splice(4);
          extra.forEach((o) => { currentQuestion.options[3].text += `<br/>${o.text}`; });
        }
      } else if (currentQuestion.options.length === 0) {
        // No options given: classify into Integer, Numerical, Fill in Blanks, or Subjective
        if (/^-?\d+$/.test(rawAns)) {
          currentQuestion.type = 'INTEGER';
        } else if (/^-?\d*\.?\d+$/.test(rawAns)) {
          currentQuestion.type = 'NUMERICAL';
        } else if (currentQuestion.questionText.includes('____') || /fill\s+in/i.test(currentQuestion.questionText)) {
          currentQuestion.type = 'FILL_BLANKS';
        } else {
          currentQuestion.type = 'SUBJECTIVE';
        }
      }
      currentAppendTarget = 'QUESTION'; // Reset back to question after Ans
    } else if (currentQuestion && text.match(/^\[?Sol(?:ution)?[.\s]*\]?\s*[:\-]?/i)) {
      answerStarted = true;
      currentQuestion.explanation = htmlContent.replace(/^(?:\s*<[^>]+>)*\s*\[?Sol(?:ution)?[.\s]*\]?\s*[:\-]?\s*(?:<\/[^>]+>\s*)*\s*/i, '');
      currentAppendTarget = 'EXPLANATION';
    } else if (htmlContent) {
      // Append content to current target
      if (currentAppendTarget === 'PARAGRAPH') {
        currentParagraph += `<br/>${htmlContent}`;
      } else if (currentAppendTarget === 'QUESTION' && currentQuestion) {
        currentQuestion.questionText += `<br/>${htmlContent}`;
      } else if (currentAppendTarget === 'OPTION' && currentQuestion && currentQuestion.options.length > 0) {
        currentQuestion.options[currentQuestion.options.length - 1].text += `<br/>${htmlContent}`;
      } else if (currentAppendTarget === 'EXPLANATION' && currentQuestion) {
        currentQuestion.explanation += `<br/>${htmlContent}`;
      }
    }
  });

  if (currentQuestion) {
    questions.push(currentQuestion);
  }

  // Refine question types based on content and structure
  for (const q of questions) {
    if (q.options.length === 2 && q.options.some(o => /^\s*true\s*$/i.test(o.text)) && q.options.some(o => /^\s*false\s*$/i.test(o.text))) {
      q.type = 'TRUE_FALSE';
    } else if (q.options.length > 0 && q.options.filter(o => o.isCorrect).length > 1) {
      q.type = 'MULTIPLE_CORRECT';
    } else if (/assertion/i.test(q.questionText) && /reason/i.test(q.questionText)) {
      q.type = 'ASSERTION_REASON';
    } else if (/match\s+column/i.test(q.questionText) || (/column\s+i/i.test(q.questionText) && /column\s+ii/i.test(q.questionText))) {
      q.type = 'MATCH_THE_COLUMN';
    } else if (/statement-i/i.test(q.questionText) || /statement\s+i/i.test(q.questionText)) {
      q.type = 'STATEMENT_BASED';
    } else if (q.options.length === 0) {
      if (/^-?\d+$/.test(q.correctAnswerText)) {
        q.type = 'INTEGER';
      } else if (/^-?\d*\.?\d+$/.test(q.correctAnswerText)) {
        q.type = 'NUMERICAL';
      } else if (q.questionText.includes('____') || /fill\s+in/i.test(q.questionText)) {
        q.type = 'FILL_BLANKS';
      } else {
        q.type = 'SUBJECTIVE';
      }
    }
  }

  // Clean up temporary labels from options before returning
  const cleanedQuestions = questions.map(q => {
    let defaultAns = q.correctAnswerText;
    if (!defaultAns && q.options && q.options.length > 0) {
      const correctLabels = q.options.filter(o => o.isCorrect).map(o => o.label);
      defaultAns = correctLabels.join(', ');
    }

    return {
      ...q,
      correctAnswerText: defaultAns || '',
      options: (q.options || []).map(o => ({
        text: o.text,
        isCorrect: o.isCorrect
      }))
    };
  });

  // Group by subject to ensure contiguous numbering when applicable
  const grouped = {};
  const subjectOrder = [];
  cleanedQuestions.forEach(q => {
    const sub = q.subjectName || 'General';
    if (!grouped[sub]) {
      grouped[sub] = [];
      subjectOrder.push(sub);
    }
    grouped[sub].push(q);
  });

  const finalQuestions = [];
  subjectOrder.forEach(sub => {
    finalQuestions.push(...grouped[sub]);
  });

  // Reassign order
  return finalQuestions.map((q, idx) => ({ ...q, order: idx + 1 }));
};

module.exports = { parseQuestionsFromHtml };
