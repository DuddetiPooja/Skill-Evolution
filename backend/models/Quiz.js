const mongoose = require('mongoose');

const quizQuestionSchema = new mongoose.Schema(
  {
    questionText: { type: String, required: true },
    options: {
      type: [
        {
          text: { type: String, required: true },
          isCorrect: { type: Boolean, default: false },
        },
      ],
      validate: [(arr) => arr.length >= 2, 'A question needs at least 2 options'],
    },
  },
  { _id: true }
);

const quizSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    mentor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    questions: {
      type: [quizQuestionSchema],
      validate: [(arr) => arr.length >= 1, 'A quiz needs at least 1 question'],
    },
    timeLimitMinutes: { type: Number, default: 10 },
    skillCoinsReward: { type: Number, default: 25 },
    status: { type: String, enum: ['active', 'closed'], default: 'active' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Quiz', quizSchema);
