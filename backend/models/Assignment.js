const mongoose = require('mongoose');

const assignmentSchema = new mongoose.Schema(
  {
    course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
    mentor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    attachmentUrl: { type: String, default: '' },
    dueDate: { type: Date, required: true },
    maxMarks: { type: Number, default: 100 },
    skillCoinsReward: { type: Number, default: 30 },
    status: { type: String, enum: ['active', 'closed'], default: 'active' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Assignment', assignmentSchema);
