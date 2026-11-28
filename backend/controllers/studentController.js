const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const Course = require('../models/Course');
const Lesson = require('../models/Lesson');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const Attendance = require('../models/Attendance');
const Certificate = require('../models/Certificate');
const Transaction = require('../models/Transaction');
const Announcement = require('../models/Announcement');
const Notification = require('../models/Notification');
const LiveClass = require('../models/LiveClass');
const Internship = require('../models/Internship');
const RewardItem = require('../models/RewardItem');
const Redemption = require('../models/Redemption');
const { awardCoins } = require('../utils/awardCoins');
const { notify } = require('../utils/notify');
const { gradeAnswers } = require('../utils/grading');

// Small helper: confirm the student is actually enrolled in a course before
// letting them touch its lessons/assignments/quizzes/attendance.
const assertEnrolled = async (courseId, studentId) => {
  const course = await Course.findOne({ _id: courseId, enrolledStudents: studentId });
  if (!course) {
    const err = new Error('You are not enrolled in this course');
    err.statusCode = 403;
    throw err;
  }
  return course;
};

/* ------------------------------------------------------------------ */
/*  DASHBOARD                                                          */
/* ------------------------------------------------------------------ */

// @route   GET /api/student/dashboard
const getDashboard = asyncHandler(async (req, res) => {
  const studentId = req.user._id;

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);
  const startOfWeek = new Date();
  startOfWeek.setDate(startOfWeek.getDate() - startOfWeek.getDay());
  startOfWeek.setHours(0, 0, 0, 0);

  const student = await User.findById(studentId).populate('coursesEnrolled', 'title');

  const [
    coursesEnrolledCount,
    coursesEnrolledThisMonth,
    lessonsCompletedCount,
    lessonsCompletedThisWeek,
    assignmentsDoneCount,
    assignmentsDoneThisWeek,
  ] = await Promise.all([
    Course.countDocuments({ enrolledStudents: studentId }),
    Course.countDocuments({ enrolledStudents: studentId, createdAt: { $gte: startOfMonth } }),
    Lesson.countDocuments({ completedBy: studentId }),
    Lesson.countDocuments({ completedBy: studentId, updatedAt: { $gte: startOfWeek } }),
    Submission.countDocuments({ student: studentId, status: { $in: ['Approved', 'Reviewed'] } }),
    Submission.countDocuments({
      student: studentId,
      status: { $in: ['Approved', 'Reviewed'] },
      updatedAt: { $gte: startOfWeek },
    }),
  ]);

  res.json({
    success: true,
    data: {
      name: student.name,
      skillCoins: student.skillCoins,
      learningStreak: student.learningStreak,
      coursesEnrolled: coursesEnrolledCount,
      coursesEnrolledThisMonth,
      lessonsCompleted: lessonsCompletedCount,
      lessonsCompletedThisWeek,
      assignmentsDone: assignmentsDoneCount,
      assignmentsDoneThisWeek,
    },
  });
});

/* ------------------------------------------------------------------ */
/*  MY COURSES + PROGRESS                                              */
/* ------------------------------------------------------------------ */

// @route   GET /api/student/courses
const getMyCourses = asyncHandler(async (req, res) => {
  const courses = await Course.find({ enrolledStudents: req.user._id }).populate('mentor', 'name avatar');

  const withProgress = await Promise.all(
    courses.map(async (course) => {
      const lessons = await Lesson.find({ course: course._id }).select('completedBy');
      const total = lessons.length || 1;
      const completed = lessons.filter((l) => l.completedBy.some((id) => id.toString() === req.user._id.toString())).length;
      return {
        _id: course._id,
        title: course.title,
        thumbnail: course.thumbnail,
        category: course.category,
        mentor: course.mentor,
        totalLessons: lessons.length,
        completedLessons: completed,
        progressPercent: Math.round((completed / total) * 100),
      };
    })
  );

  res.json({ success: true, data: withProgress });
});

