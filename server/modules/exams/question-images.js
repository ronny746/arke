// Do the pictures in a paper actually open? Used with question-check.js, so
// "No problems found" is not shown for a paper whose pictures are broken.
// Only our own storage hosts are contacted (the links come from admin input).
const { allowedHosts } = require('../media-img/low-data');
const { checkQuestions, issueFor } = require('./question-check');

const TIMEOUT_MS = 5000;
const PARALLEL = 20;

const imagesOf = (q) => {
  const options = Array.isArray(q?.options) ? q.options : [];
  const urls = [q?.questionImageUrl, ...options.map((o) => o?.imageUrl)];
  [q?.questionText, q?.explanation, ...options.map((o) => o?.text)].forEach((html) => {
    for (const m of String(html || '').matchAll(/<img\b[^>]*?\bsrc\s*=\s*(["'])(.*?)\1/gi)) urls.push(m[2].replace(/&amp;/g, '&'));
  });
  const hosts = allowedHosts();
  return [...new Set(urls.map((u) => String(u || '').trim()).filter((u) => {
    try {
      const url = new URL(u);
      return url.protocol === 'https:' && hosts.has(url.hostname.toLowerCase());
    } catch {
      return false;
    }
  }))];
};

const opens = async (url, fetchImpl) => {
  try {
    const res = await fetchImpl(url, { method: 'HEAD', redirect: 'error', signal: AbortSignal.timeout(TIMEOUT_MS) });
    return res.ok;
  } catch {
    return false;
  }
};

// checkQuestions() plus one problem line per question with broken pictures.
const checkQuestionsWithImages = async (questions, fetchImpl = fetch) => {
  const list = Array.isArray(questions) ? questions : [];
  const result = checkQuestions(list);
  const perQuestion = list.map(imagesOf);
  const queue = [...new Set(perQuestion.flat())];
  const broken = new Set();
  await Promise.all(Array.from({ length: Math.min(PARALLEL, queue.length) }, async () => {
    while (queue.length) {
      const url = queue.shift();
      if (!await opens(url, fetchImpl)) broken.add(url);
    }
  }));
  if (!broken.size) return result;

  const issues = new Map(result.issues.map((i) => [i.number, i]));
  perQuestion.forEach((urls, i) => {
    const count = urls.filter((u) => broken.has(u)).length;
    if (!count) return;
    const problem = `${count} picture(s) do not open`;
    const known = issues.get(i + 1);
    if (known) known.problems.push(problem);
    else issues.set(i + 1, issueFor(list[i], i + 1, [problem]));
  });
  const sorted = [...issues.values()].sort((a, b) => a.number - b.number);
  return { ...result, issues: sorted, issueCount: sorted.length, ok: false };
};

module.exports = { checkQuestionsWithImages };
