const BatchModel = require('../modules/batches/batches.model');
const { errorResponse } = require('../common/responses');

/**
 * Middleware to check if the student has purchased a course that includes a specific feature.
 * @param {string} feature - e.g., 'liveClasses', 'studyMaterials', 'dpps', 'testSeries'
 */
// True when one of the student's batches belongs to a course with `feature`.
const hasFeatureAccess = async (userId, feature) => {
  const batches = await BatchModel.find({ students: userId }).populate('courseId', 'access');
  return batches.some((batch) => Boolean(batch.courseId?.access?.[feature]));
};

const checkAccess = (feature) => {
  return async (req, res, next) => {
    try {
      // Allow if not a student (teachers, admins, etc. bypass this check)
      if (req.user.role !== 'student' && req.user.role !== 'STUDENT') {
        return next();
      }

      const hasAccess = await hasFeatureAccess(req.user.userId, feature);

      if (!hasAccess) {
        const featureNames = {
          liveClasses: 'Live Classes',
          studyMaterials: 'Study Materials',
          dpps: 'DPPs',
          testSeries: 'Test Series'
        };
        const featureName = featureNames[feature] || feature;
        return errorResponse(res, `You do not have access to ${featureName} in your current plan.`, null, 403);
      }

      next();
    } catch (err) {
      console.error('Access Check Error:', err);
      return errorResponse(res, 'Internal Server Error during access check', null, 500);
    }
  };
};

// Individual tests can be marked FREE or PAID. FREE tests still require a
// logged-in student, but do not require course enrollment; PAID tests retain
// the existing enrollment/feature check.
const checkExamAccess = async (req, res, next) => {
  try {
    if (req.user.role !== 'student' && req.user.role !== 'STUDENT') return next();
    const Exam = require('../modules/exams/exam.model');
    const exam = await Exam.findById(req.params.id).select('accessMode');
    if (exam?.accessMode === 'FREE') return next();
    return checkAccess('testSeries')(req, res, next);
  } catch (err) {
    console.error('Exam Access Check Error:', err);
    return errorResponse(res, 'Internal Server Error during exam access check', null, 500);
  }
};

module.exports = {
  hasFeatureAccess,
  checkAccess,
  checkExamAccess
};
