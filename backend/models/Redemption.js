const mongoose = require('mongoose');

const redemptionSchema = new mongoose.Schema(
  {
    student: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    rewardItem: { type: mongoose.Schema.Types.ObjectId, ref: 'RewardItem', required: true },
    coinsSpent: { type: Number, required: true },
    status: { type: String, enum: ['Pending', 'Fulfilled', 'Cancelled'], default: 'Pending' },
    transaction: { type: mongoose.Schema.Types.ObjectId, ref: 'Transaction' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Redemption', redemptionSchema);
