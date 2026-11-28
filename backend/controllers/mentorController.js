const asyncHandler = require('express-async-handler');
const path = require('path');
const Course = require('../models/Course');
const Lesson = require('../models/Lesson');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Attendance = require('../models/Attendance');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const { notify } = require('../utils/notify');
const { awardCoins } = require('../utils/awardCoins');

// Small helper to confirm the course belongs to the logged-in mentor
const assertOwnsCourse = async (courseId, mentorId) => {
  const course = await Course.findOne({ _id: courseId, mentor: mentorId });
  if (!course) {
    const err = new Error('Course not found or you do not have access to it');
    err.statusCode = 404;
    throw err;
  }
  return course;
};

/* ------------------------------------------------------------------ */
/*  MENTOR DASHBOARD OVERVIEW                                          */
/* ------------------------------------------------------------------ */
// @route   GET /api/mentor/dashboard
const getMentorDashboard = asyncHandler(async (req, res) => {
  const mentorId = req.user._id;

  const courses = await Course.find({ mentor: mentorId });
  const courseIds = courses.map((c) => c._id);

  const [totalStudents, pendingReviews, totalAssignments, lessonsUploaded] = await Promise.all([
    Course.aggregate([
      { $match: { mentor: mentorId } },
      { $project: { count: { $size: '$enrolledStudents' } } },
      { $group: { _id: null, total: { $sum: '$count' } } },
    ]),
    Submission.countDocuments({ status: 'Submitted', assignment: { $in: await Assignment.find({ mentor: mentorId }).distinct('_id') } }),
    Assignment.countDocuments({ mentor: mentorId }),
    Lesson.countDocuments({ mentor: mentorId }),
  ]);

  res.json({
    success: true,
    data: {
      totalCourses: courses.length,
      totalStudents: totalStudents[0]?.total || 0,
      pendingReviews,
      totalAssignments,
      lessonsUploaded,
    },
  });
});

/* ------------------------------------------------------------------ */
/*  MY COURSES — list the mentor's courses (with enrolled students)     */
/* ------------------------------------------------------------------ */
// @route   GET /api/mentor/courses
const getMyCourses = asyncHandler(async (req, res) => {
  const courses = await Course.find({ mentor: req.user._id })
    .select('title category status totalLessons enrolledStudents')
    .populate('enrolledStudents', 'name email')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: courses });
});

/* ------------------------------------------------------------------ */
/*  UPLOAD VIDEOS                                                       */
/* ------------------------------------------------------------------ */
// @route   POST /api/mentor/courses/:courseId/videos
const uploadVideo = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  const { title, order, duration } = req.body;

  await assertOwnsCourse(courseId, req.user._id);

  if (!req.file) {
    res.status(400);
    throw new Error('No video file uploaded');
  }

  const lesson = await Lesson.create({
    course: courseId,
    mentor: req.user._id,
    title,
    type: 'video',
    fileUrl: `/uploads/videos/${req.file.filename}`,
    fileSizeMB: +(req.file.size / (1024 * 1024)).toFixed(2),
    duration: duration || 0,
    order: order || 0,
  });

  await Course.findByIdAndUpdate(courseId, { $inc: { totalLessons: 1 } });

  res.status(201).json({ success: true, data: lesson });
});

/* ------------------------------------------------------------------ */
/*  UPLOAD NOTES                                                        */
/* ------------------------------------------------------------------ */
// @route   POST /api/mentor/courses/:courseId/notes
const uploadNote = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  const { title, order } = req.body;

  await assertOwnsCourse(courseId, req.user._id);

  if (!req.file) {
    res.status(400);
    throw new Error('No note/document uploaded');
  }

  const lesson = await Lesson.create({
    course: courseId,
    mentor: req.user._id,
    title,
    type: 'note',
    fileUrl: `/uploads/notes/${req.file.filename}`,
    fileSizeMB: +(req.file.size / (1024 * 1024)).toFixed(2),
    order: order || 0,
  });

  await Course.findByIdAndUpdate(courseId, { $inc: { totalLessons: 1 } });

  res.status(201).json({ success: true, data: lesson });
});

// @desc    List all lessons (videos + notes) for a mentor's course
// @route   GET /api/mentor/courses/:courseId/lessons
const getCourseLessons = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  await assertOwnsCourse(courseId, req.user._id);
  const lessons = await Lesson.find({ course: courseId }).sort({ order: 1, createdAt: 1 });
  res.json({ success: true, data: lessons });
});

