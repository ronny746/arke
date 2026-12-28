const UserModel = require('../users/users.model');
const AttendanceModel = require('../attendance/attendance.model');
const InstituteModel = require('../institutes/institutes.model');
const CourseModel = require('../courses/courses.model');
const { ROLES } = require('../../config/constants');

// Average marks % per batch: submitted online exams given to the batch, by the
// students in it. A batch without any result is left out of the map.
const batchAverages = async (instituteId, batches) => {
  const ExamModel = require('../exams/exam.model');
  const ExamQuestion = require('../exams/exam-question.model');
  const ExamSubmission = require('../exams/exam-submission.model');
  const exams = await ExamModel.find({ institute: instituteId, 'assignedBatches.0': { $exists: true } })
    .select('assignedBatches totalMarks').lean();
  const examsById = new Map(exams.map((e) => [String(e._id), e]));
  const submissions = await ExamSubmission.find({
    exam: { $in: exams.map((e) => e._id) }, status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
  }).select('exam student score').lean();

  // Some older exams have no total saved: add up their questions.
  const missing = [...new Set(submissions.map((s) => String(s.exam)))]
    .map((id) => examsById.get(id)).filter((e) => !(e.totalMarks > 0)).map((e) => e._id);
  if (missing.length) {
    const sums = await ExamQuestion.aggregate([
      { $match: { exam: { $in: missing } } },
      { $group: { _id: '$exam', marks: { $sum: { $ifNull: ['$marks', 4] } } } },
    ]);
    sums.forEach((row) => { examsById.get(String(row._id)).totalMarks = row.marks; });
  }

  const averages = new Map();
  batches.forEach((batch) => {
    const students = new Set((batch.students || []).map(String));
    const percents = submissions.filter((s) => {
      const exam = examsById.get(String(s.exam));
      return exam.totalMarks > 0 && students.has(String(s.student))
        && exam.assignedBatches.some((id) => String(id) === String(batch._id));
    }).map((s) => ((s.score || 0) / examsById.get(String(s.exam)).totalMarks) * 100);
    // Negative marking can pull an average below 0; the bar starts at 0.
    if (percents.length) averages.set(String(batch._id), Math.max(0, Math.round(percents.reduce((a, b) => a + b, 0) / percents.length)));
  });
  return averages;
};

