const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const Course = require('../models/Course');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');
const Transaction = require('../models/Transaction');
const Certificate = require('../models/Certificate');
const Announcement = require('../models/Announcement');
const Attendance = require('../models/Attendance');
const LiveClass = require('../models/LiveClass');
const Internship = require('../models/Internship');
const RewardItem = require('../models/RewardItem');
const Notification = require('../models/Notification');
const generateToken = require('../utils/generateToken');
const { notify, notifyMany } = require('../utils/notify');

/* ------------------------------------------------------------------ */
/*  DASHBOARD OVERVIEW                                                 */
/* ------------------------------------------------------------------ */

// @desc    Admin dashboard summary cards
// @route   GET /api/admin/dashboard
// @access  Admin
const getDashboardStats = asyncHandler(async (req, res) => {
  const [totalStudents, totalMentors, totalCourses, publishedCourses] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'mentor' }),
    Course.countDocuments(),
    Course.countDocuments({ status: 'published' }),
  ]);

  const startOfMonth = new Date();
  startOfMonth.setDate(1);
  startOfMonth.setHours(0, 0, 0, 0);

  const [newStudentsThisMonth, assignmentsThisWeek, pendingReviews, coinsIssuedAgg] = await Promise.all([
    User.countDocuments({ role: 'student', createdAt: { $gte: startOfMonth } }),
    Assignment.countDocuments({ createdAt: { $gte: startOfMonth } }),
    Submission.countDocuments({ status: 'Submitted' }),
    Transaction.aggregate([
      { $match: { type: 'earn' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
  ]);

  res.json({
    success: true,
    data: {
      totalStudents,
      totalMentors,
      totalCourses,
      publishedCourses,
      newStudentsThisMonth,
      assignmentsThisWeek,
      pendingReviews,
      totalSkillCoinsIssued: coinsIssuedAgg[0]?.total || 0,
    },
  });
});

/* ------------------------------------------------------------------ */
/*  STUDENTS                                                           */
/* ------------------------------------------------------------------ */

// @desc    List students (paginated, searchable, filterable)
// @route   GET /api/admin/students
// @access  Admin
const getStudents = asyncHandler(async (req, res) => {
  const { search = '', status, page = 1, limit = 20 } = req.query;

  const filter = { role: 'student' };
  if (status) filter.status = status;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [students, total] = await Promise.all([
    User.find(filter)
      .select('-password')
      .populate('coursesEnrolled', 'title')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit)),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: students,
    pagination: { total, page: Number(page), pages: Math.ceil(total / limit) },
  });
});

// @desc    Get single student with progress details
// @route   GET /api/admin/students/:id
// @access  Admin
const getStudentById = asyncHandler(async (req, res) => {
  const student = await User.findOne({ _id: req.params.id, role: 'student' })
    .select('-password')
    .populate('coursesEnrolled', 'title thumbnail totalLessons');

  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }

  const [submissions, attendanceSessions, certificates, transactions] = await Promise.all([
    Submission.find({ student: student._id }).populate('assignment', 'title maxMarks'),
    Attendance.find({ 'records.student': student._id }),
    Certificate.find({ student: student._id }).populate('course', 'title'),
    Transaction.find({ student: student._id }).sort({ createdAt: -1 }).limit(20),
  ]);

  const presentCount = attendanceSessions.filter((s) =>
    s.records.some((r) => r.student.toString() === student._id.toString() && r.status === 'Present')
  ).length;
  const attendancePercent = attendanceSessions.length
    ? Math.round((presentCount / attendanceSessions.length) * 100)
    : 0;

  res.json({
    success: true,
    data: { student, submissions, certificates, transactions, attendancePercent },
  });
});

// @desc    Create a student (admin-added)
// @route   POST /api/admin/students
// @access  Admin
const createStudent = asyncHandler(async (req, res) => {
  const { name, email, password, phone } = req.body;
  const exists = await User.findOne({ email });
  if (exists) {
    res.status(400);
    throw new Error('Email already registered');
  }
  const student = await User.create({ name, email, password, phone, role: 'student' });
  res.status(201).json({ success: true, data: student });
});

