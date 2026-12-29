// Expected NEET percentile and rank. NOT a rank among our students: the score
// is mapped onto the real NEET UG 2026 marks-vs-percentile curve, adjusted for
// how tough the paper is (level 1 = much easier .. 5 = much tougher).
//
//   p = scored / full marks
//   J = 720 * p^g   (p > 0)      J = 720 * p   (p <= 0, negative marking)
//   P = straight line between the two nearest table rows around J
//   percentile = P with 2 decimals, at most 99.99 below full marks
//   rank = (100 - P) / 100 * candidates, from P BEFORE rounding
//
// Different from jee-percentile.js on purpose: scale, rounding and rank.

const NEET_FULL_MARKS = 720;
const LEVELS = [1, 2, 3, 4, 5];

// NEET UG 2026 result, 16 July 2026. Rows are [marks, percentile], lowest first.
const DEFAULT_TABLE = Object.freeze([
  [-180, 0], [-20, 0.4], [0, 1.2], [25, 2.8], [50, 5.5], [75, 10.2], [100, 16.5], [125, 24],
  [150, 31.9], [177, 40], [194, 45], [213, 50], [250, 60], [300, 71], [350, 79.5], [400, 86],
  [450, 91.2], [500, 95.46], [525, 97], [550, 98.2], [575, 99.03], [600, 99.492], [625, 99.8],
  [650, 99.925], [670, 99.977], [690, 99.9931], [700, 99.999], [715, 99.9999], [720, 100],
].map(Object.freeze));
const DEFAULT_G_VALUES = Object.freeze({ 1: 1.5, 2: 1.25, 3: 1.0, 4: 0.85, 5: 0.7 });
const DEFAULT_CANDIDATES = 1999895;

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

// What is wrong with a table, or null. Used when the admin saves it and again
// when it is read, so a bad table is never saved and never used.
const tableProblem = (table) => {
  if (!Array.isArray(table) || table.length < 2) return 'Add at least two rows.';
  if (!table.every((r) => Array.isArray(r) && r.length === 2 && r.every(isNum))) return 'Every row needs marks and a percentile.';
  const rows = [...table].sort((a, b) => a[0] - b[0]);
  if (rows.some(([m]) => m < -NEET_FULL_MARKS || m > NEET_FULL_MARKS)) return 'Marks must be between -720 and 720.';
  if (rows.some(([, p]) => p < 0 || p > 100)) return 'Percentile must be between 0 and 100.';
  if (rows.some((r, i) => i > 0 && r[0] === rows[i - 1][0])) return 'Each marks value can appear only once.';
  if (rows.some((r, i) => i > 0 && r[1] < rows[i - 1][1])) return 'A higher mark cannot have a lower percentile.';
  const [topMarks, topPercentile] = rows[rows.length - 1];
  if (topMarks !== NEET_FULL_MARKS || topPercentile !== 100) return 'The highest row must be 720 marks = 100 percentile.';
  return null;
};

// Settings saved by the admin (SystemConfig.neetPercentileConfig). Any part
// that is missing or broken falls back to the default.
const resolveNeetConfig = (config) => {
  const g = { ...DEFAULT_G_VALUES };
  LEVELS.forEach((lvl) => {
    const v = config?.gValues?.[lvl];
    if (isNum(v) && v > 0 && v <= 5) g[lvl] = v;
  });
  const candidates = config?.candidates;
  return {
    table: tableProblem(config?.table) ? DEFAULT_TABLE : [...config.table].sort((a, b) => a[0] - b[0]),
    gValues: g,
    candidates: Number.isInteger(candidates) && candidates > 0 ? candidates : DEFAULT_CANDIDATES,
  };
};

// The level saved on the exam (the same field as JEE papers), else chapter
// tests 2, part and full tests 3. "High-Weightage Chapters" in the name of a
// full test does not make it a chapter test.
const resolveNeetLevel = (exam) => {
  const lvl = Number(exam?.jeeLevel);
  if (LEVELS.includes(lvl)) return lvl;
  return /\bchapter\b/i.test(String(exam?.title || '')) ? 2 : 3;
};

/**
 * @param {object} args
 * @param {number} args.score       marks scored (may be negative)
 * @param {number} args.totalMarks  full marks of the paper
 * @param {number} [args.level]     1..5, default 3
 * @param {object} [args.config]    settings; checked by resolveNeetConfig
 * @returns {{percentile:number, rank:number}|null} null when it can't be worked out
 */
const expectedNeet = ({ score, totalMarks, level = 3, config } = {}) => {
  if (!isNum(score) || !isNum(totalMarks) || totalMarks <= 0) return null;
  if (score >= totalMarks) return { percentile: 100, rank: 1 };

  const { table, gValues, candidates } = resolveNeetConfig(config);
  const p = score / totalMarks;
  const j = NEET_FULL_MARKS * (p > 0 ? Math.pow(p, gValues[LEVELS.includes(level) ? level : 3]) : p);

  let P = table[0][1];
  if (j > table[0][0]) {
    let i = 0;
    while (i < table.length - 2 && j >= table[i + 1][0]) i++;
    const [m1, p1] = table[i];
    const [m2, p2] = table[i + 1];
    P = p1 + ((p2 - p1) * (j - m1)) / (m2 - m1);
  }
  return {
    percentile: Math.min(99.99, Math.round((P + 1e-9) * 100) / 100),
    // Rank 1 is only for full marks, so everyone below starts at 2.
    rank: Math.max(2, Math.round(((100 - P) / 100) * candidates)),
  };
};

module.exports = {
  DEFAULT_TABLE,
  DEFAULT_G_VALUES,
  DEFAULT_CANDIDATES,
  tableProblem,
  resolveNeetConfig,
  resolveNeetLevel,
  expectedNeet,
};
