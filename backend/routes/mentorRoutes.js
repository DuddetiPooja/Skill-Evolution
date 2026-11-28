const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const mentor = require('../controllers/mentorController');
const { uploadVideo, uploadNote, uploadAssignmentFile } = require('../middleware/upload');

// Every route below requires a logged-in mentor
router.use(protect, authorize('mentor'));

// Dashboard
router.get('/dashboard', mentor.getMentorDashboard);

// My courses (needed by every mentor page to pick a course)
router.get('/courses', mentor.getMyCourses);

// Upload Videos
router.post('/courses/:courseId/videos', uploadVideo.single('video'), mentor.uploadVideo);

// Upload Notes
router.post('/courses/:courseId/notes', uploadNote.single('note'), mentor.uploadNote);

// Lessons (shared list/delete for videos + notes)
router.get('/courses/:courseId/lessons', mentor.getCourseLessons);
router.delete('/lessons/:id', mentor.deleteLesson);

// Create / manage assignments
router
  .route('/assignments')
  .get(mentor.getMentorAssignments)
  .post(uploadAssignmentFile.single('attachment'), mentor.createAssignment);
router.put('/assignments/:id', mentor.updateAssignment);

// Review assignments
router.get('/assignments/:assignmentId/submissions', mentor.getSubmissionsForAssignment);
router.put('/submissions/:id/review', mentor.reviewSubmission);

// Attendance
router.post('/attendance', mentor.markAttendance);
router.get('/attendance/:courseId', mentor.getAttendanceForCourse);

// Student Reports
router.get('/student-reports/:courseId', mentor.getStudentReportsForCourse);

// Quizzes
router.route('/quizzes').get(mentor.getMentorQuizzes).post(mentor.createQuiz);
router.route('/quizzes/:id').put(mentor.updateQuiz).delete(mentor.deleteQuiz);
router.get('/quizzes/:id/attempts', mentor.getQuizAttempts);

module.exports = router;