// @desc    Update a student
// @route   PUT /api/admin/students/:id
// @access  Admin
const updateStudent = asyncHandler(async (req, res) => {
  const { name, phone, status, avatar } = req.body;
  const student = await User.findOneAndUpdate(
    { _id: req.params.id, role: 'student' },
    { $set: { name, phone, status, avatar } },
    { new: true, runValidators: true }
  ).select('-password');

  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }
  res.json({ success: true, data: student });
});

// @desc    Delete / deactivate a student
// @route   DELETE /api/admin/students/:id
// @access  Admin
const deleteStudent = asyncHandler(async (req, res) => {
  const student = await User.findOneAndDelete({ _id: req.params.id, role: 'student' });
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }
  res.json({ success: true, message: 'Student removed' });
});

/* ------------------------------------------------------------------ */
/*  MENTORS                                                             */
/* ------------------------------------------------------------------ */

// @desc    List mentors
// @route   GET /api/admin/mentors
// @access  Admin
const getMentors = asyncHandler(async (req, res) => {
  const { search = '', status, page = 1, limit = 20 } = req.query;

  const filter = { role: 'mentor' };
  if (status) filter.status = status;
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [mentors, total] = await Promise.all([
    User.find(filter)
      .select('-password')
      .populate('coursesTeaching', 'title enrolledStudents')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit)),
    User.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: mentors,
    pagination: { total, page: Number(page), pages: Math.ceil(total / limit) },
  });
});

// @desc    Create a mentor account
// @route   POST /api/admin/mentors
// @access  Admin
const createMentor = asyncHandler(async (req, res) => {
  const { name, email, password, phone, expertise, bio } = req.body;
  const exists = await User.findOne({ email });
  if (exists) {
    res.status(400);
    throw new Error('Email already registered');
  }
  const mentor = await User.create({
    name,
    email,
    password,
    phone,
    expertise,
    bio,
    role: 'mentor',
  });
  res.status(201).json({
    success: true,
    data: {
      _id: mentor._id,
      name: mentor.name,
      email: mentor.email,
      role: mentor.role,
      token: generateToken(mentor._id, mentor.role), // returned once so admin can share credentials
    },
  });
});

// @desc    Update a mentor
// @route   PUT /api/admin/mentors/:id
// @access  Admin
const updateMentor = asyncHandler(async (req, res) => {
  const { name, phone, status, expertise, bio, avatar } = req.body;
  const mentor = await User.findOneAndUpdate(
    { _id: req.params.id, role: 'mentor' },
    { $set: { name, phone, status, expertise, bio, avatar } },
    { new: true, runValidators: true }
  ).select('-password');

  if (!mentor) {
    res.status(404);
    throw new Error('Mentor not found');
  }
  res.json({ success: true, data: mentor });
});

// @desc    Delete a mentor
// @route   DELETE /api/admin/mentors/:id
// @access  Admin
const deleteMentor = asyncHandler(async (req, res) => {
  const mentor = await User.findOneAndDelete({ _id: req.params.id, role: 'mentor' });
  if (!mentor) {
    res.status(404);
    throw new Error('Mentor not found');
  }
  res.json({ success: true, message: 'Mentor removed' });
});

/* ------------------------------------------------------------------ */
/*  COURSES                                                             */
/* ------------------------------------------------------------------ */

// @desc    List all courses
// @route   GET /api/admin/courses
// @access  Admin
const getCourses = asyncHandler(async (req, res) => {
  const { search = '', status, category, page = 1, limit = 20 } = req.query;

  const filter = {};
  if (status) filter.status = status;
  if (category) filter.category = category;
  if (search) filter.title = { $regex: search, $options: 'i' };

  const skip = (Number(page) - 1) * Number(limit);
  const [courses, total] = await Promise.all([
    Course.find(filter)
      .populate('mentor', 'name email avatar')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit)),
    Course.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: courses,
    pagination: { total, page: Number(page), pages: Math.ceil(total / limit) },
  });
});

// @desc    Create a course and assign a mentor
// @route   POST /api/admin/courses
// @access  Admin
const createCourse = asyncHandler(async (req, res) => {
  const { title, description, category, mentor, price, isFree, level, thumbnail } = req.body;

  const mentorExists = await User.findOne({ _id: mentor, role: 'mentor' });
  if (!mentorExists) {
    res.status(400);
    throw new Error('Assigned mentor not found');
  }

  const course = await Course.create({
    title,
    description,
    category,
    mentor,
    price,
    isFree,
    level,
    thumbnail,
  });

  await User.findByIdAndUpdate(mentor, { $addToSet: { coursesTeaching: course._id } });

  res.status(201).json({ success: true, data: course });
});

