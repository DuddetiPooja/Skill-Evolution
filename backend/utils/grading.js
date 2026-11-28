/**
 * Grades a set of submitted answers against a set of questions.
 * Pure function — no DB, no side effects.
 *
 * @param {Array} questions - array of { _id, options: [{ text, isCorrect }] }
 * @param {Array} answers - array of { questionId, selectedOptionIndex }
 * @returns {{ gradedAnswers: Array, correctCount: number, totalQuestions: number, scorePercent: number }}
 */
const gradeAnswers = (questions, answers) => {
  const questionMap = Object.fromEntries(questions.map((q) => [q._id.toString(), q]));

  let correctCount = 0;
  const gradedAnswers = answers.map((a) => {
    const question = questionMap[a.questionId.toString()];
    const correctIndex = question ? question.options.findIndex((o) => o.isCorrect) : -1;
    const isCorrect = !!question && a.selectedOptionIndex === correctIndex;
    if (isCorrect) correctCount += 1;
    return { questionId: a.questionId, selectedOptionIndex: a.selectedOptionIndex, isCorrect };
  });

  const totalQuestions = questions.length;
  const scorePercent = totalQuestions ? Math.round((correctCount / totalQuestions) * 100) : 0;

  return { gradedAnswers, correctCount, totalQuestions, scorePercent };
};

/**
 * Aggregates graded answers into a 0-100 proficiency score per skill.
 * Pure function used by the skill-assessment engine.
 *
 * @param {Array} gradedAnswersWithSkill - array of { skill: string, isCorrect: boolean }
 * @returns {Array<{ skill: string, score: number }>}
 */
const computeSkillScores = (gradedAnswersWithSkill) => {
  const tally = {};
  gradedAnswersWithSkill.forEach(({ skill, isCorrect }) => {
    const key = skill.toString();
    tally[key] = tally[key] || { correct: 0, total: 0 };
    tally[key].total += 1;
    if (isCorrect) tally[key].correct += 1;
  });

  return Object.entries(tally).map(([skill, t]) => ({
    skill,
    score: Math.round((t.correct / t.total) * 100),
  }));
};

/**
 * Matches a student's per-skill scores against a career path's required
 * skills and returns a match percentage plus the specific skill gaps.
 * Pure function used by the skill-assessment engine.
 *
 * @param {Array<{skillId: string, requiredLevel: number}>} requiredSkills
 * @param {Record<string, number>} scoreMap - skillId -> 0-100 score
 * @returns {{ matchPercent: number, skillFits: Array }}
 */
const matchAgainstCareerPath = (requiredSkills, scoreMap) => {
  if (!requiredSkills.length) return { matchPercent: 0, skillFits: [] };

  const skillFits = requiredSkills.map((req) => {
    const currentScore = scoreMap[req.skillId] ?? 0;
    const gap = Math.max(0, req.requiredLevel - currentScore);
    return { skillId: req.skillId, currentScore, requiredLevel: req.requiredLevel, gap };
  });

  const matchPercent = Math.round(
    skillFits.reduce((sum, s) => sum + Math.min(100, (s.currentScore / s.requiredLevel) * 100), 0) / skillFits.length
  );

  return { matchPercent, skillFits };
};

module.exports = { gradeAnswers, computeSkillScores, matchAgainstCareerPath };