// @desc    Overall progress across all enrolled courses (for the donut chart)
// @route   GET /api/student/progress
const getOverallProgress = asyncHandler(async (req, res) => {
  const courses = await Course.find({ enrolledStudents: req.user._id });
  const courseIds = courses.map((c) => c._id);
  const lessons = await Lesson.find({ course: { $in: courseIds } }).select('completedBy');

  const total = lessons.length;
  const completed = lessons.filter((l) => l.completedBy.some((id) => id.toString() === req.user._id.toString())).length;
  const inProgress = courses.filter((c) => c.enrolledStudents.length > 0).length; // course touched at all
  const notStarted = total - completed;

  res.json({
    success: true,
    data: {
      completedPercent: total ? Math.round((completed / total) * 100) : 0,
      totalLessons: total,
      completedLessons: completed,
      remainingLessons: notStarted,
    },
  });
});

/* ------------------------------------------------------------------ */
/*  LESSONS (videos + notes) — view + mark complete                    */
/* ------------------------------------------------------------------ */

// @desc    List lessons for an enrolled course. ?type=video|note to filter
//          (type=note is what powers "Notes & Resources")
// @route   GET /api/student/courses/:courseId/lessons
const getLessons = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  const { type } = req.query;
  await assertEnrolled(courseId, req.user._id);

  const filter = { course: courseId };
  if (type) filter.type = type;

  const lessons = await Lesson.find(filter).sort({ order: 1, createdAt: 1 });

  const withCompletion = lessons.map((l) => ({
    _id: l._id,
    title: l.title,
    type: l.type,
    fileUrl: l.fileUrl,
    duration: l.duration,
    order: l.order,
    isCompleted: l.completedBy.some((id) => id.toString() === req.user._id.toString()),
  }));

  res.json({ success: true, data: withCompletion });
});

// @desc    Mark a lesson as completed — awards Skill Coins once per student per lesson
// @route   POST /api/student/lessons/:id/complete
const completeLesson = asyncHandler(async (req, res) => {
  const lesson = await Lesson.findById(req.params.id);
  if (!lesson) {
    res.status(404);
    throw new Error('Lesson not found');
  }
  await assertEnrolled(lesson.course, req.user._id);

  const alreadyCompleted = lesson.completedBy.some((id) => id.toString() === req.user._id.toString());
  if (alreadyCompleted) {
    return res.json({ success: true, message: 'Lesson already marked complete', data: { coinsAwarded: 0 } });
  }

  lesson.completedBy.push(req.user._id);
  await lesson.save();

  const result = await awardCoins(req.user._id, 40, 'earn', 'Lesson Completed', `"${lesson.title}"`);

  res.json({ success: true, data: { coinsAwarded: 40, newBalance: result?.newBalance } });
});

/* ------------------------------------------------------------------ */
/*  ASSIGNMENTS — view + submit                                        */
/* ------------------------------------------------------------------ */

// @desc    List assignments across all enrolled courses, with the student's
//          own submission status attached (this powers "Recent Assignments")
// @route   GET /api/student/assignments
const getMyAssignments = asyncHandler(async (req, res) => {
  const courses = await Course.find({ enrolledStudents: req.user._id }).select('_id title');
  const courseIds = courses.map((c) => c._id);

  const assignments = await Assignment.find({ course: { $in: courseIds } })
    .populate('course', 'title')
    .sort({ dueDate: 1 });

  const submissions = await Submission.find({
    student: req.user._id,
    assignment: { $in: assignments.map((a) => a._id) },
  });
  const submissionMap = Object.fromEntries(submissions.map((s) => [s.assignment.toString(), s]));

  const data = assignments.map((a) => {
    const submission = submissionMap[a._id.toString()];
    return {
      _id: a._id,
      title: a.title,
      description: a.description,
      course: a.course,
      dueDate: a.dueDate,
      maxMarks: a.maxMarks,
      skillCoinsReward: a.skillCoinsReward,
      attachmentUrl: a.attachmentUrl,
      submissionStatus: submission ? submission.status : 'Pending',
      marksAwarded: submission?.marksAwarded ?? null,
      feedback: submission?.feedback ?? '',
    };
  });

  res.json({ success: true, data });
});

