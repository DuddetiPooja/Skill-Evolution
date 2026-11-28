const asyncHandler = require('express-async-handler');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { awardCoins } = require('../utils/awardCoins');
const { computeStreakUpdate } = require('../utils/streak');
const crypto = require('crypto');
const sendEmail = require('../utils/sendEmail');

// @desc    Register a new user (admin creates mentors/students, or public student signup)
// @route   POST /api/auth/register
// @access  Public (student) / Admin (mentor/admin)
const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone, expertise, bio } = req.body;

  const existing = await User.findOne({ email });
  if (existing) {
    res.status(400);
    throw new Error('User with this email already exists');
  }

  // Only an authenticated admin can create mentor/admin accounts
  let assignedRole = 'student';
  if (role && role !== 'student') {
    if (!req.user || req.user.role !== 'admin') {
      res.status(403);
      throw new Error('Only admins can create mentor or admin accounts');
    }
    assignedRole = role;
  }

  const user = await User.create({
    name,
    email,
    password,
    role: assignedRole,
    phone,
    expertise,
    bio,
  });

  res.status(201).json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      token: generateToken(user._id, user.role),
    },
  });
});

// @desc    Login
// @route   POST /api/auth/login
// @access  Public
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user || !(await user.matchPassword(password))) {
    res.status(401);
    throw new Error('Invalid email or password');
  }

  if (user.status !== 'active') {
    res.status(403);
    throw new Error('Account is not active. Contact admin.');
  }

  // Streak tracking + Daily Login Skill Coin reward (students only)
  if (user.role === 'student') {
    const { isNewCalendarDay, newStreak } = computeStreakUpdate(user.lastActiveDate, new Date(), user.learningStreak);

    if (isNewCalendarDay) {
      user.learningStreak = newStreak;
      user.lastActiveDate = new Date();
      await user.save();

      try {
        await awardCoins(user._id, 20, 'earn', 'Daily Login', `Day ${user.learningStreak} streak`);
      } catch (err) {
        console.error('Daily login coin award failed:', err.message);
      }
    }
  }

  res.json({
    success: true,
    data: {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      skillCoins: user.skillCoins,
      learningStreak: user.learningStreak,
      token: generateToken(user._id, user.role),
    },
  });
});

// @desc    Get logged-in user's profile
// @route   GET /api/auth/me
// @access  Private
const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, data: req.user });
});

// @desc    Update logged-in user's own profile (name, phone, avatar, bio/expertise for mentors)
// @route   PUT /api/auth/me
// @access  Private
const updateMe = asyncHandler(async (req, res) => {
  const allowedFields = ['name', 'phone', 'avatar', 'bio', 'expertise'];
  const updates = {};
  allowedFields.forEach((field) => {
    if (req.body[field] !== undefined) updates[field] = req.body[field];
  });

  const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true, runValidators: true }).select(
    '-password'
  );
  res.json({ success: true, data: user });
});

// @desc    Change own password
// @route   PUT /api/auth/change-password
// @access  Private
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.matchPassword(currentPassword))) {
    res.status(401);
    throw new Error('Current password is incorrect');
  }

  if (!newPassword || newPassword.length < 6) {
    res.status(400);
    throw new Error('New password must be at least 6 characters');
  }

  user.password = newPassword; // pre-save hook re-hashes
  await user.save();

  res.json({ success: true, message: 'Password updated successfully' });
});

// @desc    Send a password reset link
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = asyncHandler(async (req, res) => {
  const email = (req.body.email || '').toLowerCase().trim();
  const user = email ? await User.findOne({ email }) : null;
  if (user) {
    const token = crypto.randomBytes(32).toString('hex');
    await User.updateOne(
      { _id: user._id },
      { $set: {
          resetPasswordToken: crypto.createHash('sha256').update(token).digest('hex'),
          resetPasswordExpires: new Date(Date.now() + 15 * 60 * 1000),
      } }
    );
    const link = `${process.env.FRONTEND_URL || 'http://localhost:5500'}/reset-password.html?token=${token}`;
    try {
      await sendEmail({
        to: user.email,
        subject: 'Reset your Skill Evolution password',
        text: `Click this link to reset your password (valid for 15 minutes):\n${link}`,
      });
    } catch (e) {
      console.error('Reset email failed:', e.message);
    }
  }
  // Same reply whether or not the email exists
  res.json({ success: true, message: 'If that email is registered, a reset link has been sent.' });
});

// @desc    Set a new password using the emailed token
// @route   POST /api/auth/reset-password
// @access  Public
const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  if (!token || !newPassword || newPassword.length < 6) {
    res.status(400);
    throw new Error('A token and a new password of at least 6 characters are required');
  }
  const hashed = crypto.createHash('sha256').update(String(token)).digest('hex');
  const user = await User.findOne({ resetPasswordToken: hashed, resetPasswordExpires: { $gt: new Date() } });
  if (!user) {
    res.status(400);
    throw new Error('Reset link is invalid or has expired');
  }
  user.password = newPassword;
  user.resetPasswordToken = undefined;
  user.resetPasswordExpires = undefined;
  await user.save();
  res.json({ success: true, message: 'Password reset successful. You can log in now.' });
});

module.exports = { register, login, getMe, updateMe, changePassword, forgotPassword, resetPassword };