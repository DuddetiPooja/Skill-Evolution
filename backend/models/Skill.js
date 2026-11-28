const mongoose = require('mongoose');

const skillSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true }, // e.g. "React", "SQL", "Data Structures"
    category: { type: String, default: 'General' }, // e.g. "Frontend", "Backend", "Data"
  },
  { timestamps: true }
);

module.exports = mongoose.model('Skill', skillSchema);
