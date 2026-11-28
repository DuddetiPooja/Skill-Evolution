const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: ['earn', 'redeem'], required: true },
    amount: { type: Number, required: true },
    reason: {
      type: String,
      enum: [
        'Daily Login',
        'Lesson Completed',
        'Assignment Submitted',
        'Quiz Completed',
        'Manual Adjustment',
        'Reward Redemption',
      ],
      required: true,
    },
    note: { type: String, default: '' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }, // admin if manual
  },
  { timestamps: true }
);

module.exports = mongoose.model('Transaction', transactionSchema);
