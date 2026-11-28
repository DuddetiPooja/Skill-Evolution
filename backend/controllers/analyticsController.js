const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const Course = require('../models/Course');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Attendance = require('../models/Attendance');

// Helper: build a date range for the last N days
const lastNDays = (n) => {
  const dates = [];
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    d.setHours(0, 0, 0, 0);
    dates.push(d);
  }
  return dates;
};

/* ------------------------------------------------------------------ */
/*  STUDENT GROWTH — new signups over time                             */
/* ------------------------------------------------------------------ */
// @route   GET /api/admin/analytics/student-growth?range=30
const studentGrowth = asyncHandler(async (req, res) => {
  const range = Number(req.query.range) || 30;
  const since = new Date();
  since.setDate(since.getDate() - range);

  const raw = await User.aggregate([
    { $match: { role: 'student', createdAt: { $gte: since } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        newStudents: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Fill gaps with zero so the chart has a continuous line
  const days = lastNDays(range).map((d) => d.toISOString().slice(0, 10));
  const map = Object.fromEntries(raw.map((r) => [r._id, r.newStudents]));
  let cumulative = await User.countDocuments({ role: 'student', createdAt: { $lt: since } });

  const data = days.map((day) => {
    cumulative += map[day] || 0;
    return { date: day, newStudents: map[day] || 0, totalStudents: cumulative };
  });

  res.json({ success: true, data });
});

/* ------------------------------------------------------------------ */
/*  REVENUE — from paid course enrollments                             */
/* ------------------------------------------------------------------ */
// @route   GET /api/admin/analytics/revenue?range=30
// Note: this assumes enrollment timestamps are tracked via the Course
// enrolledStudents array combined with course price. For precise per-
// enrollment dates in production, add an Enrollment model with its own
// createdAt; this aggregation gives a course-level revenue breakdown.
const revenue = asyncHandler(async (req, res) => {
  const courses = await Course.find({ isFree: false }).select('title price enrolledStudents category');

  const byCourse = courses.map((c) => ({
    course: c.title,
    category: c.category,
    price: c.price,
    enrollments: c.enrolledStudents.length,
    revenue: c.price * c.enrolledStudents.length,
  }));

  const totalRevenue = byCourse.reduce((sum, c) => sum + c.revenue, 0);
  const totalEnrollments = byCourse.reduce((sum, c) => sum + c.enrollments, 0);

  const byCategory = Object.values(
    byCourse.reduce((acc, c) => {
      acc[c.category] = acc[c.category] || { category: c.category, revenue: 0 };
      acc[c.category].revenue += c.revenue;
      return acc;
    }, {})
  );

  res.json({
    success: true,
    data: { totalRevenue, totalEnrollments, byCourse, byCategory },
  });
});

/* ------------------------------------------------------------------ */
/*  COURSE PROGRESS — avg completion % per course                      */
/* ------------------------------------------------------------------ */
// @route   GET /api/admin/analytics/course-progress
const courseProgress = asyncHandler(async (req, res) => {
  const Lesson = require('../models/Lesson');

  const courses = await Course.find().select('title totalLessons enrolledStudents');

  const data = await Promise.all(
    courses.map(async (course) => {
      const lessons = await Lesson.find({ course: course._id }).select('completedBy');
      const totalLessons = lessons.length || course.totalLessons || 1;
      const enrolledCount = course.enrolledStudents.length || 1;

      const totalCompletions = lessons.reduce((sum, l) => sum + l.completedBy.length, 0);
      const avgProgress = Math.round((totalCompletions / (totalLessons * enrolledCount)) * 100) || 0;

      return {
        course: course.title,
        enrolledStudents: course.enrolledStudents.length,
        totalLessons,
        avgProgressPercent: Math.min(avgProgress, 100),
      };
    })
  );

  res.json({ success: true, data });
});

/* ------------------------------------------------------------------ */
/*  ASSIGNMENT COMPLETION — submission rate per assignment              */
/* ------------------------------------------------------------------ */
// @route   GET /api/admin/analytics/assignment-completion
const assignmentCompletion = asyncHandler(async (req, res) => {
  const assignments = await Assignment.find().populate('course', 'title enrolledStudents');

  const data = await Promise.all(
    assignments.map(async (a) => {
      const submittedCount = await Submission.countDocuments({ assignment: a._id });
      const reviewedCount = await Submission.countDocuments({ assignment: a._id, status: { $in: ['Reviewed', 'Approved', 'Rejected'] } });
      const eligibleStudents = a.course?.enrolledStudents?.length || 0;
      const completionRate = eligibleStudents ? Math.round((submittedCount / eligibleStudents) * 100) : 0;

      return {
        assignment: a.title,
        course: a.course?.title || 'N/A',
        dueDate: a.dueDate,
        eligibleStudents,
        submittedCount,
        reviewedCount,
        completionRate,
      };
    })
  );

  res.json({ success: true, data });
});

/* ------------------------------------------------------------------ */
/*  ACTIVE STUDENTS — daily/weekly active based on lastActiveDate       */
/* ------------------------------------------------------------------ */
// @route   GET /api/admin/analytics/active-students?range=30
const activeStudents = asyncHandler(async (req, res) => {
  const range = Number(req.query.range) || 30;
  const since = new Date();
  since.setDate(since.getDate() - range);

  const raw = await User.aggregate([
    { $match: { role: 'student', lastActiveDate: { $gte: since } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$lastActiveDate' } },
        activeCount: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const days = lastNDays(range).map((d) => d.toISOString().slice(0, 10));
  const map = Object.fromEntries(raw.map((r) => [r._id, r.activeCount]));
  const data = days.map((day) => ({ date: day, activeStudents: map[day] || 0 }));

  const today = new Date().toISOString().slice(0, 10);
  const last7 = days.slice(-7);
  const dau = map[today] || 0;
  const wau = await User.countDocuments({
    role: 'student',
    lastActiveDate: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
  });

  res.json({ success: true, data, summary: { dau, wau } });
});

/* ------------------------------------------------------------------ */
/*  COMBINED REPORTS — general exportable report data                  */
/* ------------------------------------------------------------------ */
// @route   GET /api/admin/reports/summary
const reportsSummary = asyncHandler(async (req, res) => {
  const [
    totalStudents,
    totalMentors,
    totalCourses,
    totalAssignments,
    totalSubmissions,
    attendanceSessions,
  ] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'mentor' }),
    Course.countDocuments(),
    Assignment.countDocuments(),
    Submission.countDocuments(),
    Attendance.countDocuments(),
  ]);

  res.json({
    success: true,
    data: {
      totalStudents,
      totalMentors,
      totalCourses,
      totalAssignments,
      totalSubmissions,
      attendanceSessions,
      generatedAt: new Date(),
    },
  });
});

module.exports = {
  studentGrowth,
  revenue,
  courseProgress,
  assignmentCompletion,
  activeStudents,
  reportsSummary,
};