// @desc    Submit (or resubmit while still pending review) an assignment
// @route   POST /api/student/assignments/:id/submit  (multipart field: "file")
const submitAssignment = asyncHandler(async (req, res) => {
  const assignment = await Assignment.findById(req.params.id);
  if (!assignment) {
    res.status(404);
    throw new Error('Assignment not found');
  }
  await assertEnrolled(assignment.course, req.user._id);

  if (!req.file) {
    res.status(400);
    throw new Error('No file uploaded');
  }

  const fileUrl = `/uploads/submissions/${req.file.filename}`;

  let submission = await Submission.findOne({ assignment: assignment._id, student: req.user._id });

  if (submission && ['Approved', 'Rejected', 'Reviewed'].includes(submission.status)) {
    res.status(400);
    throw new Error('This assignment has already been reviewed and cannot be resubmitted');
  }

  if (submission) {
    submission.fileUrl = fileUrl;
    submission.submittedAt = new Date();
    submission.status = 'Submitted';
    await submission.save();
  } else {
    submission = await Submission.create({
      assignment: assignment._id,
      student: req.user._id,
      fileUrl,
      status: 'Submitted',
    });
  }

  await notify(assignment.mentor, {
    title: 'New assignment submission',
    message: `${req.user.name} submitted "${assignment.title}"`,
    type: 'assignment',
  });

  res.status(201).json({ success: true, data: submission });
});

/* ------------------------------------------------------------------ */
/*  QUIZZES — view + attempt                                           */
/* ------------------------------------------------------------------ */

// @route   GET /api/student/courses/:courseId/quizzes
const getCourseQuizzes = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  await assertEnrolled(courseId, req.user._id);

  const quizzes = await Quiz.find({ course: courseId, status: 'active' }).select(
    'title description timeLimitMinutes skillCoinsReward questions'
  );

  // This student's most recent score per quiz, so the page can show "last score" after a reload
  const attempts = await QuizAttempt.find({
    student: req.user._id,
    quiz: { $in: quizzes.map((q) => q._id) },
  })
    .sort({ createdAt: -1 })
    .select('quiz scorePercent');
  const lastScore = {};
  attempts.forEach((a) => {
    if (lastScore[a.quiz.toString()] === undefined) lastScore[a.quiz.toString()] = a.scorePercent;
  });

  // Strip correct answers before sending to the client
  const sanitized = quizzes.map((q) => ({
    _id: q._id,
    title: q.title,
    description: q.description,
    timeLimitMinutes: q.timeLimitMinutes,
    skillCoinsReward: q.skillCoinsReward,
    totalQuestions: q.questions.length,
    lastScorePercent: lastScore[q._id.toString()] ?? null,
    questions: q.questions.map((ques) => ({
      _id: ques._id,
      questionText: ques.questionText,
      options: ques.options.map((o, idx) => ({ index: idx, text: o.text })),
    })),
  }));

  res.json({ success: true, data: sanitized });
});

// @desc    Submit a quiz attempt -> grades it and awards Skill Coins once
// @route   POST /api/student/quizzes/:id/submit
// @body    { answers: [{ questionId, selectedOptionIndex }] }
// Returns the attempt plus a `review` showing the correct answer for every question
// (safe to reveal now, because the attempt is already saved).
const submitQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) {
    res.status(404);
    throw new Error('Quiz not found');
  }
  await assertEnrolled(quiz.course, req.user._id);

  const { answers = [] } = req.body;
  const { gradedAnswers, correctCount, totalQuestions, scorePercent } = gradeAnswers(quiz.questions, answers);

  // Only award coins on a student's FIRST attempt at this quiz, to prevent farming
  const priorAttempt = await QuizAttempt.findOne({ quiz: quiz._id, student: req.user._id });
  let coinsAwarded = 0;
  if (!priorAttempt && scorePercent >= 50) {
    coinsAwarded = quiz.skillCoinsReward;
    await awardCoins(req.user._id, coinsAwarded, 'earn', 'Quiz Completed', `"${quiz.title}" (${scorePercent}%)`);
  }

  const attempt = await QuizAttempt.create({
    quiz: quiz._id,
    student: req.user._id,
    answers: gradedAnswers,
    correctCount,
    totalQuestions,
    scorePercent,
    coinsAwarded,
  });

  const pickedByQuestion = Object.fromEntries(gradedAnswers.map((a) => [a.questionId.toString(), a.selectedOptionIndex]));
  const review = quiz.questions.map((q) => {
    const picked = pickedByQuestion[q._id.toString()];
    const correctIndex = q.options.findIndex((o) => o.isCorrect);
    return {
      questionText: q.questionText,
      options: q.options.map((o) => o.text),
      selectedIndex: picked === undefined ? null : picked,
      correctIndex,
      isCorrect: picked === correctIndex,
    };
  });

  res.status(201).json({ success: true, data: { ...attempt.toObject(), review } });
});

