const asyncHandler = require('express-async-handler');
const ChatMessage = require('../models/ChatMessage');
const Course = require('../models/Course');

const SYSTEM_PROMPT = `You are the "AI Mentor" inside the Skill Evolution learning platform.
You help students with questions about their courses, career guidance, and general
doubts about topics they're learning. Keep answers encouraging, concise, and practical.
If a student asks something outside of learning/career topics, gently redirect them
back to their studies.`;

// @desc    Send a message to the AI Mentor and get a reply (keeps last 20 turns of context)
// @route   POST /api/student/ai-mentor/chat
// @body    { message: string }
const sendMessage = asyncHandler(async (req, res) => {
  const { message } = req.body;
  if (!message || !message.trim()) {
    res.status(400);
    throw new Error('Message cannot be empty');
  }

  if (!process.env.ANTHROPIC_API_KEY) {
    res.status(503);
    throw new Error('AI Mentor is not configured — set ANTHROPIC_API_KEY in the environment');
  }

  // Save the student's message first
  await ChatMessage.create({ student: req.user._id, role: 'user', content: message });

  // Pull recent history for conversational context
  const history = await ChatMessage.find({ student: req.user._id }).sort({ createdAt: -1 }).limit(20);
  const orderedHistory = history.reverse();

  // Light personalization: let the model know what the student is enrolled in
  const courses = await Course.find({ enrolledStudents: req.user._id }).select('title');
  const courseList = courses.map((c) => c.title).join(', ') || 'no courses yet';

  const apiMessages = orderedHistory.map((m) => ({ role: m.role, content: m.content }));

  let assistantReply;
  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5',
        max_tokens: 800,
        system: `${SYSTEM_PROMPT}\n\nThis student (${req.user.name}) is enrolled in: ${courseList}.`,
        messages: apiMessages,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Anthropic API error (${response.status}): ${errBody}`);
    }

    const data = await response.json();
    assistantReply = data.content
      .filter((block) => block.type === 'text')
      .map((block) => block.text)
      .join('\n');
  } catch (err) {
    console.error('AI Mentor request failed:', err.message);
    res.status(502);
    throw new Error('AI Mentor is temporarily unavailable. Please try again shortly.');
  }

  const savedReply = await ChatMessage.create({
    student: req.user._id,
    role: 'assistant',
    content: assistantReply,
  });

  res.status(201).json({ success: true, data: savedReply });
});

// @desc    Get the student's chat history with the AI Mentor
// @route   GET /api/student/ai-mentor/history
const getHistory = asyncHandler(async (req, res) => {
  const history = await ChatMessage.find({ student: req.user._id }).sort({ createdAt: 1 }).limit(200);
  res.json({ success: true, data: history });
});

// @desc    Clear chat history (start a fresh conversation)
// @route   DELETE /api/student/ai-mentor/history
const clearHistory = asyncHandler(async (req, res) => {
  await ChatMessage.deleteMany({ student: req.user._id });
  res.json({ success: true, message: 'Chat history cleared' });
});

module.exports = { sendMessage, getHistory, clearHistory };
