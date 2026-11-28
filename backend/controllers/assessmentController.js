const asyncHandler = require('express-async-handler');
const Skill = require('../models/Skill');
const Question = require('../models/Question');
const CareerPath = require('../models/CareerPath');
const AssessmentResult = require('../models/AssessmentResult');
const Course = require('../models/Course');
const { computeSkillScores, matchAgainstCareerPath } = require('../utils/grading');

/* ==================================================================== */
/*  ADMIN: manage Skills, Questions, Career Paths                        */
/* ==================================================================== */

// @route   GET/POST /api/admin/skills
const getSkills = asyncHandler(async (req, res) => {
  const skills = await Skill.find().sort({ category: 1, name: 1 });
  res.json({ success: true, data: skills });
});

const createSkill = asyncHandler(async (req, res) => {
  const { name, category } = req.body;
  const exists = await Skill.findOne({ name });
  if (exists) {
    res.status(400);
    throw new Error('Skill already exists');
  }
  const skill = await Skill.create({ name, category });
  res.status(201).json({ success: true, data: skill });
});

const updateSkill = asyncHandler(async (req, res) => {
  const skill = await Skill.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
  if (!skill) {
    res.status(404);
    throw new Error('Skill not found');
  }
  res.json({ success: true, data: skill });
});

const deleteSkill = asyncHandler(async (req, res) => {
  const skill = await Skill.findByIdAndDelete(req.params.id);
  if (!skill) {
    res.status(404);
    throw new Error('Skill not found');
  }
  res.json({ success: true, message: 'Skill deleted' });
});

// @route   GET/POST /api/admin/questions
const getQuestions = asyncHandler(async (req, res) => {
  const { skill } = req.query;
  const filter = {};
  if (skill) filter.skill = skill;
  const questions = await Question.find(filter).populate('skill', 'name category').sort({ createdAt: -1 });
  res.json({ success: true, data: questions });
});

const createQuestion = asyncHandler(async (req, res) => {
  const { skill, questionText, options, difficulty } = req.body; // options: [{text, isCorrect}]

  if (!options || options.filter((o) => o.isCorrect).length !== 1) {
    res.status(400);
    throw new Error('A question must have exactly one correct option');
  }

  const question = await Question.create({
    skill,
    questionText,
    options,
    difficulty,
    createdBy: req.user._id,
  });
  res.status(201).json({ success: true, data: question });
});

const updateQuestion = asyncHandler(async (req, res) => {
  const question = await Question.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
  if (!question) {
    res.status(404);
    throw new Error('Question not found');
  }
  res.json({ success: true, data: question });
});

const deleteQuestion = asyncHandler(async (req, res) => {
  const question = await Question.findByIdAndDelete(req.params.id);
  if (!question) {
    res.status(404);
    throw new Error('Question not found');
  }
  res.json({ success: true, message: 'Question deleted' });
});

// @route   GET/POST /api/admin/career-paths
const getCareerPaths = asyncHandler(async (req, res) => {
  const paths = await CareerPath.find()
    .populate('requiredSkills.skill', 'name category')
    .populate('recommendedCourses', 'title');
  res.json({ success: true, data: paths });
});

const createCareerPath = asyncHandler(async (req, res) => {
  const { title, description, icon, requiredSkills, recommendedCourses } = req.body;
  const exists = await CareerPath.findOne({ title });
  if (exists) {
    res.status(400);
    throw new Error('Career path already exists');
  }
  const careerPath = await CareerPath.create({ title, description, icon, requiredSkills, recommendedCourses });
  res.status(201).json({ success: true, data: careerPath });
});

const updateCareerPath = asyncHandler(async (req, res) => {
  const careerPath = await CareerPath.findByIdAndUpdate(req.params.id, { $set: req.body }, { new: true, runValidators: true });
  if (!careerPath) {
    res.status(404);
    throw new Error('Career path not found');
  }
  res.json({ success: true, data: careerPath });
});

const deleteCareerPath = asyncHandler(async (req, res) => {
  const careerPath = await CareerPath.findByIdAndDelete(req.params.id);
  if (!careerPath) {
    res.status(404);
    throw new Error('Career path not found');
  }
  res.json({ success: true, message: 'Career path deleted' });
});

/* ==================================================================== */
/*  STUDENT: take quiz, get scored + matched to career paths             */
/* ==================================================================== */

// @desc    List all career paths a student can choose as a goal (or browse)
// @route   GET /api/student/career-paths
const listCareerPathsForStudent = asyncHandler(async (req, res) => {
  const paths = await CareerPath.find().select('title description icon requiredSkills').populate('requiredSkills.skill', 'name category');
  res.json({ success: true, data: paths });
});

// @desc    Get a quiz — a mixed set of questions across all tracked skills
//          (or scoped to a specific career path's required skills)
// @route   GET /api/student/assessment/quiz?careerPathId=&limit=20
const getQuiz = asyncHandler(async (req, res) => {
  const { careerPathId, limit = 20 } = req.query;

  let skillFilter = {};
  if (careerPathId) {
    const careerPath = await CareerPath.findById(careerPathId);
    if (!careerPath) {
      res.status(404);
      throw new Error('Career path not found');
    }
    skillFilter = { skill: { $in: careerPath.requiredSkills.map((r) => r.skill) } };
  }

  const questions = await Question.aggregate([
    { $match: skillFilter },
    { $sample: { size: Number(limit) } },
  ]);

  // Strip the correct answer before sending to the client
  const sanitized = questions.map((q) => ({
    _id: q._id,
    skill: q.skill,
    questionText: q.questionText,
    difficulty: q.difficulty,
    options: q.options.map((o, idx) => ({ index: idx, text: o.text })),
  }));

  res.json({ success: true, data: sanitized });
});

