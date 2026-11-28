const User = require('../models/User');
const Transaction = require('../models/Transaction');
const { notify } = require('./notify');

/**
 * Credits (or debits) a student's Skill Coin balance, logs a Transaction,
 * and fires a notification. Centralizing this means every earning path
 * (login, lesson, quiz, assignment) behaves identically and nothing can
 * update the balance without leaving an audit trail.
 *
 * @param {ObjectId} studentId
 * @param {number} amount - positive number
 * @param {'earn'|'redeem'} type
 * @param {string} reason - must match the Transaction model's reason enum
 * @param {string} [note]
 */
const awardCoins = async (studentId, amount, type, reason, note = '') => {
  if (!amount || amount <= 0) return null;

  const student = await User.findById(studentId);
  if (!student) return null;

  if (type === 'redeem' && student.skillCoins < amount) {
    throw new Error('Insufficient Skill Coins');
  }

  student.skillCoins += type === 'earn' ? amount : -amount;
  await student.save();

  const transaction = await Transaction.create({ student: studentId, type, amount, reason, note });

  await notify(studentId, {
    title: type === 'earn' ? `+${amount} Skill Coins earned` : `${amount} Skill Coins redeemed`,
    message: note || reason,
    type: 'coins',
  });

  return { transaction, newBalance: student.skillCoins };
};

module.exports = { awardCoins };
