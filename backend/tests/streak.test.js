const test = require('node:test');
const assert = require('node:assert/strict');
const { computeStreakUpdate } = require('../utils/streak');

test('first-ever login starts streak at 1 and counts as a new day', () => {
  const { isNewCalendarDay, newStreak } = computeStreakUpdate(null, new Date('2026-07-19T10:00:00'), 0);
  assert.equal(isNewCalendarDay, true);
  assert.equal(newStreak, 1);
});

test('logging in again the same day does not bump the streak or count as new', () => {
  const lastActive = new Date('2026-07-19T08:00:00');
  const now = new Date('2026-07-19T22:00:00');
  const { isNewCalendarDay, newStreak } = computeStreakUpdate(lastActive, now, 5);
  assert.equal(isNewCalendarDay, false);
  assert.equal(newStreak, 5); // unchanged
});

test('logging in the very next calendar day increments the streak', () => {
  const lastActive = new Date('2026-07-18T09:00:00');
  const now = new Date('2026-07-19T09:00:00');
  const { isNewCalendarDay, newStreak } = computeStreakUpdate(lastActive, now, 5);
  assert.equal(isNewCalendarDay, true);
  assert.equal(newStreak, 6);
});

test('missing a day resets the streak to 1', () => {
  const lastActive = new Date('2026-07-15T09:00:00');
  const now = new Date('2026-07-19T09:00:00');
  const { isNewCalendarDay, newStreak } = computeStreakUpdate(lastActive, now, 12);
  assert.equal(isNewCalendarDay, true);
  assert.equal(newStreak, 1);
});

test('is not fooled by time-of-day differences across the midnight boundary', () => {
  // last active at 23:59 on the 18th, now is 00:01 on the 19th -> still "next day"
  const lastActive = new Date('2026-07-18T23:59:00');
  const now = new Date('2026-07-19T00:01:00');
  const { isNewCalendarDay, newStreak } = computeStreakUpdate(lastActive, now, 3);
  assert.equal(isNewCalendarDay, true);
  assert.equal(newStreak, 4);
});
