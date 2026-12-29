const express = require('express');
const router = express.Router();
const ExamController = require('./exam.controller');
const QuestionReports = require('./question-report.controller');
const authMiddleware = require('../../middlewares/auth.middleware');
const { requireRole } = require('../../middlewares/rbac.middleware');
const { ROLES } = require('../../config/constants');
const upload = require('../../middlewares/upload.middleware');
const uploadMemory = require('../../middlewares/uploadMemory.middleware');
const { checkExamAccess } = require('../../middlewares/contentAccess.middleware');

router.use(authMiddleware);

// --- Admin/Teacher Routes ---

// Create Exam
router.post(
  '/',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  ExamController.createExam
);

// Get All Exams (with filters)
router.get(
  '/',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  ExamController.getExams
);

// Update Exam
router.put(
  '/:id',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  ExamController.updateExam
);

// Archive / unarchive an exam ({ archived: true|false }) — admins only
router.patch(
  '/:id/archive',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS]),
  ExamController.archiveExam
);

// Delete an exam with no attempts (409 otherwise: archive it instead) — admins only
router.delete(
  '/:id',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS]),
  ExamController.deleteExam
);

// Questions students reported ("Report this question")
router.get('/question-reports', requireRole([ROLES.ADMIN]), QuestionReports.listReports);
router.patch('/question-reports/:questionId', requireRole([ROLES.ADMIN]), QuestionReports.setReportStatus);
router.get('/:id/my-question-reports', requireRole([ROLES.STUDENT]), QuestionReports.getMyReports);
router.post('/:id/questions/:questionId/report', requireRole([ROLES.STUDENT]), QuestionReports.reportQuestion);

// Published exams with no questions, broken questions or no batch
router.get(
  '/warnings',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS]),
  ExamController.getExamWarnings
);

// Upload summary: question counts and broken questions (4 options / 1 answer, whole-number integers)
router.get(
  '/:id/question-check',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  ExamController.getQuestionCheck
);

// Re-run Expected JEE Main percentiles for every paper (System Settings)
router.post(
  '/jee-percentile/recalculate-all',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS]),
  ExamController.recalculateAllJeePercentiles
);

// The same for NEET papers only (System Settings, NEET box)
router.post(
  '/neet-percentile/recalculate-all',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS]),
  ExamController.recalculateAllNeetPercentiles
);

// Re-run Expected JEE Main percentiles after the paper level / table changed
router.post(
  '/:id/recalculate-jee-percentile',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  ExamController.recalculateJeePercentiles
);

// Parse Word Document for Questions
// using 'memory' storage for the multer upload so we can pass the buffer to mammoth
const multer = require('multer');
const memoryUpload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB limit
});

router.post(
  '/parse-word',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  memoryUpload.single('file'),
  ExamController.parseWordFile
);

// Add Questions to Exam
router.post(
  '/:id/questions',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  ExamController.addQuestions
);

// Update one question in place (keeps its id and option ids)
router.put(
  '/:id/questions/:questionId',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  ExamController.updateQuestion
);

// Get Exam Details (Admin)
router.get(
  '/:id',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  ExamController.getExamDetails
);

// Live Proctoring/Monitoring (Admin)
router.get(
  '/:id/live-monitor',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  ExamController.getLiveMonitoringData
);

// Get All Submissions for an Exam (Admin)
router.get(
  '/:id/submissions',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  ExamController.getExamSubmissions
);

// Export Exam Submissions to CSV (Admin)
router.get(
  '/:id/submissions/export',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  ExamController.exportExamSubmissions
);

// Get Snapshots for a Submission (Admin)
router.get(
  '/submissions/:submissionId/snapshots',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  ExamController.getSubmissionSnapshots
);


// --- Student Routes ---
// No plan check here: students without the test series still get the FREE
// tests (getStudentExams only adds batch tests when the plan includes them).
router.get(
  '/student/my-exams',
  requireRole([ROLES.STUDENT]),
  ExamController.getStudentExams
);

// Student Home: free tests (no course/batch needed), Next test card, crash resume
const StudentTests = require('./student-tests.controller');
router.get('/student/free-tests', requireRole([ROLES.STUDENT]), StudentTests.getFreeTests);
router.get('/student/next-test', requireRole([ROLES.STUDENT]), StudentTests.getNextTest);
router.get('/student/in-progress', requireRole([ROLES.STUDENT]), StudentTests.getInProgressAttempt);

router.get(
  '/:id/analysis',
  requireRole([ROLES.STUDENT]),
  checkExamAccess,
  ExamController.getExamAnalysis
);

router.get(
  '/:id/rules',
  requireRole([ROLES.STUDENT]),
  checkExamAccess,
  ExamController.getExamRules
);

router.post(
  '/:id/start',
  requireRole([ROLES.STUDENT]),
  checkExamAccess,
  ExamController.startExam
);

router.post(
  '/:id/save-answer',
  requireRole([ROLES.STUDENT]),
  checkExamAccess,
  ExamController.saveAnswer
);

// Needs to handle multipart/form-data for image buffer/file
router.post(
  '/:id/snapshot',
  requireRole([ROLES.STUDENT]),
  checkExamAccess,
  uploadMemory.single('snapshot'),
  ExamController.uploadSnapshot
);

router.post(
  '/:id/submit',
  requireRole([ROLES.STUDENT]),
  checkExamAccess,
  ExamController.submitExam
);

// --- Parent Routes ---
router.get(
  '/parent/children-exams',
  requireRole([ROLES.PARENT]),
  ExamController.getParentChildrenExams
);

router.get(
  '/parent/children-exams/:id/analysis/:childId',
  requireRole([ROLES.PARENT]),
  ExamController.getParentExamAnalysis
);

// Get submission analysis for Admin
router.get(
  '/submissions/:submissionId/analysis',
  requireRole([ROLES.SUPER_ADMIN, ROLES.ADMIN_ACADOPS, ROLES.TEACHER]),
  ExamController.getAdminExamAnalysis
);

module.exports = router;
