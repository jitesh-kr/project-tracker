import express from 'express';
import bcrypt from 'bcrypt';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/role.js';

const router = express.Router();

// All routes below require an authenticated ADMIN
router.use(requireAuth, requireRole('ADMIN'));

// GET /api/admin/users — list all users
router.get('/users', (req, res) => {
  const users = db.prepare(`
    SELECT id, email, display_name, role, leaderboard_visibility,
           (telegram_chat_id IS NOT NULL) AS telegram_linked,
           is_active, created_at
    FROM users
    ORDER BY created_at ASC
  `).all();

  res.json({ users });
});

// POST /api/admin/users — create a new MEMBER or ADMIN
router.post('/users', async (req, res) => {
  const { email, password, display_name, role = 'MEMBER' } = req.body;
  if (!email || !password || !display_name) {
    return res.status(400).json({ error: 'email, password, and display_name are required' });
  }
  if (!['ADMIN', 'MEMBER'].includes(role)) {
    return res.status(400).json({ error: 'role must be ADMIN or MEMBER' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.trim());
  if (existing) {
    return res.status(409).json({ error: 'Email already exists' });
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const info = db.prepare(`
    INSERT INTO users (email, password_hash, display_name, role)
    VALUES (?, ?, ?, ?)
  `).run(email.trim(), passwordHash, display_name.trim(), role);

  // Create default coding goal row for the new user
  db.prepare('INSERT OR IGNORE INTO coding_goals (user_id) VALUES (?)').run(info.lastInsertRowid);

  res.status(201).json({
    id: info.lastInsertRowid,
    email: email.trim(),
    display_name: display_name.trim(),
    role,
  });
});

// PATCH /api/admin/users/:userId — update role, active status, or reset password
router.patch('/users/:userId', async (req, res) => {
  const userId = Number(req.params.userId);
  const { role, is_active, new_password } = req.body;

  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  if (role && ['ADMIN', 'MEMBER'].includes(role)) {
    db.prepare('UPDATE users SET role = ? WHERE id = ?').run(role, userId);
  }
  if (typeof is_active === 'boolean') {
    db.prepare('UPDATE users SET is_active = ? WHERE id = ?').run(is_active ? 1 : 0, userId);
  }
  if (new_password && new_password.length >= 6) {
    const hash = await bcrypt.hash(new_password, 10);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, userId);
  }

  res.json({ status: 'updated' });
});

// GET /api/admin/users/:userId/overview — explicit Admin inspection route
router.get('/users/:userId/overview', (req, res) => {
  const userId = Number(req.params.userId);
  const user = db.prepare(`
    SELECT id, email, display_name, role, leaderboard_visibility, is_active, created_at
    FROM users WHERE id = ?
  `).get(userId);

  if (!user) return res.status(404).json({ error: 'User not found' });

  const codingProblems = db.prepare(`
    SELECT id, title, url, difficulty, topics, solved_at, notes
    FROM coding_problems WHERE user_id = ? ORDER BY solved_at DESC LIMIT 50
  `).all(userId);

  const jobApplications = db.prepare(`
    SELECT id, company, position, job_url, location, expected_ctc, status, applied_at, notes, updated_at
    FROM job_applications WHERE user_id = ? ORDER BY updated_at DESC
  `).all(userId);

  res.json({ user, codingProblems, jobApplications });
});


// POST /api/admin/users/:userId/reset-password
router.post('/users/:userId/reset-password', async (req, res) => {
  const userId = Number(req.params.userId);
  const { new_password } = req.body;

  if (!new_password || new_password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }

  const user = db.prepare('SELECT id FROM users WHERE id = ?').get(userId);
  if (!user) return res.status(404).json({ error: 'User not found' });

  const hash = await bcrypt.hash(new_password, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, userId);

  res.json({ status: 'updated' });
});

export default router;