// @desc    Update a course (edit details, publish/archive, reassign mentor)
// @route   PUT /api/admin/courses/:id
// @access  Admin
const updateCourse = asyncHandler(async (req, res) => {
  const course = await Course.findByIdAndUpdate(req.params.id, { $set: req.body }, {
    new: true,
    runValidators: true,
  });
  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }
  res.json({ success: true, data: course });
});

// @desc    Delete a course
// @route   DELETE /api/admin/courses/:id
// @access  Admin
const deleteCourse = asyncHandler(async (req, res) => {
  const course = await Course.findByIdAndDelete(req.params.id);
  if (!course) {
    res.status(404);
    throw new Error('Course not found');
  }
  res.json({ success: true, message: 'Course removed' });
});

// @desc    Enroll a student in a course
// @route   POST /api/admin/courses/:id/enroll
// @body    { studentId }
const enrollStudent = asyncHandler(async (req, res) => {
  const { studentId } = req.body;
  const [course, student] = await Promise.all([
    Course.findById(req.params.id),
    User.findOne({ _id: studentId, role: 'student' }),
  ]);
  if (!course || !student) {
    res.status(404);
    throw new Error('Course or student not found');
  }
  await Course.updateOne({ _id: course._id }, { $addToSet: { enrolledStudents: student._id } });
  await User.updateOne({ _id: student._id }, { $addToSet: { coursesEnrolled: course._id } });
  await notify(student._id, {
    title: 'Enrolled in a new course',
    message: `You have been enrolled in "${course.title}"`,
    type: 'system',
  });
  res.status(201).json({ success: true, message: 'Student enrolled' });
});

// @desc    Remove a student from a course
// @route   DELETE /api/admin/courses/:id/enroll/:studentId
const unenrollStudent = asyncHandler(async (req, res) => {
  const { id, studentId } = req.params;
  await Course.updateOne({ _id: id }, { $pull: { enrolledStudents: studentId } });
  await User.updateOne({ _id: studentId }, { $pull: { coursesEnrolled: id } });
  res.json({ success: true, message: 'Student removed from course' });
});

/* ------------------------------------------------------------------ */
/*  SKILL COINS                                                         */
/* ------------------------------------------------------------------ */

// @desc    Get skill coin overview + recent transactions across all students
// @route   GET /api/admin/skill-coins
// @access  Admin
const getSkillCoinsOverview = asyncHandler(async (req, res) => {
  const { page = 1, limit = 30 } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  const [transactions, total, totals] = await Promise.all([
    Transaction.find()
      .populate('student', 'name email avatar')
      .populate('createdBy', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit)),
    Transaction.countDocuments(),
    Transaction.aggregate([
      { $group: { _id: '$type', total: { $sum: '$amount' } } },
    ]),
  ]);

  const earned = totals.find((t) => t._id === 'earn')?.total || 0;
  const redeemed = totals.find((t) => t._id === 'redeem')?.total || 0;

  res.json({
    success: true,
    data: transactions,
    summary: { totalEarned: earned, totalRedeemed: redeemed, netInCirculation: earned - redeemed },
    pagination: { total, page: Number(page), pages: Math.ceil(total / limit) },
  });
});

// @desc    Manually credit or debit a student's skill coins
// @route   POST /api/admin/skill-coins/adjust
// @access  Admin
const adjustSkillCoins = asyncHandler(async (req, res) => {
  const { studentId, amount, type, note } = req.body; // type: 'earn' | 'redeem'

  if (!['earn', 'redeem'].includes(type)) {
    res.status(400);
    throw new Error("type must be 'earn' or 'redeem'");
  }

  const student = await User.findOne({ _id: studentId, role: 'student' });
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }

  if (type === 'redeem' && student.skillCoins < amount) {
    res.status(400);
    throw new Error('Student does not have enough Skill Coins');
  }

  student.skillCoins += type === 'earn' ? amount : -amount;
  await student.save();

  const transaction = await Transaction.create({
    student: studentId,
    type,
    amount,
    reason: 'Manual Adjustment',
    note,
    createdBy: req.user._id,
  });

  res.status(201).json({ success: true, data: { transaction, newBalance: student.skillCoins } });
});

