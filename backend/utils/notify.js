const Notification = require('../models/Notification');

/**
 * Create a notification for a single user. Never throws - notification
 * failures should never break the primary action (e.g. reviewing an
 * assignment should still succeed even if the notification insert fails).
 */
const notify = async (userId, { title, message, type = 'system', link = '' }) => {
  try {
    await Notification.create({ user: userId, title, message, type, link });
  } catch (err) {
    console.error('notify() failed:', err.message);
  }
};

/**
 * Create the same notification for many users at once (e.g. an
 * announcement going out to every student).
 */
const notifyMany = async (userIds, { title, message, type = 'system', link = '' }) => {
  try {
    const docs = userIds.map((user) => ({ user, title, message, type, link }));
    if (docs.length) await Notification.insertMany(docs);
  } catch (err) {
    console.error('notifyMany() failed:', err.message);
  }
};

module.exports = { notify, notifyMany };
