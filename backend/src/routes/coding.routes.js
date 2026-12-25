import express from 'express';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { nowISTISO, toISTDateKey, shiftDateKey } from '../utils/time.js';
import { normalizeProblemUrl } from '../utils/url.js';
import {
  syncUserCodingPlatforms,
  fetchLeetCodeProfile,
  fetchCodeforcesProfile,
} from '../utils/codingPlatforms.js';

const router = express.Router();
router.use(requireAuth);

const COOLDOWN_DAYS = 6;
const VALID_DIFFICULTIES = new Set(['EASY', 'MEDIUM', 'HARD']);

function getUserGoal(userId) {
  let goal = db.prepare(`SELECT * FROM coding_goals WHERE user_id = ?`).get(userId);
  if (!goal) {
    db.prepare(`
      INSERT INTO coding_goals (user_id, daily_target, reminder_time, reminders_enabled)
      VALUES (?, 1, '21:00', 1)
    `).run(userId);
    goal = db.prepare(`SELECT * FROM coding_goals WHERE user_id = ?`).get(userId);
  }
  return goal;
}

// POST /api/coding/problems — Log a solved problem (with 6-day duplicate URL cooldown)
router.post('/problems', (req, res) => {
  const { title, url, difficulty, topics = [], notes = '' } = req.body || {};

  if (!title || !url || !difficulty) {
    return res.status(400).json({ error: 'title, url, and difficulty are required' });
  }

  const diff = String(difficulty).toUpperCase();
  if (!VALID_DIFFICULTIES.has(diff)) {
    return res.status(400).json({ error: 'difficulty must be EASY, MEDIUM, or HARD' });
  }

  const normalizedUrl = normalizeProblemUrl(url);

  // Enforce 6-day duplicate URL cooldown for this user
  const lastLog = db.prepare(`
    SELECT id, title, solved_at
    FROM coding_problems
    WHERE user_id = ? AND normalized_url = ?
    ORDER BY solved_at DESC
    LIMIT 1
  `).get(req.user.id, normalizedUrl);

  if (lastLog) {
    const msSinceLast = Date.now() - new Date(lastLog.solved_at).getTime();
    const daysSinceLast = msSinceLast / (1000 * 60 * 60 * 24);
    if (daysSinceLast < COOLDOWN_DAYS) {
      const remaining = Math.ceil(COOLDOWN_DAYS - daysSinceLast);
      return res.status(409).json({
        error: `Already logged "${lastLog.title}" recently. You can re-log this problem for revision in ${remaining} day(s).`,
        lastLoggedAt: lastLog.solved_at,
      });
    }
  }

  const solvedAt = nowISTISO();
  const topicsJson = JSON.stringify(Array.isArray(topics) ? topics : []);

  const result = db.prepare(`
    INSERT INTO coding_problems (user_id, title, url, normalized_url, difficulty, topics, solved_at, notes)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(req.user.id, title.trim(), url.trim(), normalizedUrl, diff, topicsJson, solvedAt, notes);

  const created = db.prepare(`SELECT * FROM coding_problems WHERE id = ?`).get(result.lastInsertRowid);
  res.status(201).json({ ...created, topics: JSON.parse(created.topics || '[]') });
});

// GET /api/coding/problems — List own solved problems (optional filters)
router.get('/problems', (req, res) => {
  const { difficulty, limit = 100 } = req.query;
  let query = `
    SELECT id, title, url, difficulty, topics, solved_at, notes
    FROM coding_problems
    WHERE user_id = ?
  `;
  const params = [req.user.id];

  if (difficulty && VALID_DIFFICULTIES.has(String(difficulty).toUpperCase())) {
    query += ` AND difficulty = ?`;
    params.push(String(difficulty).toUpperCase());
  }

  query += ` ORDER BY solved_at DESC LIMIT ?`;
  params.push(Math.min(Number(limit) || 100, 500));

  const rows = db.prepare(query).all(...params).map((r) => ({
    ...r,
    topics: JSON.parse(r.topics || '[]'),
  }));

  res.json({ problems: rows });
});

// DELETE /api/coding/problems/:id — Delete own problem log
router.delete('/problems/:id', (req, res) => {
  const info = db.prepare(`
    DELETE FROM coding_problems
    WHERE id = ? AND user_id = ?
  `).run(req.params.id, req.user.id);

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Problem record not found' });
  }
  res.json({ deleted: true });
});

// GET /api/coding/goals — Get own daily coding goal & reminder settings
router.get('/goals', (req, res) => {
  const goal = getUserGoal(req.user.id);
  res.json(goal);
});

// PUT /api/coding/goals — Update own daily coding goal & IST reminder time
router.put('/goals', (req, res) => {
  const { daily_target, reminder_time, reminders_enabled } = req.body || {};
  const current = getUserGoal(req.user.id);

  const newTarget = daily_target !== undefined ? Math.max(1, Number(daily_target)) : current.daily_target;
  const newTime = reminder_time !== undefined ? String(reminder_time) : current.reminder_time;
  const newEnabled = reminders_enabled !== undefined ? (reminders_enabled ? 1 : 0) : current.reminders_enabled;

  db.prepare(`
    UPDATE coding_goals
    SET daily_target = ?, reminder_time = ?, reminders_enabled = ?, updated_at = datetime('now')
    WHERE user_id = ?
  `).run(newTarget, newTime, newEnabled, req.user.id);

  res.json(getUserGoal(req.user.id));
});

// GET /api/coding/stats — Streak, today's progress, difficulty breakdown & 180-day heatmap
router.get('/stats', (req, res) => {
  const goal = getUserGoal(req.user.id);
  const rows = db.prepare(`
    SELECT difficulty, solved_at
    FROM coding_problems
    WHERE user_id = ?
    ORDER BY solved_at DESC
  `).all(req.user.id);

  const countsByDay = {};
  const byDifficulty = { EASY: 0, MEDIUM: 0, HARD: 0 };

  for (const row of rows) {
    const dayKey = toISTDateKey(row.solved_at);
    countsByDay[dayKey] = (countsByDay[dayKey] || 0) + 1;
    if (byDifficulty[row.difficulty] !== undefined) byDifficulty[row.difficulty] += 1;
  }

  const todayKey = toISTDateKey();
  const todayCount = countsByDay[todayKey] || 0;

  // Calculate current streak (counting days with >= 1 solved problem)
  let streak = 0;
  let cursor = todayCount > 0 ? todayKey : shiftDateKey(todayKey, -1);
  while (countsByDay[cursor] > 0) {
    streak += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  // Build 180-day heatmap with orange-yellow (PARTIAL) vs green (MET) status
  const days = [];
  for (let i = 179; i >= 0; i--) {
    const date = shiftDateKey(todayKey, -i);
    const count = countsByDay[date] || 0;
    let status = 'NONE';
    if (count >= goal.daily_target) status = 'MET';       // Green
    else if (count >= 1) status = 'PARTIAL';              // Orange-Yellow

    days.push({ date, count, status });
  }

  res.json({
    today: {
      date: todayKey,
      count: todayCount,
      target: goal.daily_target,
      status: todayCount >= goal.daily_target ? 'MET' : todayCount >= 1 ? 'PARTIAL' : 'NONE',
    },
    currentStreak: streak,
    totalSolved: rows.length,
    byDifficulty,
    heatmap: days,
  });
});

// GET /api/coding/profiles — Live LeetCode & Codeforces profile stats
router.get('/profiles', async (req, res) => {
  const user = db
    .prepare('SELECT id, leetcode_username, codeforces_handle FROM users WHERE id = ?')
    .get(req.user.id);

  const [leetcode, codeforces] = await Promise.all([
    user.leetcode_username ? fetchLeetCodeProfile(user.leetcode_username).catch(() => null) : null,
    user.codeforces_handle ? fetchCodeforcesProfile(user.codeforces_handle).catch(() => null) : null,
  ]);

  res.json({
    leetcode_username: user.leetcode_username || '',
    codeforces_handle: user.codeforces_handle || '',
    leetcode,
    codeforces,
  });
});

// POST /api/coding/sync — Manually sync today's solved problems from LeetCode & Codeforces
router.post('/sync', async (req, res) => {
  const user = db
    .prepare('SELECT id, leetcode_username, codeforces_handle FROM users WHERE id = ?')
    .get(req.user.id);

  if (!user.leetcode_username && !user.codeforces_handle) {
    return res.status(400).json({
      error: 'Link your LeetCode username or Codeforces handle in Settings first.',
    });
  }

  const summary = await syncUserCodingPlatforms(db, user);
  res.json(summary);
});
export default router;
