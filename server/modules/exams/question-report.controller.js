const mongoose = require('mongoose');
const Exam = require('./exam.model');
const ExamQuestion = require('./exam-question.model');
const ExamSubmission = require('./exam-submission.model');
const QuestionReport = require('./question-report.model');
const { WITH_REPLACED } = require('./paper-as-taken');
const { inlineQuestionImages } = require('./exam.controller');

const { REASONS } = QuestionReport;
const isId = (v) => typeof v === 'string' && /^[0-9a-f]{24}$/i.test(v);
const fail = (res, error) => res.status(500).json({ success: false, message: error.message });

// Student: report one question of a test they have submitted.
exports.reportQuestion = async (req, res) => {
  try {
    const { id, questionId } = req.params;
    const reason = String(req.body?.reason || '');
    const note = String(req.body?.note || '').trim().slice(0, 500);
    if (!isId(id) || !isId(questionId)) return res.status(400).json({ success: false, message: 'Question not found' });
    if (!REASONS.includes(reason)) return res.status(400).json({ success: false, message: 'Please choose what is wrong' });
    if (reason === 'OTHER' && !note) return res.status(400).json({ success: false, message: 'Please write what is wrong' });

    const [submission, question, exam] = await Promise.all([
      ExamSubmission.findOne({ exam: id, student: req.user.userId, status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED', 'EVALUATED'] } }).select('_id').lean(),
      ExamQuestion.findOne({ _id: questionId, exam: id, ...WITH_REPLACED }).select('_id').lean(),
      Exam.findById(id).select('institute').lean(),
    ]);
    if (!submission) return res.status(403).json({ success: false, message: 'You can report a question after you submit the test' });
    if (!question || !exam) return res.status(404).json({ success: false, message: 'Question not found' });

    await QuestionReport.updateOne(
      { question: questionId, student: req.user.userId },
      { $set: { institute: exam.institute, exam: id, reason, note, status: 'OPEN' }, $unset: { closedBy: 1, closedAt: 1 } },
      { upsert: true },
    );
    res.status(200).json({ success: true, message: 'Report sent' });
  } catch (error) {
    fail(res, error);
  }
};

// Student: which questions of this test they have reported.
exports.getMyReports = async (req, res) => {
  try {
    if (!isId(req.params.id)) return res.status(200).json({ success: true, data: [] });
    const rows = await QuestionReport.find({ exam: req.params.id, student: req.user.userId }).select('question').lean();
    res.status(200).json({ success: true, data: rows.map((r) => String(r.question)) });
  } catch (error) {
    fail(res, error);
  }
};

// Admin: reported questions, one entry per question, the most reported first.
exports.listReports = async (req, res) => {
  try {
    const status = req.query.status === 'CLOSED' ? 'CLOSED' : 'OPEN';
    const reports = await QuestionReport.find({ institute: req.user.instituteId, status })
      .populate('student', 'firstName lastName').sort({ updatedAt: -1 }).limit(1000).lean();
    const examIds = [...new Set(reports.map((r) => String(r.exam)))];
    const [exams, questions, order] = await Promise.all([
      Exam.find({ _id: { $in: examIds } }).select('title').lean(),
      ExamQuestion.find({ _id: { $in: reports.map((r) => r.question) }, ...WITH_REPLACED })
        .select('questionText questionImageUrl options correctAnswerText type isDeleted').lean(),
      // The number shown on the exam's edit page.
      ExamQuestion.find({ exam: { $in: examIds } }).select('exam').sort({ order: 1 }).lean(),
    ]);
    const titles = new Map(exams.map((e) => [String(e._id), e.title]));
    const questionOf = new Map(questions.map((q) => [String(q._id), q]));
    const numberOf = new Map();
    const seen = new Map();
    order.forEach((q) => {
      const n = (seen.get(String(q.exam)) || 0) + 1;
      seen.set(String(q.exam), n);
      numberOf.set(String(q._id), n);
    });

    const groups = new Map();
    reports.forEach((r) => {
      const key = String(r.question);
      if (!groups.has(key)) {
        const q = questionOf.get(key);
        groups.set(key, {
          questionId: key,
          examId: String(r.exam),
          examTitle: titles.get(String(r.exam)) || 'Deleted exam',
          number: numberOf.get(key) || null, // null: replaced by a later upload
          questionText: q ? inlineQuestionImages({ ...q }).questionText : '',
          options: (q?.options || []).map((o) => ({ text: o.text, imageUrl: o.imageUrl, isCorrect: o.isCorrect === true })),
          correctAnswerText: q?.correctAnswerText || '',
          lastReportedAt: r.updatedAt,
          reports: [],
        });
      }
      groups.get(key).reports.push({
        reason: r.reason,
        note: r.note,
        studentName: [r.student?.firstName, r.student?.lastName].filter(Boolean).join(' ') || 'Student',
        at: r.updatedAt,
      });
    });
    const data = [...groups.values()].sort((a, b) => b.reports.length - a.reports.length || new Date(b.lastReportedAt) - new Date(a.lastReportedAt));
    res.status(200).json({ success: true, data });
  } catch (error) {
    fail(res, error);
  }
};

// Admin: close (or open again) every report of one question.
exports.setReportStatus = async (req, res) => {
  try {
    const { questionId } = req.params;
    const { status } = req.body || {};
    if (!isId(questionId) || !['OPEN', 'CLOSED'].includes(status)) return res.status(400).json({ success: false, message: 'Invalid request' });
    const change = status === 'CLOSED'
      ? { $set: { status, closedBy: new mongoose.Types.ObjectId(String(req.user.userId)), closedAt: new Date() } }
      : { $set: { status }, $unset: { closedBy: 1, closedAt: 1 } };
    const r = await QuestionReport.updateMany({ question: questionId, institute: req.user.instituteId }, change);
    if (!r.matchedCount) return res.status(404).json({ success: false, message: 'Report not found' });
    res.status(200).json({ success: true });
  } catch (error) {
    fail(res, error);
  }
};