/* ------------------------------------------------------------------ */
/*  ATTENDANCE — own record                                             */
/* ------------------------------------------------------------------ */

// @route   GET /api/student/attendance/:courseId
const getMyAttendance = asyncHandler(async (req, res) => {
  const { courseId } = req.params;
  await assertEnrolled(courseId, req.user._id);

  const sessions = await Attendance.find({ course: courseId, 'records.student': req.user._id }).sort({ date: -1 });

  const data = sessions.map((s) => {
    const record = s.records.find((r) => r.student.toString() === req.user._id.toString());
    return { date: s.date, sessionTitle: s.sessionTitle, status: record?.status || 'Absent' };
  });

  const presentCount = data.filter((d) => d.status === 'Present').length;
  const attendancePercent = data.length ? Math.round((presentCount / data.length) * 100) : 0;

  res.json({ success: true, data: { sessions: data, attendancePercent } });
});

/* ------------------------------------------------------------------ */
/*  CERTIFICATES — own record                                           */
/* ------------------------------------------------------------------ */

// @route   GET /api/student/certificates
const getMyCertificates = asyncHandler(async (req, res) => {
  const certificates = await Certificate.find({ student: req.user._id }).populate('course', 'title thumbnail');
  res.json({ success: true, data: certificates });
});

/* ------------------------------------------------------------------ */
/*  SKILL COINS — breakdown, history, redeem                            */
/* ------------------------------------------------------------------ */

// @route   GET /api/student/skill-coins
const getMySkillCoins = asyncHandler(async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  const [transactions, total, student] = await Promise.all([
    Transaction.find({ student: req.user._id }).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    Transaction.countDocuments({ student: req.user._id }),
    User.findById(req.user._id).select('skillCoins'),
  ]);

  res.json({
    success: true,
    data: { availableCoins: student.skillCoins, transactions },
    pagination: { total, page: Number(page), pages: Math.ceil(total / limit) },
  });
});

// @route   GET /api/student/rewards
const getRewardsCatalog = asyncHandler(async (req, res) => {
  const rewards = await RewardItem.find({ isActive: true }).sort({ coinCost: 1 });
  res.json({ success: true, data: rewards });
});

// @desc    Redeem Skill Coins for a reward item
// @route   POST /api/student/rewards/:id/redeem
const redeemReward = asyncHandler(async (req, res) => {
  const reward = await RewardItem.findOne({ _id: req.params.id, isActive: true });
  if (!reward) {
    res.status(404);
    throw new Error('Reward not found or no longer available');
  }
  if (reward.stock === 0) {
    res.status(400);
    throw new Error('This reward is out of stock');
  }

  const student = await User.findById(req.user._id);
  if (student.skillCoins < reward.coinCost) {
    res.status(400);
    throw new Error('Not enough Skill Coins for this reward');
  }

  const result = await awardCoins(req.user._id, reward.coinCost, 'redeem', 'Reward Redemption', reward.title);

  if (reward.stock > 0) {
    reward.stock -= 1;
    await reward.save();
  }

  const redemption = await Redemption.create({
    student: req.user._id,
    rewardItem: reward._id,
    coinsSpent: reward.coinCost,
    transaction: result.transaction._id,
  });

  res.status(201).json({ success: true, data: { redemption, newBalance: result.newBalance } });
});

// @route   GET /api/student/redemptions
const getMyRedemptions = asyncHandler(async (req, res) => {
  const redemptions = await Redemption.find({ student: req.user._id })
    .populate('rewardItem', 'title imageUrl category')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: redemptions });
});