/* ------------------------------------------------------------------ */
/*  CERTIFICATES                                                        */
/* ------------------------------------------------------------------ */

// @desc    List issued certificates
// @route   GET /api/admin/certificates
// @access  Admin
const getCertificates = asyncHandler(async (req, res) => {
  const { search = '', page = 1, limit = 20 } = req.query;
  const skip = (Number(page) - 1) * Number(limit);

  const filter = {};
  if (search) filter.certificateId = { $regex: search, $options: 'i' };

  const [certificates, total] = await Promise.all([
    Certificate.find(filter)
      .populate('student', 'name email')
      .populate('course', 'title')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit)),
    Certificate.countDocuments(filter),
  ]);

  res.json({
    success: true,
    data: certificates,
    pagination: { total, page: Number(page), pages: Math.ceil(total / limit) },
  });
});

// @desc    Issue a certificate to a student for a completed course
// @route   POST /api/admin/certificates
// @access  Admin
const issueCertificate = asyncHandler(async (req, res) => {
  const { studentId, courseId, fileUrl } = req.body;

  const [student, course] = await Promise.all([
    User.findOne({ _id: studentId, role: 'student' }),
    Course.findById(courseId),
  ]);
  if (!student || !course) {
    res.status(404);
    throw new Error('Student or course not found');
  }

  const certificateId = `SE-CERT-${Date.now().toString(36).toUpperCase()}`;

  const certificate = await Certificate.create({
    student: studentId,
    course: courseId,
    certificateId,
    fileUrl,
    issuedBy: req.user._id,
  });

  await notify(studentId, {
    title: 'Certificate issued!',
    message: `You've earned a certificate for "${course.title}"`,
    type: 'certificate',
  });

  res.status(201).json({ success: true, data: certificate });
});

// @desc    Revoke / delete a certificate
// @route   DELETE /api/admin/certificates/:id
// @access  Admin
const revokeCertificate = asyncHandler(async (req, res) => {
  const cert = await Certificate.findByIdAndDelete(req.params.id);
  if (!cert) {
    res.status(404);
    throw new Error('Certificate not found');
  }
  res.json({ success: true, message: 'Certificate revoked' });
});

/* ------------------------------------------------------------------ */
/*  ANNOUNCEMENTS                                                       */
/* ------------------------------------------------------------------ */

// @desc    List announcements
// @route   GET /api/admin/announcements
// @access  Admin
const getAnnouncements = asyncHandler(async (req, res) => {
  const announcements = await Announcement.find()
    .populate('createdBy', 'name role')
    .sort({ isPinned: -1, createdAt: -1 });
  res.json({ success: true, data: announcements });
});

// @desc    Create an announcement
// @route   POST /api/admin/announcements
// @access  Admin
const createAnnouncement = asyncHandler(async (req, res) => {
  const { title, message, audience, isPinned, expiresAt } = req.body;
  const announcement = await Announcement.create({
    title,
    message,
    audience,
    isPinned,
    expiresAt,
    createdBy: req.user._id,
  });

  // Fan out a notification to whoever the announcement targets
  const roleFilter = audience === 'students' ? 'student' : audience === 'mentors' ? 'mentor' : { $in: ['student', 'mentor'] };
  const recipients = await User.find({ role: roleFilter }).select('_id');
  await notifyMany(
    recipients.map((r) => r._id),
    { title: `Announcement: ${title}`, message, type: 'announcement' }
  );

  res.status(201).json({ success: true, data: announcement });
});

// @desc    Update an announcement
// @route   PUT /api/admin/announcements/:id
// @access  Admin
const updateAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await Announcement.findByIdAndUpdate(req.params.id, { $set: req.body }, {
    new: true,
    runValidators: true,
  });
  if (!announcement) {
    res.status(404);
    throw new Error('Announcement not found');
  }
  res.json({ success: true, data: announcement });
});

// @desc    Delete an announcement
// @route   DELETE /api/admin/announcements/:id
// @access  Admin
const deleteAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await Announcement.findByIdAndDelete(req.params.id);
  if (!announcement) {
    res.status(404);
    throw new Error('Announcement not found');
  }
  res.json({ success: true, message: 'Announcement deleted' });
});