exports.getDashboardData = async (reqUser) => {
  const role = reqUser.role;
  const instituteId = reqUser.instituteId;

  // The initial setup admin has no institute. It can see setup-wide counts.
  if (role === ROLES.ADMIN && !instituteId) {
    const totalInstitutes = await InstituteModel.countDocuments();
    const activeInstitutes = await InstituteModel.countDocuments({ isActive: true });
    const totalStudentsPlatformWide = await UserModel.countDocuments({ role: ROLES.STUDENT });
    const totalTeachersPlatformWide = await UserModel.countDocuments({ role: ROLES.TEACHER });
    const recentInstitutes = await InstituteModel.find().sort({ createdAt: -1 }).limit(5);

    return {
      overview: {
        totalInstitutes,
        activeInstitutes,
        totalStudentsPlatformWide,
        totalTeachersPlatformWide
      },
      recentInstitutes,
      platformRevenuePlaceholder: 500000 // Placeholder for future integration
    };
  }

  // Mock aggregated data depending on role
  if (role === ROLES.ADMIN) {
    const totalStudents = await UserModel.countDocuments({ instituteId, role: ROLES.STUDENT });
    const totalTeachers = await UserModel.countDocuments({ instituteId, role: ROLES.TEACHER });
    
    // Online exams (the older tests-exams collection is no longer used)
    const ExamModel = require('../exams/exam.model');
    const liveExams = { institute: instituteId, status: { $ne: 'ARCHIVED' } };
    const totalExams = await ExamModel.countDocuments(liveExams);
    // Conducted = at least one student submitted it, counted the same way as
    // the batch analysis page (all batches), so both pages show one number.
    const ExamSubmissionModel = require('../exams/exam-submission.model');
    const activeStudentIds = await UserModel.find({ instituteId, role: ROLES.STUDENT, isActive: true }).distinct('_id');
    const conductedExams = (await ExamSubmissionModel.distinct('exam', {
      student: { $in: activeStudentIds }, status: { $in: ['SUBMITTED', 'AUTO_SUBMITTED'] },
    })).length;
    
    // Live Classes Today
    const ClassScheduleModel = require('../classes-schedule/classes-schedule.model');
    const today = new Date().getDay();
    const activeClassesToday = await ClassScheduleModel.countDocuments({ instituteId, dayOfWeek: today, isActive: true });
    const LiveClassModel = require('../live-classes/live-classes.model');
    const { isStaleLiveClass } = require('../live-classes/stale-live-class');
    const liveNowClasses = (await LiveClassModel.find({ instituteId, status: 'ONGOING' }).populate('classScheduleId', 'startTime endTime'))
      .filter((lc) => !isStaleLiveClass(lc)).length;
    
    // Recent Activity (Mocked real data using last few users and exams)
    const recentActivity = [];
    
    const recentStudents = await UserModel.find({ instituteId, role: ROLES.STUDENT })
      .sort({ createdAt: -1 })
      .limit(3);
      
    recentStudents.forEach(s => {
      recentActivity.push({
        text: `New student ${s.firstName} ${s.lastName} enrolled`,
        time: s.createdAt,
        type: 'student'
      });
    });
    
    const recentExams = await ExamModel.find(liveExams)
      .sort({ createdAt: -1 })
      .limit(3);
      
    recentExams.forEach(e => {
      recentActivity.push({
        text: `New exam "${e.title}" created`,
        time: e.createdAt,
        type: 'exam'
      });
    });
    
    // Sort combined activities by date descending
    recentActivity.sort((a, b) => new Date(b.time) - new Date(a.time));
    
    // Format time for frontend
    const formatTimeAgo = (date) => {
      const seconds = Math.floor((new Date() - new Date(date)) / 1000);
      let interval = seconds / 31536000;
      if (interval > 1) return Math.floor(interval) + " years ago";
      interval = seconds / 2592000;
      if (interval > 1) return Math.floor(interval) + " months ago";
      interval = seconds / 86400;
      if (interval > 1) return Math.floor(interval) + " days ago";
      interval = seconds / 3600;
      if (interval > 1) return Math.floor(interval) + " hours ago";
      interval = seconds / 60;
      if (interval > 1) return Math.floor(interval) + " minutes ago";
      return Math.floor(seconds) + " seconds ago";
    };
    
    recentActivity.forEach(a => a.time = formatTimeAgo(a.time));
    // Batch Performance (Real batches & student counts)
    const BatchModel = require('../batches/batches.model');
    const allBatches = await BatchModel.find({ instituteId }).sort({ updatedAt: -1 });
    const averages = await batchAverages(instituteId, allBatches);
    
    const colors = ['#0033a0', '#7b3fa0', '#059669', '#e8470a'];
    
    const batchPerformance = allBatches.map((b, idx) => ({
      batch: `${b.name} ${b.section ? '- ' + b.section : ''}`,
      students: b.students ? b.students.length : 0,
      avg: averages.get(String(b._id)) ?? 0,
      hasResults: averages.has(String(b._id)),
      color: colors[idx % colors.length]
    }));

    return {
      overview: { totalStudents, totalTeachers, activeClassesToday, liveNowClasses, totalExams, conductedExams },
      recentActivity: recentActivity.slice(0, 5), // Only take top 5
      batchPerformance,
      pendingTasks: []
    };
  }

  if (role === ROLES.TEACHER) {
    // A teacher must only see the batches and learners explicitly assigned to
    // them. Institute-wide counts are misleading and leak unrelated rosters.
    const BatchModel = require('../batches/batches.model');
    const ClassScheduleModel = require('../classes-schedule/classes-schedule.model');
    const ResourceModel = require('../resources/resources.model');
    const ExamModel = require('../exams/exam.model');
    const teacherCourseIds = (await CourseModel.find({
      instituteId,
      $or: [{ faculties: reqUser.userId }, { 'subjects.teacherId': reqUser.userId }]
    }).select('_id')).map(course => course._id);
    const assignedBatches = await BatchModel.find({
      instituteId,
      $or: [
        { batchTeacherId: reqUser.userId },
        { teachers: reqUser.userId },
        { courseId: { $in: teacherCourseIds } }
      ]
    })
      .populate('courseId', 'name tag targetExam')
      .populate('students', 'firstName lastName metadata profilePictureUrl isActive')
      .sort({ name: 1, section: 1 })
      .lean();

    const studentsById = new Map();
    assignedBatches.forEach((batch) => {
      (batch.students || []).forEach((student) => {
        if (student?._id) studentsById.set(String(student._id), student);
      });
    });
    const assignedStudents = Array.from(studentsById.values());
    const totalStudents = assignedStudents.length;

    const totalClasses = await ClassScheduleModel.countDocuments({ instituteId, teacherId: reqUser.userId });
    const materialsUploaded = await ResourceModel.countDocuments({ instituteId, uploadedBy: reqUser.userId });
    const totalExams = await ExamModel.countDocuments({
      institute: instituteId,
      status: { $ne: 'ARCHIVED' },
      $or: [{ createdBy: reqUser.userId }, { assignedBatches: { $in: assignedBatches.map((batch) => batch._id) } }],
    });
    const todaySchedules = await ClassScheduleModel.find({
      instituteId,
      teacherId: reqUser.userId,
      dayOfWeek: new Date().getDay(),
      isActive: true
    })
      .populate('batchId', 'name section')
      .populate('subjectId', 'name')
      .sort({ startTime: 1 })
      .lean();

    return {
      totalStudents,
      totalClasses,
      materialsUploaded,
      totalExams,
      assignedBatches: assignedBatches.map((batch) => ({
        _id: batch._id,
        name: batch.name,
        section: batch.section,
        courseName: batch.courseId?.name || 'Course not linked',
        courseTag: batch.courseId?.tag || '',
        studentCount: (batch.students || []).length
      })),
      assignedStudents: assignedStudents.slice(0, 5).map((student) => ({
        _id: student._id,
        firstName: student.firstName,
        lastName: student.lastName,
        profilePictureUrl: student.profilePictureUrl,
        rollNo: student.metadata?.rollNo,
        isActive: student.isActive
      })),
      upcomingClasses: todaySchedules.map((schedule) => ({
        _id: schedule._id,
        time: schedule.startTime,
        subject: schedule.subjectId?.name || 'Class',
        batch: `${schedule.batchId?.name || 'Batch'}${schedule.batchId?.section ? ` · ${schedule.batchId.section}` : ''}`,
        status: 'Scheduled'
      })),
      topStudents: []
    };
  }

  if (role === ROLES.STUDENT) {
    return {
      todaysClasses: [], // From classes-schedule
      pendingHomework: 3,
      recentTestScores: []
    };
  }

  if (role === ROLES.PARENT) {
    const parentUser = await UserModel.findById(reqUser.userId).populate('childrenIds', 'firstName lastName profilePictureUrl email');
    return {
      wards: parentUser.childrenIds || [],
      children: parentUser.childrenIds || [], // Ensure children is returned for frontend compatibility
      pendingFees: 1200, // From fees-payments
      recentNotices: []
    };
  }

  return { message: 'Welcome to the Dashboard' };
};