/* ------------------------------------------------------------------ */
/*  ANNOUNCEMENTS — student-facing feed                                 */
/* ------------------------------------------------------------------ */

// @route   GET /api/student/announcements
const getMyAnnouncements = asyncHandler(async (req, res) => {
  const announcements = await Announcement.find({
    audience: { $in: ['all', 'students'] },
    $or: [{ expiresAt: null }, { expiresAt: { $gte: new Date() } }],
  })
    .populate('createdBy', 'name role')
    .sort({ isPinned: -1, createdAt: -1 });
  res.json({ success: true, data: announcements });
});

/* ------------------------------------------------------------------ */
/*  NOTIFICATIONS                                                       */
/* ------------------------------------------------------------------ */

// @route   GET /api/student/notifications
const getMyNotifications = asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
  const unreadCount = await Notification.countDocuments({ user: req.user._id, isRead: false });
  res.json({ success: true, data: notifications, unreadCount });
});

// @route   PUT /api/student/notifications/:id/read
const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { isRead: true } },
    { new: true }
  );
  if (!notification) {
    res.status(404);
    throw new Error('Notification not found');
  }
  res.json({ success: true, data: notification });
});

// @route   PUT /api/student/notifications/read-all
const markAllNotificationsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany({ user: req.user._id, isRead: false }, { $set: { isRead: true } });
  res.json({ success: true, message: 'All notifications marked as read' });
});

/* ------------------------------------------------------------------ */
/*  CALENDAR — aggregated view of live classes + assignment due dates   */
/* ------------------------------------------------------------------ */

// @route   GET /api/student/calendar?from=&to=
const getCalendar = asyncHandler(async (req, res) => {
  const from = req.query.from ? new Date(req.query.from) : new Date();
  const to = req.query.to ? new Date(req.query.to) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const courses = await Course.find({ enrolledStudents: req.user._id }).select('_id');
  const courseIds = courses.map((c) => c._id);

  const [liveClasses, assignments, attendanceSessions] = await Promise.all([
    LiveClass.find({ course: { $in: courseIds }, date: { $gte: from, $lte: to } })
      .populate('course', 'title')
      .populate('mentor', 'name'),
    Assignment.find({ course: { $in: courseIds }, dueDate: { $gte: from, $lte: to } }).populate('course', 'title'),
    Attendance.find({ course: { $in: courseIds }, date: { $gte: from, $lte: to } }).populate('course', 'title'),
  ]);

  const events = [
    ...liveClasses.map((c) => ({
      type: 'live_class',
      title: c.title,
      date: c.date,
      startTime: c.startTime,
      endTime: c.endTime,
      course: c.course?.title,
      mentor: c.mentor?.name,
      meetingLink: c.meetingLink,
    })),
    ...assignments.map((a) => ({
      type: 'assignment_due',
      title: a.title,
      date: a.dueDate,
      course: a.course?.title,
    })),
    ...attendanceSessions.map((s) => ({
      type: 'class_session',
      title: s.sessionTitle || 'Class Session',
      date: s.date,
      course: s.course?.title,
    })),
  ].sort((a, b) => new Date(a.date) - new Date(b.date));

  res.json({ success: true, data: events });
});

/* ------------------------------------------------------------------ */
/*  INTERNSHIP TRACKER — own record                                     */
/* ------------------------------------------------------------------ */

// @route   GET /api/student/internship
const getMyInternship = asyncHandler(async (req, res) => {
  const internships = await Internship.find({ student: req.user._id }).sort({ createdAt: -1 });
  res.json({ success: true, data: internships });
});

module.exports = {
  assertEnrolled,
  getDashboard,
  getMyCourses,
  getOverallProgress,
  getLessons,
  completeLesson,
  getMyAssignments,
  submitAssignment,
  getCourseQuizzes,
  submitQuiz,
  getMyAttendance,
  getMyCertificates,
  getMySkillCoins,
  getRewardsCatalog,
  redeemReward,
  getMyRedemptions,
  getMyAnnouncements,
  getMyNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getCalendar,
  getMyInternship,
};