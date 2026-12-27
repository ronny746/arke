/**
 * Archives exams by exact title (case and outer spaces ignored), so they no
 * longer reach students. Attempts and results are kept; an admin can
 * unarchive from the Exams page.
 *
 * Usage (dry run first):
 *   node server/scripts/archive-exams-by-title.js --dry-run "Biology Balanced Assessment" "Comprehensive Assessment Test 2026"
 *   node server/scripts/archive-exams-by-title.js "Biology Balanced Assessment" "Comprehensive Assessment Test 2026"
 *
 * Uses MONGODB_URI / MONGO_URI from .env (or .env.staging with NODE_ENV=staging).
 */
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const parseArgs = (argv) => {
  const dryRun = argv.includes('--dry-run');
  const titles = [...new Set(argv.filter((a) => a !== '--dry-run').map((t) => t.trim()).filter(Boolean))];
  return { dryRun, titles };
};

const titleFilter = (title) => ({
  title: { $regex: `^\\s*${escapeRegex(title)}\\s*$`, $options: 'i' },
  isDeleted: { $ne: true }, // soft-deleted exams (softDeletePlugin) are left alone
});

const main = async () => {
  const { dryRun, titles } = parseArgs(process.argv.slice(2));
  if (!titles.length) {
    console.error('Usage: node server/scripts/archive-exams-by-title.js [--dry-run] "Title 1" "Title 2" ...');
    process.exit(1);
  }

  const mongoose = require('mongoose');
  const env = require('../config/env');
  await mongoose.connect(env.MONGO_URI, { family: 4, serverSelectionTimeoutMS: 8000 });
  const Exam = require('../modules/exams/exam.model');
  const ExamSubmission = require('../modules/exams/exam-submission.model');

  let toArchive = 0;
  let archived = 0;
  try {
    for (const title of titles) {
      const exams = await Exam.find(titleFilter(title)).select('_id title status institute').lean();
      if (!exams.length) {
        console.log(`NOT FOUND  "${title}"`);
        continue;
      }
      for (const exam of exams) {
        const attempts = await ExamSubmission.countDocuments({ exam: exam._id });
        const line = `"${exam.title}" (${exam._id}, institute ${exam.institute}, ${attempts} attempts)`;
        if (exam.status === 'ARCHIVED') {
          console.log(`ALREADY    ${line}`);
          continue;
        }
        toArchive++;
        if (dryRun) {
          console.log(`WOULD ARCHIVE ${line} [status ${exam.status}]`);
        } else {
          await Exam.updateOne({ _id: exam._id }, { $set: { status: 'ARCHIVED' } });
          archived++;
          console.log(`ARCHIVED   ${line} [was ${exam.status}]`);
        }
      }
    }
    console.log(dryRun ? `Dry run: ${toArchive} exam(s) would be archived.` : `Done: ${archived} exam(s) archived.`);
  } finally {
    await mongoose.disconnect();
  }
};

if (require.main === module) {
  main().catch((e) => {
    console.error(e.message);
    process.exit(1);
  });
}

module.exports = { parseArgs, titleFilter, escapeRegex };