/* ------------------------------------------------------------------ */
/*  LIVE CLASSES — "Upcoming Live Classes" widget                       */
/* ------------------------------------------------------------------ */

// @route   GET /api/admin/live-classes
const getLiveClasses = asyncHandler(async (req, res) => {
  const { upcoming } = req.query;
  const filter = upcoming === 'true' ? { date: { $gte: new Date() } } : {};
  const classes = await LiveClass.find(filter)
    .populate('mentor', 'name avatar')
    .populate('course', 'title')
    .sort({ date: 1 });
  res.json({ success: true, data: classes });
});

// @route   POST /api/admin/live-classes
const createLiveClass = asyncHandler(async (req, res) => {
  const { title, course, mentor, date, startTime, endTime, meetingLink } = req.body;
  const liveClass = await LiveClass.create({ title, course, mentor, date, startTime, endTime, meetingLink });
  res.status(201).json({ success: true, data: liveClass });
});

// @route   PUT /api/admin/live-classes/:id
const updateLiveClass = asyncHandler(async (req, res) => {
  const liveClass = await LiveClass.findByIdAndUpdate(req.params.id, { $set: req.body }, {
    new: true,
    runValidators: true,
  });
  if (!liveClass) {
    res.status(404);
    throw new Error('Live class not found');
  }
  res.json({ success: true, data: liveClass });
});

// @route   DELETE /api/admin/live-classes/:id
const deleteLiveClass = asyncHandler(async (req, res) => {
  const liveClass = await LiveClass.findByIdAndDelete(req.params.id);
  if (!liveClass) {
    res.status(404);
    throw new Error('Live class not found');
  }
  res.json({ success: true, message: 'Live class removed' });
});

/* ------------------------------------------------------------------ */
/*  LEADERBOARD — ranks students by Skill Coins (weekly/all-time)       */
/* ------------------------------------------------------------------ */

// @route   GET /api/admin/leaderboard?period=week|month|all
const getLeaderboard = asyncHandler(async (req, res) => {
  const { period = 'all', limit = 10 } = req.query;

  if (period === 'all') {
    const top = await User.find({ role: 'student' })
      .select('name avatar skillCoins')
      .sort({ skillCoins: -1 })
      .limit(Number(limit));
    return res.json({ success: true, data: top });
  }

  // Weekly/monthly: sum "earn" transactions within the window, since raw skillCoins
  // is a lifetime balance and doesn't reset per period.
  const since = new Date();
  if (period === 'week') since.setDate(since.getDate() - 7);
  if (period === 'month') since.setMonth(since.getMonth() - 1);

  const ranked = await Transaction.aggregate([
    { $match: { type: 'earn', createdAt: { $gte: since } } },
    { $group: { _id: '$student', periodCoins: { $sum: '$amount' } } },
    { $sort: { periodCoins: -1 } },
    { $limit: Number(limit) },
    {
      $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'student' },
    },
    { $unwind: '$student' },
    {
      $project: {
        _id: '$student._id',
        name: '$student.name',
        avatar: '$student.avatar',
        periodCoins: 1,
      },
    },
  ]);

  res.json({ success: true, data: ranked });
});

/* ------------------------------------------------------------------ */
/*  INTERNSHIP TRACKER — admin/coordinator manages student pipelines    */
/* ------------------------------------------------------------------ */

// @route   GET /api/admin/internships?studentId=
const getInternships = asyncHandler(async (req, res) => {
  const { studentId } = req.query;
  const filter = studentId ? { student: studentId } : {};
  const internships = await Internship.find(filter).populate('student', 'name email avatar').sort({ createdAt: -1 });
  res.json({ success: true, data: internships });
});

// @route   POST /api/admin/internships
const createInternship = asyncHandler(async (req, res) => {
  const { studentId, company, role, notes } = req.body;
  const student = await User.findOne({ _id: studentId, role: 'student' });
  if (!student) {
    res.status(404);
    throw new Error('Student not found');
  }

  const internship = await Internship.create({
    student: studentId,
    company,
    role,
    notes,
    currentStage: 'Applied',
    stageDates: { Applied: new Date() },
    assignedBy: req.user._id,
  });

  await notify(studentId, {
    title: 'Internship application logged',
    message: `Your application to ${company} (${role}) is now being tracked`,
    type: 'system',
  });

  res.status(201).json({ success: true, data: internship });
});

