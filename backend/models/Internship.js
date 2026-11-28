const mongoose = require('mongoose');

const STAGES = ['Applied', 'Shortlisted', 'Onboarded', 'In Progress', 'Completed'];

const internshipSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    company: { type: String, required: true },
    role: { type: String, required: true },
    currentStage: { type: String, enum: STAGES, default: 'Applied' },
    stageDates: {
      Applied: { type: Date, default: null },
      Shortlisted: { type: Date, default: null },
      Onboarded: { type: Date, default: null },
      'In Progress': { type: Date, default: null },
      Completed: { type: Date, default: null },
    },
    notes: { type: String, default: '' },
    assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // admin/mentor who logged it
  },
  { timestamps: true }
);

internshipSchema.statics.STAGES = STAGES;

module.exports = mongoose.model('Internship', internshipSchema);
