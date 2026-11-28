const test = require('node:test');
const assert = require('node:assert/strict');
const { gradeAnswers, computeSkillScores, matchAgainstCareerPath } = require('../utils/grading');

/* -------------------------------------------------------------------- */
/*  gradeAnswers                                                         */
/* -------------------------------------------------------------------- */

test('gradeAnswers scores a fully correct quiz as 100%', () => {
  const questions = [
    { _id: 'q1', options: [{ text: 'A', isCorrect: false }, { text: 'B', isCorrect: true }] },
    { _id: 'q2', options: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: false }] },
  ];
  const answers = [
    { questionId: 'q1', selectedOptionIndex: 1 },
    { questionId: 'q2', selectedOptionIndex: 0 },
  ];

  const result = gradeAnswers(questions, answers);
  assert.equal(result.correctCount, 2);
  assert.equal(result.totalQuestions, 2);
  assert.equal(result.scorePercent, 100);
  assert.equal(result.gradedAnswers.every((a) => a.isCorrect), true);
});

test('gradeAnswers scores a partially correct quiz proportionally', () => {
  const questions = [
    { _id: 'q1', options: [{ text: 'A', isCorrect: false }, { text: 'B', isCorrect: true }] },
    { _id: 'q2', options: [{ text: 'A', isCorrect: true }, { text: 'B', isCorrect: false }] },
  ];
  const answers = [
    { questionId: 'q1', selectedOptionIndex: 1 }, // correct
    { questionId: 'q2', selectedOptionIndex: 1 }, // wrong
  ];

  const result = gradeAnswers(questions, answers);
  assert.equal(result.correctCount, 1);
  assert.equal(result.scorePercent, 50);
});

test('gradeAnswers treats an answer for an unknown question as incorrect, not a crash', () => {
  const questions = [{ _id: 'q1', options: [{ text: 'A', isCorrect: true }] }];
  const answers = [{ questionId: 'does-not-exist', selectedOptionIndex: 0 }];

  const result = gradeAnswers(questions, answers);
  assert.equal(result.correctCount, 0);
  assert.equal(result.gradedAnswers[0].isCorrect, false);
});

test('gradeAnswers on zero questions returns 0% rather than NaN/dividing by zero', () => {
  const result = gradeAnswers([], []);
  assert.equal(result.scorePercent, 0);
  assert.equal(result.totalQuestions, 0);
});

/* -------------------------------------------------------------------- */
/*  computeSkillScores                                                   */
/* -------------------------------------------------------------------- */

test('computeSkillScores aggregates correct/total per skill into a 0-100 score', () => {
  const gradedWithSkill = [
    { skill: 'react', isCorrect: true },
    { skill: 'react', isCorrect: true },
    { skill: 'react', isCorrect: false },
    { skill: 'sql', isCorrect: false },
  ];

  const scores = computeSkillScores(gradedWithSkill);
  const reactScore = scores.find((s) => s.skill === 'react').score;
  const sqlScore = scores.find((s) => s.skill === 'sql').score;

  assert.equal(reactScore, 67); // 2/3 rounded
  assert.equal(sqlScore, 0);
});

test('computeSkillScores handles a single skill with all-correct answers', () => {
  const scores = computeSkillScores([
    { skill: 'css', isCorrect: true },
    { skill: 'css', isCorrect: true },
  ]);
  assert.equal(scores.length, 1);
  assert.equal(scores[0].score, 100);
});

/* -------------------------------------------------------------------- */
/*  matchAgainstCareerPath                                               */
/* -------------------------------------------------------------------- */

test('matchAgainstCareerPath gives 100% match when every skill meets or exceeds the requirement', () => {
  const requiredSkills = [
    { skillId: 'react', requiredLevel: 70 },
    { skillId: 'js', requiredLevel: 60 },
  ];
  const scoreMap = { react: 80, js: 90 };

  const { matchPercent, skillFits } = matchAgainstCareerPath(requiredSkills, scoreMap);
  assert.equal(matchPercent, 100); // capped at 100 per skill even though scores exceed requirement
  assert.equal(skillFits.every((s) => s.gap === 0), true);
});

test('matchAgainstCareerPath reports partial match and exact gaps when under target', () => {
  const requiredSkills = [
    { skillId: 'react', requiredLevel: 80 },
    { skillId: 'css', requiredLevel: 60 },
  ];
  const scoreMap = { react: 40, css: 60 }; // react at half, css meets exactly

  const { matchPercent, skillFits } = matchAgainstCareerPath(requiredSkills, scoreMap);
  // react: min(100, 40/80*100)=50 ; css: min(100, 60/60*100)=100 ; avg = 75
  assert.equal(matchPercent, 75);

  const reactFit = skillFits.find((s) => s.skillId === 'react');
  assert.equal(reactFit.gap, 40);
  const cssFit = skillFits.find((s) => s.skillId === 'css');
  assert.equal(cssFit.gap, 0);
});

test('matchAgainstCareerPath treats a skill the student never attempted as a score of 0', () => {
  const requiredSkills = [{ skillId: 'node', requiredLevel: 50 }];
  const scoreMap = {}; // student answered no Node.js questions at all

  const { matchPercent, skillFits } = matchAgainstCareerPath(requiredSkills, scoreMap);
  assert.equal(matchPercent, 0);
  assert.equal(skillFits[0].currentScore, 0);
  assert.equal(skillFits[0].gap, 50);
});

test('matchAgainstCareerPath on a career path with no required skills returns 0 rather than crashing', () => {
  const { matchPercent, skillFits } = matchAgainstCareerPath([], {});
  assert.equal(matchPercent, 0);
  assert.deepEqual(skillFits, []);
});
