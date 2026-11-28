/**
 * Computes the new learning streak for a student logging in "now", given
 * their previous streak count and last-active timestamp. Pure function —
 * no DB, no side effects — so it can be unit tested directly.
 *
 * Rules:
 *  - First-ever login (no lastActiveDate): streak = 1, counts as a new day.
 *  - Same calendar day as last login: streak unchanged, NOT a new day
 *    (no repeat Daily Login coin award).
 *  - Exactly the next calendar day: streak += 1, counts as a new day.
 *  - Any bigger gap (missed a day or more): streak resets to 1, counts as
 *    a new day.
 *
 * @param {Date|null} lastActiveDate
 * @param {Date} now
 * @param {number} previousStreak
 * @returns {{ isNewCalendarDay: boolean, newStreak: number }}
 */
const computeStreakUpdate = (lastActiveDate, now, previousStreak = 0) => {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  if (!lastActiveDate) {
    return { isNewCalendarDay: true, newStreak: 1 };
  }

  const lastActive = new Date(lastActiveDate);
  lastActive.setHours(0, 0, 0, 0);

  if (lastActive.getTime() === today.getTime()) {
    return { isNewCalendarDay: false, newStreak: previousStreak };
  }

  const oneDayMs = 24 * 60 * 60 * 1000;
  const isConsecutiveDay = today.getTime() - lastActive.getTime() === oneDayMs;

  return {
    isNewCalendarDay: true,
    newStreak: isConsecutiveDay ? previousStreak + 1 : 1,
  };
};

module.exports = { computeStreakUpdate };
