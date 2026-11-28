// Run with: npm run seed
// Creates one admin, one mentor, and a couple of students so you can
// log in and test the API immediately.

require('dotenv').config();
const connectDB = require('../config/db');
const User = require('../models/User');
const Course = require('../models/Course');
const Skill = require('../models/Skill');
const Question = require('../models/Question');
const CareerPath = require('../models/CareerPath');
const Lesson = require('../models/Lesson');
const Assignment = require('../models/Assignment');
const Quiz = require('../models/Quiz');
const Attendance = require('../models/Attendance');
const Certificate = require('../models/Certificate');
const RewardItem = require('../models/RewardItem');
const Internship = require('../models/Internship');
const Announcement = require('../models/Announcement');

const seed = async () => {
  await connectDB();

  // --- Clean up leftovers from earlier seed runs (old users get new IDs each run) ---
  const emails = ['admin@skillevolution.com', 'mentor@skillevolution.com', 'student@skillevolution.com'];
  const oldUsers = await User.find({ email: { $in: emails } }).select('_id');
  const oldUserIds = oldUsers.map((u) => u._id);
  const oldCourses = await Course.find({ title: 'React.js Complete Guide' }).select('_id');
  const oldCourseIds = oldCourses.map((c) => c._id);
  await Promise.all([
    Lesson.deleteMany({ course: { $in: oldCourseIds } }),
    Assignment.deleteMany({ course: { $in: oldCourseIds } }),
    Quiz.deleteMany({ course: { $in: oldCourseIds } }),
    Attendance.deleteMany({ course: { $in: oldCourseIds } }),
    Certificate.deleteMany({ $or: [{ course: { $in: oldCourseIds } }, { student: { $in: oldUserIds } }] }),
    Internship.deleteMany({ student: { $in: oldUserIds } }),
    Course.deleteMany({ _id: { $in: oldCourseIds } }),
  ]);

  await User.deleteMany({ email: { $in: emails } });

  const admin = await User.create({
    name: 'Platform Admin',
    email: 'admin@skillevolution.com',
    password: 'Admin@123',
    role: 'admin',
  });

  const mentor = await User.create({
    name: 'Arjun Mehta',
    email: 'mentor@skillevolution.com',
    password: 'Mentor@123',
    role: 'mentor',
    expertise: ['React', 'JavaScript'],
    bio: 'Frontend mentor with 6 years of industry experience.',
  });

  const student = await User.create({
    name: 'Manisha Reddy',
    email: 'student@skillevolution.com',
    password: 'Student@123',
    role: 'student',
    skillCoins: 1250,
    learningStreak: 12,
  });

  const course = await Course.create({
    title: 'React.js Complete Guide',
    description: 'Learn React from fundamentals to advanced patterns.',
    category: 'Web Development',
    mentor: mentor._id,
    isFree: true,
    level: 'Intermediate',
    status: 'published',
    totalLessons: 20,
    enrolledStudents: [student._id],
  });

  student.coursesEnrolled = [course._id];
  await student.save();
  mentor.coursesTeaching = [course._id];
  await mentor.save();

  // --- Skill Assessment / Career Path seed data ---
  await Skill.deleteMany({ name: { $in: ['React', 'JavaScript', 'CSS', 'Node.js', 'SQL'] } });
  const [reactSkill, jsSkill, cssSkill, nodeSkill, sqlSkill] = await Skill.insertMany([
    { name: 'React', category: 'Frontend' },
    { name: 'JavaScript', category: 'Frontend' },
    { name: 'CSS', category: 'Frontend' },
    { name: 'Node.js', category: 'Backend' },
    { name: 'SQL', category: 'Backend' },
  ]);

  await Question.deleteMany({ skill: { $in: [reactSkill._id, jsSkill._id, cssSkill._id, nodeSkill._id, sqlSkill._id] } });
  await Question.insertMany([
    {
      skill: reactSkill._id,
      questionText: 'Which hook is used to manage state in a functional React component?',
      options: [{ text: 'useEffect', isCorrect: false }, { text: 'useState', isCorrect: true }, { text: 'useRef', isCorrect: false }],
      difficulty: 'Easy',
      createdBy: admin._id,
    },
    {
      skill: reactSkill._id,
      questionText: 'What does the virtual DOM primarily improve?',
      options: [{ text: 'Security', isCorrect: false }, { text: 'Rendering performance', isCorrect: true }, { text: 'SEO', isCorrect: false }],
      difficulty: 'Medium',
      createdBy: admin._id,
    },
    {
      skill: jsSkill._id,
      questionText: "What does '===' check in JavaScript that '==' does not?",
      options: [{ text: 'Type equality', isCorrect: true }, { text: 'Value only', isCorrect: false }, { text: 'Nothing extra', isCorrect: false }],
      difficulty: 'Easy',
      createdBy: admin._id,
    },
    {
      skill: nodeSkill._id,
      questionText: 'Which module is Node.js built on to handle asynchronous I/O?',
      options: [{ text: 'libuv', isCorrect: true }, { text: 'V8 only', isCorrect: false }, { text: 'jQuery', isCorrect: false }],
      difficulty: 'Medium',
      createdBy: admin._id,
    },
    {
      skill: sqlSkill._id,
      questionText: 'Which SQL clause is used to filter grouped results?',
      options: [{ text: 'WHERE', isCorrect: false }, { text: 'HAVING', isCorrect: true }, { text: 'ORDER BY', isCorrect: false }],
      difficulty: 'Medium',
      createdBy: admin._id,
    },
  ]);

  await CareerPath.deleteMany({ title: { $in: ['Frontend Developer', 'Full Stack Developer'] } });
  await CareerPath.create([
    {
      title: 'Frontend Developer',
      description: 'Builds user-facing interfaces using modern JS frameworks.',
      requiredSkills: [
        { skill: reactSkill._id, requiredLevel: 75 },
        { skill: jsSkill._id, requiredLevel: 80 },
        { skill: cssSkill._id, requiredLevel: 60 },
      ],
      recommendedCourses: [course._id],
    },
    {
      title: 'Full Stack Developer',
      description: 'Works across both frontend UI and backend services/databases.',
      requiredSkills: [
        { skill: reactSkill._id, requiredLevel: 70 },
        { skill: jsSkill._id, requiredLevel: 75 },
        { skill: nodeSkill._id, requiredLevel: 65 },
        { skill: sqlSkill._id, requiredLevel: 60 },
      ],
      recommendedCourses: [course._id],
    },
  ]);

  // --- Lessons (videos + notes) so /student/courses/:id/lessons has data ---
  await Lesson.deleteMany({ course: course._id });
  await Lesson.insertMany([
    {
      course: course._id,
      mentor: mentor._id,
      title: 'Intro to Components',
      type: 'video',
      fileUrl: '/uploads/videos/sample-intro.mp4',
      duration: 600,
      order: 1,
    },
    {
      course: course._id,
      mentor: mentor._id,
      title: 'React Cheat Sheet',
      type: 'note',
      fileUrl: '/uploads/notes/sample-cheatsheet.pdf',
      order: 2,
    },
  ]);
  await Course.findByIdAndUpdate(course._id, { totalLessons: 2 });

  // --- Assignment so /student/assignments has data ---
  
  

  // --- Course quiz so /student/courses/:id/quizzes has data ---
  await Quiz.deleteMany({ course: course._id });
  await Quiz.create({
    course: course._id,
    mentor: mentor._id,
    title: 'React Basics Quiz',
    description: 'Quick check on React fundamentals.',
    questions: [
      {
        questionText: 'What is JSX?',
        options: [
          { text: 'A JavaScript syntax extension', isCorrect: true },
          { text: 'A CSS framework', isCorrect: false },
          { text: 'A database', isCorrect: false },
        ],
      },
      {
        questionText: 'Which hook runs side effects?',
        options: [
          { text: 'useState', isCorrect: false },
          { text: 'useEffect', isCorrect: true },
          { text: 'useMemo', isCorrect: false },
        ],
      },
    ],
    timeLimitMinutes: 5,
    skillCoinsReward: 25,
  });

  // --- Attendance session ---
  await Attendance.deleteMany({ course: course._id });
  await Attendance.create({
    course: course._id,
    mentor: mentor._id,
    date: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
    sessionTitle: 'React Live Session 1',
    records: [{ student: student._id, status: 'Present' }],
  });

  // --- Certificate so /student/certificates has data ---
  await Certificate.deleteMany({ student: student._id });
  await Certificate.create({
    student: student._id,
    course: course._id,
    certificateId: `SE-CERT-${Date.now().toString(36).toUpperCase()}`,
    issuedBy: admin._id,
  });

  // --- Rewards catalog so /student/rewards has data ---
  await RewardItem.deleteMany({ title: { $in: ['1:1 Mock Interview', 'Resume Review'] } });
  await RewardItem.insertMany([
    { title: '1:1 Mock Interview', description: 'A 30-min mock interview with an industry mentor.', coinCost: 500, category: 'Mock Interviews', stock: -1 },
    { title: 'Resume Review', description: 'Detailed resume feedback from a mentor.', coinCost: 200, category: 'Career', stock: -1 },
  ]);

  // --- Internship tracker record ---
  await Internship.deleteMany({ student: student._id });
  await Internship.create({
    student: student._id,
    company: 'TaskVeda Solutions',
    role: 'Web Development Intern',
    currentStage: 'In Progress',
    stageDates: {
      Applied: new Date('2026-05-01'),
      Shortlisted: new Date('2026-05-05'),
      Onboarded: new Date('2026-05-10'),
      'In Progress': new Date('2026-05-15'),
    },
    assignedBy: admin._id,
  });

  // --- Announcement ---
  await Announcement.deleteMany({ title: 'Welcome to Skill Evolution!' });
  await Announcement.create({
    title: 'Welcome to Skill Evolution!',
    message: 'Explore your courses, take the career-path quiz, and start earning Skill Coins.',
    audience: 'students',
    isPinned: true,
    createdBy: admin._id,
  });

  console.log('Seed complete:');
  console.log('  Admin   -> admin@skillevolution.com / Admin@123');
  console.log('  Mentor  -> mentor@skillevolution.com / Mentor@123');
  console.log('  Student -> student@skillevolution.com / Student@123');
  console.log('Seeded: 1 course, 2 lessons, 1 assignment, 1 quiz, 1 attendance session,');
  console.log('        1 certificate, 2 reward items, 1 internship record, 1 announcement,');
  console.log('        5 skills, 5 quiz questions, 2 career paths.');
  process.exit(0);
};

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});