// @desc    Move an internship to its next stage (Applied -> Shortlisted -> Onboarded -> In Progress -> Completed)
// @route   PUT /api/admin/internships/:id/stage
// @body    { stage }
const updateInternshipStage = asyncHandler(async (req, res) => {
  const { stage } = req.body;
  if (!Internship.STAGES.includes(stage)) {
    res.status(400);
    throw new Error(`Stage must be one of: ${Internship.STAGES.join(', ')}`);
  }

  const internship = await Internship.findById(req.params.id);
  if (!internship) {
    res.status(404);
    throw new Error('Internship record not found');
  }

  internship.currentStage = stage;
  internship.stageDates[stage] = new Date();
  await internship.save();

  await notify(internship.student, {
    title: 'Internship status updated',
    message: `Your internship at ${internship.company} moved to "${stage}"`,
    type: 'system',
  });

  res.json({ success: true, data: internship });
});

// @route   DELETE /api/admin/internships/:id
const deleteInternship = asyncHandler(async (req, res) => {
  const internship = await Internship.findByIdAndDelete(req.params.id);
  if (!internship) {
    res.status(404);
    throw new Error('Internship record not found');
  }
  res.json({ success: true, message: 'Internship record removed' });
});

/* ------------------------------------------------------------------ */
/*  REWARDS CATALOG — items students can redeem Skill Coins for         */
/* ------------------------------------------------------------------ */

// @route   GET /api/admin/rewards
const getRewards = asyncHandler(async (req, res) => {
  const rewards = await RewardItem.find().sort({ createdAt: -1 });
  res.json({ success: true, data: rewards });
});

// @route   POST /api/admin/rewards
const createReward = asyncHandler(async (req, res) => {
  const { title, description, coinCost, category, imageUrl, stock } = req.body;
  const reward = await RewardItem.create({ title, description, coinCost, category, imageUrl, stock });
  res.status(201).json({ success: true, data: reward });
});

// @route   PUT /api/admin/rewards/:id
const updateReward = asyncHandler(async (req, res) => {
  const reward = await RewardItem.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
  if (!reward) {
    res.status(404);
    throw new Error('Reward not found');
  }
  res.json({ success: true, data: reward });
});

// @route   DELETE /api/admin/rewards/:id
const deleteReward = asyncHandler(async (req, res) => {
  const reward = await RewardItem.findByIdAndDelete(req.params.id);
  if (!reward) {
    res.status(404);
    throw new Error('Reward not found');
  }
  res.json({ success: true, message: 'Reward removed' });
});

/* ------------------------------------------------------------------ */
/*  NOTIFICATIONS — admin can broadcast a system notification directly  */
/* ------------------------------------------------------------------ */

// @route   POST /api/admin/notifications/broadcast
// @body    { title, message, audience: 'all'|'students'|'mentors', link? }
const broadcastNotification = asyncHandler(async (req, res) => {
  const { title, message, audience = 'all', link = '' } = req.body;
  const roleFilter = audience === 'students' ? 'student' : audience === 'mentors' ? 'mentor' : { $in: ['student', 'mentor'] };
  const recipients = await User.find({ role: roleFilter }).select('_id');

  await notifyMany(
    recipients.map((r) => r._id),
    { title, message, type: 'system', link }
  );

  res.status(201).json({ success: true, message: `Notification sent to ${recipients.length} users` });
});

module.exports = {
  getDashboardStats,
  getStudents,
  getStudentById,
  createStudent,
  updateStudent,
  deleteStudent,
  getMentors,
  createMentor,
  updateMentor,
  deleteMentor,
  getCourses,
  createCourse,
  updateCourse,
  deleteCourse,
  enrollStudent,
  unenrollStudent,
  getSkillCoinsOverview,
  adjustSkillCoins,
  getCertificates,
  issueCertificate,
  revokeCertificate,
  getAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  getLiveClasses,
  createLiveClass,
  updateLiveClass,
  deleteLiveClass,
  getLeaderboard,
  getInternships,
  createInternship,
  updateInternshipStage,
  deleteInternship,
  getRewards,
  createReward,
  updateReward,
  deleteReward,
  broadcastNotification,
};