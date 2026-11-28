const mongoose = require('mongoose');

const rewardItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String, default: '' },
    coinCost: { type: Number, required: true, min: 1 },
    category: { type: String, default: 'General' }, // e.g. "Courses", "Mock Interviews", "Merch"
    imageUrl: { type: String, default: '' },
    stock: { type: Number, default: -1 }, // -1 = unlimited
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('RewardItem', rewardItemSchema);
