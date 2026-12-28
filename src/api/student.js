import axiosInstance from './axiosInstance';

export const studentAPI = {
  getDashboard: () => axiosInstance.get('/dashboard'),
  getMySchedule: (params) => axiosInstance.get('/classes-schedule', { params }), // params: { date }
  getCalculatedSchedule: (params) => axiosInstance.get('/classes-schedule/calculated', { params }),
  getSubjects: (params) => axiosInstance.get('/subjects', { params }),
  getAssignments: (params) => axiosInstance.get('/assignments', { params }),
  getMySubmissions: () => axiosInstance.get('/assignments/my-submissions'),
  submitAssignment: (id, data) => axiosInstance.post(`/assignments/${id}/submit`, data),
  getHomework: (params) => axiosInstance.get('/homework', { params }),
  submitHomework: (id, data) => axiosInstance.post(`/homework/${id}/submit`, data),
  getResults: (params) => axiosInstance.get('/results', { params }),
  getMyPerformance: () => axiosInstance.get('/analytics-reports/student/me/performance'),
  getTopicFlags: (params) => axiosInstance.get('/performance-flags/me', { params }),
  getTransactions: (params) => axiosInstance.get('/fees-payments/transactions', { params }),
  getMyDues: () => axiosInstance.get('/fees-payments/my-dues'),
  downloadReceipt: (paymentId) => axiosInstance.get(`/payments/${paymentId}/receipt.pdf`, { responseType: 'blob' }),
  getCoursePlan: (courseId) => axiosInstance.get(`/fees-payments/plan/${courseId}`),
  getMyBatches: () => axiosInstance.get('/batches/my-batches'),
  getLiveClasses: (params) => axiosInstance.get('/live-classes', { params }),
  getMyMentorSessions: () => axiosInstance.get('/operations/mentor-sessions/my'),
  setupParent: (data) => axiosInstance.post('/users/setup-parent', data),
  getAttendance: (params) => axiosInstance.get('/attendance/my-attendance', { params }),
  getChatRooms: () => axiosInstance.get('/chat/rooms'),
  createChatRoom: (data) => axiosInstance.post('/chat/rooms', data),
  getChatMessages: (roomId) => axiosInstance.get(`/chat/rooms/${roomId}/messages`),
  sendMessage: (roomId, data) => axiosInstance.post(`/chat/rooms/${roomId}/messages`, data),
  getUsers: (params) => axiosInstance.get('/users', { params }),
  updateMe: (data) => axiosInstance.put('/users/me', data),
  getResources: (params) => axiosInstance.get('/resources', { params }),
  getRecordings: () => axiosInstance.get('/live-classes/recordings'),
  
  // Exams
  getExams: () => axiosInstance.get('/exams/student/my-exams'),
  getFreeTests: () => axiosInstance.get('/exams/student/free-tests'),
  getNextTest: () => axiosInstance.get('/exams/student/next-test'),
  getInProgressAttempt: () => axiosInstance.get('/exams/student/in-progress'),
  getExamAnalysis: (id) => axiosInstance.get(`/exams/${id}/analysis`),
  getMyQuestionReports: (id) => axiosInstance.get(`/exams/${id}/my-question-reports`),
  reportQuestion: (id, questionId, data) => axiosInstance.post(`/exams/${id}/questions/${questionId}/report`, data),
  // Send {} and not null: axios turns null into the text "null", which the server rejects.
  getExamRules: (id) => axiosInstance.get(`/exams/${id}/rules`),
  startExam: (id, { lowData = false } = {}) => axiosInstance.post(`/exams/${id}/start`, {}, lowData ? { params: { lowData: 1 } } : undefined),
  saveAnswer: (id, data) => axiosInstance.post(`/exams/${id}/save-answer`, data),
  submitExam: (id, data) => axiosInstance.post(`/exams/${id}/submit`, data),
  uploadSnapshot: (id, formData) => axiosInstance.post(`/exams/${id}/snapshot`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  
  // Practice & DPP
  getPracticeFilters: () => axiosInstance.get('/student/practice/filters'),
  getPracticeHistory: (params) => axiosInstance.get('/student/practice/history', { params }), // params: { sessionType: 'DPP' | 'PRACTICE' }
  getRemedialDpps: (examId) => axiosInstance.get(`/student/practice/exam/${examId}`),
  generatePracticeSession: (data) => axiosInstance.post('/student/practice/generate', data),
  getPracticeSession: (id) => axiosInstance.get(`/student/practice/${id}`),
  savePracticeProgress: (id, data) => axiosInstance.put(`/student/practice/${id}/progress`, data),
  submitPracticeSession: (id, data) => axiosInstance.post(`/student/practice/${id}/submit`, data),

  // Quiz Battles
  getBattleFilters: () => axiosInstance.get('/battles/filters'),
  createBattle: (data) => axiosInstance.post('/battles/create', data),
  joinBattle: (data) => axiosInstance.post('/battles/join', data),
  getActiveBattles: () => axiosInstance.get('/battles/active'),
  getMyBattleHistory: () => axiosInstance.get('/battles/my-history'),
  getBattleRoom: (roomCode) => axiosInstance.get(`/battles/room/${roomCode}`),
  toggleBattleReady: (roomCode) => axiosInstance.post(`/battles/room/${roomCode}/ready`),
  startBattle: (roomCode) => axiosInstance.post(`/battles/room/${roomCode}/start`),
  submitBattleAnswer: (roomCode, data) => axiosInstance.post(`/battles/room/${roomCode}/answer`, data),
  nextBattleQuestion: (roomCode) => axiosInstance.post(`/battles/room/${roomCode}/next`),
  leaveBattleRoom: (roomCode) => axiosInstance.post(`/battles/room/${roomCode}/leave`),
};

export const studentApi = studentAPI;
export default studentAPI;
