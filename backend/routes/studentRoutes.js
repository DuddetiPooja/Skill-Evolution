const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const student = require('../controllers/studentController');
const admin = require('../controllers/adminController'); // reused for read-only leaderboard/live-classes
const aiMentor = require('../controllers/aiMentorController');
const assessment = require('../controllers/assessmentController');
const { uploadSubmission } = require('../middleware/upload');

// Every route below requires a logged-in student
router.use(protect, authorize('student'));

// Dashboard
router.get('/dashboard', student.getDashboard);

// My Courses + Progress
router.get('/courses', student.getMyCourses);
router.get('/progress', student.getOverallProgress);

// Lessons (videos + notes) — "Notes & Resources" is GET .../lessons?type=note
router.get('/courses/:courseId/lessons', student.getLessons);
router.post('/lessons/:id/complete', student.completeLesson);

// Assignments
router.get('/assignments', student.getMyAssignments);
router.post('/assignments/:id/submit', uploadSubmission.single('file'), student.submitAssignment);

// Quizzes (course quizzes, separate from the career-path skill assessment quiz)
router.get('/courses/:courseId/quizzes', student.getCourseQuizzes);
router.post('/quizzes/:id/submit', student.submitQuiz);

// Attendance
router.get('/attendance/:courseId', student.getMyAttendance);

// Certificates
router.get('/certificates', student.getMyCertificates);

// Skill Coins + Rewards
router.get('/skill-coins', student.getMySkillCoins);
router.get('/rewards', student.getRewardsCatalog);
router.post('/rewards/:id/redeem', student.redeemReward);
router.get('/redemptions', student.getMyRedemptions);

// Announcements
router.get('/announcements', student.getMyAnnouncements);

// Notifications
router.get('/notifications', student.getMyNotifications);
router.put('/notifications/:id/read', student.markNotificationRead);
router.put('/notifications/read-all', student.markAllNotificationsRead);

// Calendar
router.get('/calendar', student.getCalendar);

// Internship Tracker
router.get('/internship', student.getMyInternship);

// AI Mentor
router.post('/ai-mentor/chat', aiMentor.sendMessage);
router.get('/ai-mentor/history', aiMentor.getHistory);
router.delete('/ai-mentor/history', aiMentor.clearHistory);

// Career Path / Skill Assessment
router.get('/career-paths', assessment.listCareerPathsForStudent);
router.get('/assessment/quiz', assessment.getQuiz);
router.post('/assessment/submit', assessment.submitAssessment);
router.get('/assessment/history', assessment.getAssessmentHistory);
router.get('/assessment/latest', assessment.getLatestAssessment);

// Widgets also visible on the student dashboard (read-only here)
router.get('/leaderboard', admin.getLeaderboard);
router.get('/live-classes', admin.getLiveClasses);

module.exports = router;