// @desc    Delete a lesson (video/note)
// @route   DELETE /api/mentor/lessons/:id
const deleteLesson = asyncHandler(async (req, res) => {
  const lesson = await Lesson.findOne({ _id: req.params.id, mentor: req.user._id });
  if (!lesson) {
    res.status(404);
    throw new Error('Lesson not found');
  }
  await lesson.deleteOne();
  await Course.findByIdAndUpdate(lesson.course, { $inc: { totalLessons: -1 } });
  res.json({ success: true, message: 'Lesson deleted' });
});

/* ------------------------------------------------------------------ */
/*  CREATE / MANAGE ASSIGNMENTS                                         */
/* ------------------------------------------------------------------ */
// @route   POST /api/mentor/assignments
const createAssignment = asyncHandler(async (req, res) => {
  const { courseId, title, description, dueDate, maxMarks, skillCoinsReward } = req.body;
  await assertOwnsCourse(courseId, req.user._id);

  const assignment = await Assignment.create({
    course: courseId,
    mentor: req.user._id,
    title,
    description,
    dueDate,
    maxMarks,
    skillCoinsReward,
    attachmentUrl: req.file ? `/uploads/assignments/${req.file.filename}` : '',
  });

  res.status(201).json({ success: true, data: assignment });
});

// @route   GET /api/mentor/assignments
const getMentorAssignments = asyncHandler(async (req, res) => {
  const assignments = await Assignment.find({ mentor: req.user._id })
    .populate('course', 'title')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: assignments });
});

// @route   PUT /api/mentor/assignments/:id
const updateAssignment = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findOneAndUpdate(
    { _id: req.params.id, mentor: req.user._id },
    { $set: req.body },
    { new: true, runValidators: true }
  );
  if (!assignment) {
    res.status(404);
    throw new Error('Assignment not found');
  }
  res.json({ success: true, data: assignment });
});

/* ------------------------------------------------------------------ */
/*  REVIEW ASSIGNMENT SUBMISSIONS                                       */
/* ------------------------------------------------------------------ */
// @route   GET /api/mentor/assignments/:assignmentId/submissions
const getSubmissionsForAssignment = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findOne({ _id: req.params.assignmentId, mentor: req.user._id });
  if (!assignment) {
    res.status(404);
    throw new Error('Assignment not found');
  }
  const submissions = await Submission.find({ assignment: assignment._id }).populate(
    'student',
    'name email avatar'
  );
  res.json({ success: true, data: submissions });
});

// @route   PUT /api/mentor/submissions/:id/review
const reviewSubmission = asyncHandler(async (req, res) => {
  const { marksAwarded, feedback, status } = req.body; // status: 'Approved' | 'Rejected'

  const submission = await Submission.findById(req.params.id).populate('assignment');
  if (!submission) {
    res.status(404);
    throw new Error('Submission not found');
  }
  if (submission.assignment.mentor.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not authorized to review this submission');
  }

  submission.marksAwarded = marksAwarded;
  submission.feedback = feedback;
  submission.status = status || 'Reviewed';
  submission.reviewedBy = req.user._id;
  submission.reviewedAt = new Date();
  await submission.save();

  // Award skill coins on approval
  if (status === 'Approved') {
    const reward = submission.assignment.skillCoinsReward || 0;
    if (reward > 0) {
      await awardCoins(submission.student, reward, 'earn', 'Assignment Submitted', `Reward for "${submission.assignment.title}"`);
    }
  }

  await notify(submission.student, {
    title: `Assignment ${submission.status.toLowerCase()}`,
    message: `Your submission for "${submission.assignment.title}" was ${submission.status.toLowerCase()}${
      feedback ? `: ${feedback}` : ''
    }`,
    type: 'assignment',
  });

  res.json({ success: true, data: submission });
});

/* ------------------------------------------------------------------ */
/*  ATTENDANCE                                                          */
/* ------------------------------------------------------------------ */
// @route   POST /api/mentor/attendance
const markAttendance = asyncHandler(async (req, res) => {
  const { courseId, date, sessionTitle, records } = req.body; // records: [{ student, status }]
  await assertOwnsCourse(courseId, req.user._id);

  const attendance = await Attendance.create({
    course: courseId,
    mentor: req.user._id,
    date,
    sessionTitle,
    records,
  });

  res.status(201).json({ success: true, data: attendance });
});

// @route   GET /api/mentor/attendance/:courseId
const getAttendanceForCourse = asyncHandler(async (req, res) => {
  await assertOwnsCourse(req.params.courseId, req.user._id);
  const sessions = await Attendance.find({ course: req.params.courseId })
    .populate('records.student', 'name email')
    .sort({ date: -1 });
  res.json({ success: true, data: sessions });
});

