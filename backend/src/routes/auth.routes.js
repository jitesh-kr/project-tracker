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
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = db.prepare(`
      SELECT id, email, password_hash, display_name, role, leaderboard_visibility,
             telegram_chat_id, leetcode_username, codeforces_handle, is_active
      FROM users
      WHERE email = ?
    `).get(email.trim().toLowerCase());

    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = jwt.sign(
      { userId: user.id, role: user.role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );

    res.cookie('token', token, COOKIE_OPTIONS);

    const { password_hash, ...safeUser } = user;
    res.json({
      user: {
        ...safeUser,
        telegram_linked: Boolean(user.telegram_chat_id),
      },
    });
  } catch (err) {
    console.error('[AUTH] Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// POST /api/auth/logout
router.post('/logout', (req, res) => {
  res.clearCookie('token', { httpOnly: true, sameSite: 'lax' });
  res.json({ message: 'Logged out' });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  const user = db.prepare(`
    SELECT id, email, display_name, role, leaderboard_visibility,
           telegram_chat_id, leetcode_username, codeforces_handle, is_active
    FROM users
    WHERE id = ?
  `).get(req.user.id);

  if (!user) return res.status(404).json({ error: 'User not found' });

  res.json({
    user: {
      ...user,
      telegram_linked: Boolean(user.telegram_chat_id),
    },
  });
});

// PATCH /api/auth/preferences (update leaderboard visibility & coding platform handles)
router.patch('/preferences', requireAuth, (req, res) => {
  const { leaderboard_visibility, leetcode_username, codeforces_handle } = req.body || {};
  const allowed = ['PUBLIC', 'ANONYMOUS', 'HIDDEN'];

  if (leaderboard_visibility !== undefined) {
    if (!allowed.includes(leaderboard_visibility)) {
      return res.status(400).json({ error: 'Must be PUBLIC, ANONYMOUS, or HIDDEN' });
    }
    db.prepare(`UPDATE users SET leaderboard_visibility = ? WHERE id = ?`)
      .run(leaderboard_visibility, req.user.id);
  }

  if (leetcode_username !== undefined) {
    const cleanLC = String(leetcode_username || '').trim() || null;
    db.prepare(`UPDATE users SET leetcode_username = ? WHERE id = ?`)
      .run(cleanLC, req.user.id);
  }

  if (codeforces_handle !== undefined) {
    const cleanCF = String(codeforces_handle || '').trim() || null;
    db.prepare(`UPDATE users SET codeforces_handle = ? WHERE id = ?`)
      .run(cleanCF, req.user.id);
  }

  const updated = db.prepare(`
    SELECT leaderboard_visibility, leetcode_username, codeforces_handle
    FROM users
    WHERE id = ?
  `).get(req.user.id);

  res.json(updated);
});

// POST /api/auth/telegram-link-code (one-time code valid for 10 mins)
router.post('/telegram-link-code', requireAuth, (req, res) => {
  const code = crypto.randomInt(100000, 999999).toString();
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  db.prepare(`
    UPDATE users
    SET telegram_link_code = ?, link_code_expires_at = ?
    WHERE id = ?
  `).run(code, expiresAt, req.user.id);

  res.json({
    code,
    expiresAt,
    instruction: `Send "/start ${code}" to the shared Telegram bot within 10 minutes.`,
  });
});

export default router;