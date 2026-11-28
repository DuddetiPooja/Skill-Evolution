const mongoose = require('mongoose');

const assessmentResultSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // What the student picked as their goal (optional - they can also just take the quiz cold)
    targetCareerPath: { type: mongoose.Schema.Types.ObjectId, ref: 'CareerPath', default: null },

    answers: [
      {
        question: { type: mongoose.Schema.Types.ObjectId, ref: 'Question' },
        skill: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill' },
        selectedOptionIndex: { type: Number },
        isCorrect: { type: Boolean },
      },
    ],

    // Computed proficiency per skill, 0-100
    skillScores: [
      {
        skill: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill' },
        score: { type: Number, min: 0, max: 100 },
      },
    ],

    // Top career path matches ranked by fit, with the skill gaps to close
    recommendations: [
      {
        careerPath: { type: mongoose.Schema.Types.ObjectId, ref: 'CareerPath' },
        matchPercent: { type: Number, min: 0, max: 100 },
        missingSkills: [
          {
            skill: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill' },
            currentScore: Number,
            requiredLevel: Number,
            gap: Number,
          },
        ],
        suggestedCourses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Course' }],
      },
    ],
  },
  { timestamps: true }
);

assessmentResultSchema.index({ student: 1, createdAt: -1 });

module.exports = mongoose.model('AssessmentResult', assessmentResultSchema);
