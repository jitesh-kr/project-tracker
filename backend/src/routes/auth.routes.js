import express from 'express';
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

// POST /api/auth/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email.trim());
  if (!user || !user.is_active) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = jwt.sign(
    { sub: user.id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );

  res.cookie('token', token, COOKIE_OPTIONS);
  res.json({
    user: {
      id: user.id,
      email: user.email,
      display_name: user.display_name,
      role: user.role,
      leaderboard_visibility: user.leaderboard_visibility,
      telegram_linked: Boolean(user.telegram_chat_id),
    },
  });
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('token', { httpOnly: true, sameSite: 'lax' });
  res.json({ status: 'logged_out' });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({
    user: {
      ...req.user,
      telegram_linked: Boolean(req.user.telegram_chat_id),
    },
  });
});

// PATCH /api/auth/me/privacy
router.patch('/me/privacy', requireAuth, (req, res) => {
  const { leaderboard_visibility } = req.body;
  const allowed = ['PUBLIC', 'ANONYMOUS', 'HIDDEN'];
  if (!allowed.includes(leaderboard_visibility)) {
    return res.status(400).json({ error: 'Must be PUBLIC, ANONYMOUS, or HIDDEN' });
  }

  db.prepare('UPDATE users SET leaderboard_visibility = ? WHERE id = ?')
    .run(leaderboard_visibility, req.user.id);

  res.json({ leaderboard_visibility });
});

// POST /api/auth/telegram-link-code
router.post('/telegram-link-code', requireAuth, (req, res) => {
  const code = `LINK-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  db.prepare(`
    UPDATE users
    SET telegram_link_code = ?, link_code_expires_at = ?
    WHERE id = ?
  `).run(code, expiresAt, req.user.id);

  res.json({ code, expires_at: expiresAt });
});

export default router;