/* ------------------------------------------------------------------ */
/*  STUDENT REPORTS (per-mentor view of their students' performance)    */
/* ------------------------------------------------------------------ */
// @route   GET /api/mentor/student-reports/:courseId
const getStudentReportsForCourse = asyncHandler(async (req, res) => {
  const course = await assertOwnsCourse(req.params.courseId, req.user._id);
  await course.populate('enrolledStudents', 'name email avatar skillCoins');

  const assignments = await Assignment.find({ course: course._id });
  const assignmentIds = assignments.map((a) => a._id);

  const report = await Promise.all(
    course.enrolledStudents.map(async (student) => {
      const submissions = await Submission.find({
        assignment: { $in: assignmentIds },
        student: student._id,
      });

      const attendanceSessions = await Attendance.find({
        course: course._id,
        'records.student': student._id,
      });
      const presentCount = attendanceSessions.filter((s) =>
        s.records.some((r) => r.student.toString() === student._id.toString() && r.status === 'Present')
      ).length;

      return {
        student: { _id: student._id, name: student.name, email: student.email, avatar: student.avatar },
        assignmentsSubmitted: submissions.length,
        totalAssignments: assignments.length,
        avgMarks:
          submissions.filter((s) => s.marksAwarded != null).reduce((sum, s) => sum + s.marksAwarded, 0) /
            (submissions.filter((s) => s.marksAwarded != null).length || 1) || 0,
        attendancePercent: attendanceSessions.length
          ? Math.round((presentCount / attendanceSessions.length) * 100)
          : 0,
      };
    })
  );

  res.json({ success: true, data: report });
});

/* ------------------------------------------------------------------ */
/*  QUIZZES — create/manage course quizzes                              */
/* ------------------------------------------------------------------ */

// @route   POST /api/mentor/quizzes
// @body    { courseId, title, description, questions: [{questionText, options:[{text,isCorrect}]}], timeLimitMinutes, skillCoinsReward }
const createQuiz = asyncHandler(async (req, res) => {
  const { courseId, title, description, questions, timeLimitMinutes, skillCoinsReward } = req.body;
  await assertOwnsCourse(courseId, req.user._id);

  const invalid = (questions || []).some((q) => q.options.filter((o) => o.isCorrect).length !== 1);
  if (!questions || !questions.length || invalid) {
    res.status(400);
    throw new Error('Every question must have exactly one correct option');
  }

  const quiz = await Quiz.create({
    course: courseId,
    mentor: req.user._id,
    title,
    description,
    questions,
    timeLimitMinutes,
    skillCoinsReward,
  });

  res.status(201).json({ success: true, data: quiz });
});

// @route   GET /api/mentor/quizzes
const getMentorQuizzes = asyncHandler(async (req, res) => {
  const quizzes = await Quiz.find({ mentor: req.user._id }).populate('course', 'title').sort({ createdAt: -1 });
  res.json({ success: true, data: quizzes });
});

// @route   PUT /api/mentor/quizzes/:id
const updateQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findOneAndUpdate({ _id: req.params.id, mentor: req.user._id }, { $set: req.body }, {
    new: true,
    runValidators: true,
  });
  if (!quiz) {
    res.status(404);
    throw new Error('Quiz not found');
  }
  res.json({ success: true, data: quiz });
});

// @route   DELETE /api/mentor/quizzes/:id
const deleteQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findOneAndDelete({ _id: req.params.id, mentor: req.user._id });
  if (!quiz) {
    res.status(404);
    throw new Error('Quiz not found');
  }
  res.json({ success: true, message: 'Quiz deleted' });
});

// @desc    See how the class performed on a quiz (avg score, per-student results)
// @route   GET /api/mentor/quizzes/:id/attempts
const getQuizAttempts = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findOne({ _id: req.params.id, mentor: req.user._id });
  if (!quiz) {
    res.status(404);
    throw new Error('Quiz not found');
  }
  const attempts = await QuizAttempt.find({ quiz: quiz._id }).populate('student', 'name email avatar');
  const avgScore = attempts.length
    ? Math.round(attempts.reduce((sum, a) => sum + a.scorePercent, 0) / attempts.length)
    : 0;

  res.json({ success: true, data: { attempts, avgScore, totalAttempts: attempts.length } });
});

module.exports = {
  getMentorDashboard,
  getMyCourses,
  uploadVideo,
  uploadNote,
  getCourseLessons,
  deleteLesson,
  createAssignment,
  getMentorAssignments,
  updateAssignment,
  getSubmissionsForAssignment,
  reviewSubmission,
  markAttendance,
  getAttendanceForCourse,
  getStudentReportsForCourse,
  createQuiz,
  getMentorQuizzes,
  updateQuiz,
  deleteQuiz,
  getQuizAttempts,
};