// @desc    Submit quiz answers -> compute skill scores + career path recommendations
// @route   POST /api/student/assessment/submit
// @body    { targetCareerPathId?, answers: [{ questionId, selectedOptionIndex }] }
const submitAssessment = asyncHandler(async (req, res) => {
  const { targetCareerPathId, answers } = req.body;

  if (!answers || !answers.length) {
    res.status(400);
    throw new Error('No answers submitted');
  }

  const questionIds = answers.map((a) => a.questionId);
  const questions = await Question.find({ _id: { $in: questionIds } }).populate('skill', 'name');
  const questionMap = Object.fromEntries(questions.map((q) => [q._id.toString(), q]));

  // Grade each answer and attach its skill (needed for per-skill scoring below)
  const gradedAnswers = [];
  const gradedWithSkill = [];

  for (const a of answers) {
    const question = questionMap[a.questionId];
    if (!question) continue;

    const correctIndex = question.options.findIndex((o) => o.isCorrect);
    const isCorrect = a.selectedOptionIndex === correctIndex;

    gradedAnswers.push({
      question: question._id,
      skill: question.skill._id,
      selectedOptionIndex: a.selectedOptionIndex,
      isCorrect,
    });
    gradedWithSkill.push({ skill: question.skill._id, isCorrect });
  }

  const skillScores = computeSkillScores(gradedWithSkill);
  const skillNameMap = Object.fromEntries(questions.map((q) => [q.skill._id.toString(), q.skill.name]));
  const scoreMap = Object.fromEntries(skillScores.map((s) => [s.skill, s.score]));

  // Match against every career path (or just the target one, if given)
  const careerPathFilter = targetCareerPathId ? { _id: targetCareerPathId } : {};
  const careerPaths = await CareerPath.find(careerPathFilter).populate('requiredSkills.skill', 'name category');

  const recommendations = careerPaths
    .map((path) => {
      const requiredSkills = path.requiredSkills.map((req) => ({
        skillId: req.skill._id.toString(),
        skillName: req.skill.name,
        requiredLevel: req.requiredLevel,
      }));

      const { matchPercent, skillFits } = matchAgainstCareerPath(requiredSkills, scoreMap);
      const missingSkills = skillFits
        .filter((s) => s.gap > 0)
        .map((s) => ({
          skill: s.skillId,
          skillName: requiredSkills.find((r) => r.skillId === s.skillId)?.skillName,
          currentScore: s.currentScore,
          requiredLevel: s.requiredLevel,
          gap: s.gap,
        }));

      return {
        careerPath: path._id,
        careerPathTitle: path.title,
        matchPercent,
        missingSkills,
        suggestedCourses: path.recommendedCourses,
      };
    })
    .sort((a, b) => b.matchPercent - a.matchPercent)
    .slice(0, targetCareerPathId ? 1 : 3);

  // Pull actual course docs for the top recommendation(s) so the response is display-ready
  const allSuggestedCourseIds = [...new Set(recommendations.flatMap((r) => r.suggestedCourses.map(String)))];
  const courses = await Course.find({ _id: { $in: allSuggestedCourseIds } }).select('title category level');
  const courseMap = Object.fromEntries(courses.map((c) => [c._id.toString(), c]));

  const recommendationsWithCourses = recommendations.map((r) => ({
    ...r,
    suggestedCourses: r.suggestedCourses.map((id) => courseMap[id.toString()]).filter(Boolean),
  }));

  const result = await AssessmentResult.create({
    student: req.user._id,
    targetCareerPath: targetCareerPathId || null,
    answers: gradedAnswers,
    skillScores,
    recommendations: recommendationsWithCourses.map((r) => ({
      careerPath: r.careerPath,
      matchPercent: r.matchPercent,
      missingSkills: r.missingSkills.map((s) => ({
        skill: s.skill,
        currentScore: s.currentScore,
        requiredLevel: s.requiredLevel,
        gap: s.gap,
      })),
      suggestedCourses: r.suggestedCourses.map((c) => c._id),
    })),
  });

  res.status(201).json({
    success: true,
    data: {
      resultId: result._id,
      skillScores: skillScores.map((s) => ({ ...s, skillName: skillNameMap[s.skill] })),
      recommendations: recommendationsWithCourses,
    },
  });
});

// @desc    Get a student's assessment history
// @route   GET /api/student/assessment/history
const getAssessmentHistory = asyncHandler(async (req, res) => {
  const results = await AssessmentResult.find({ student: req.user._id })
    .populate('targetCareerPath', 'title')
    .populate('recommendations.careerPath', 'title icon')
    .populate('recommendations.missingSkills.skill', 'name')
    .populate('recommendations.suggestedCourses', 'title')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: results });
});

// @desc    Get the single latest result (what the student's dashboard "Career Path" widget would show)
// @route   GET /api/student/assessment/latest
const getLatestAssessment = asyncHandler(async (req, res) => {
  const result = await AssessmentResult.findOne({ student: req.user._id })
    .populate('recommendations.careerPath', 'title icon description')
    .populate('recommendations.missingSkills.skill', 'name category')
    .populate('recommendations.suggestedCourses', 'title category level')
    .sort({ createdAt: -1 });

  if (!result) {
    return res.json({ success: true, data: null, message: 'No assessment taken yet' });
  }
  res.json({ success: true, data: result });
});

module.exports = {
  // admin
  getSkills,
  createSkill,
  updateSkill,
  deleteSkill,
  getQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  getCareerPaths,
  createCareerPath,
  updateCareerPath,
  deleteCareerPath,
  // student
  listCareerPathsForStudent,
  getQuiz,
  submitAssessment,
  getAssessmentHistory,
  getLatestAssessment,
};
