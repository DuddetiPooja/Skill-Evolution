const mongoose = require('mongoose');

const careerPathSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, unique: true, trim: true }, // e.g. "Frontend Developer"
    description: { type: String, default: '' },
    icon: { type: String, default: '' },
    requiredSkills: [
      {
        skill: { type: mongoose.Schema.Types.ObjectId, ref: 'Skill', required: true },
        requiredLevel: { type: Number, min: 0, max: 100, default: 70 }, // % proficiency expected
      },
    ],
    recommendedCourses: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Course' }],
  },
  { timestamps: true }
);

module.exports = mongoose.model('CareerPath', careerPathSchema);
