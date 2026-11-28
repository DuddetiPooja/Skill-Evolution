const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const admin = require('../controllers/adminController');
const analytics = require('../controllers/analyticsController');
const assessment = require('../controllers/assessmentController');

// Every route below requires a logged-in admin
router.use(protect, authorize('admin'));

// Dashboard
router.get('/dashboard', admin.getDashboardStats);

// Students
router.route('/students').get(admin.getStudents).post(admin.createStudent);
router
  .route('/students/:id')
  .get(admin.getStudentById)
  .put(admin.updateStudent)
  .delete(admin.deleteStudent);

// Mentors
router.route('/mentors').get(admin.getMentors).post(admin.createMentor);
router.route('/mentors/:id').put(admin.updateMentor).delete(admin.deleteMentor);

// Courses
router.route('/courses').get(admin.getCourses).post(admin.createCourse);
router.route('/courses/:id').put(admin.updateCourse).delete(admin.deleteCourse);
router.post('/courses/:id/enroll', admin.enrollStudent);
router.delete('/courses/:id/enroll/:studentId', admin.unenrollStudent);

// Skill Coins
router.get('/skill-coins', admin.getSkillCoinsOverview);
router.post('/skill-coins/adjust', admin.adjustSkillCoins);

// Certificates
router.route('/certificates').get(admin.getCertificates).post(admin.issueCertificate);
router.delete('/certificates/:id', admin.revokeCertificate);

// Announcements
router.route('/announcements').get(admin.getAnnouncements).post(admin.createAnnouncement);
router
  .route('/announcements/:id')
  .put(admin.updateAnnouncement)
  .delete(admin.deleteAnnouncement);

// Live Classes
router.route('/live-classes').get(admin.getLiveClasses).post(admin.createLiveClass);
router.route('/live-classes/:id').put(admin.updateLiveClass).delete(admin.deleteLiveClass);

// Leaderboard
router.get('/leaderboard', admin.getLeaderboard);

// Analytics / Charts
router.get('/analytics/student-growth', analytics.studentGrowth);
router.get('/analytics/revenue', analytics.revenue);
router.get('/analytics/course-progress', analytics.courseProgress);
router.get('/analytics/assignment-completion', analytics.assignmentCompletion);
router.get('/analytics/active-students', analytics.activeStudents);

// Reports
router.get('/reports/summary', analytics.reportsSummary);

// Skill Assessment / Career Path engine (admin manages the question bank + career paths)
router.route('/skills').get(assessment.getSkills).post(assessment.createSkill);
router.route('/skills/:id').put(assessment.updateSkill).delete(assessment.deleteSkill);

router.route('/questions').get(assessment.getQuestions).post(assessment.createQuestion);
router.route('/questions/:id').put(assessment.updateQuestion).delete(assessment.deleteQuestion);

router.route('/career-paths').get(assessment.getCareerPaths).post(assessment.createCareerPath);
router.route('/career-paths/:id').put(assessment.updateCareerPath).delete(assessment.deleteCareerPath);

// Internship Tracker
router.route('/internships').get(admin.getInternships).post(admin.createInternship);
router.put('/internships/:id/stage', admin.updateInternshipStage);
router.delete('/internships/:id', admin.deleteInternship);

// Rewards Catalog
router.route('/rewards').get(admin.getRewards).post(admin.createReward);
router.route('/rewards/:id').put(admin.updateReward).delete(admin.deleteReward);

// Notifications (broadcast)
router.post('/notifications/broadcast', admin.broadcastNotification);

module.exports = router;