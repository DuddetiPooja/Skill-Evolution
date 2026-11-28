require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const Assignment = require('../models/Assignment');
const Submission = require('../models/Submission');

(async () => {
  await connectDB();
  const samples = await Assignment.find({ title: 'Build a Dashboard' }).select('_id');
  const ids = samples.map((a) => a._id);
  const subs = await Submission.deleteMany({ assignment: { $in: ids } });
  const res = await Assignment.deleteMany({ _id: { $in: ids } });
  console.log('Deleted', res.deletedCount, 'assignment(s) and', subs.deletedCount, 'submission(s)');
  await mongoose.connection.close();
  process.exit(0);
})();