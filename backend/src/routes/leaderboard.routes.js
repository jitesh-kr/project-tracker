import express from 'express';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();
router.use(requireAuth);

// GET /api/leaderboard?period=all|weekly|monthly
router.get('/', (req, res) => {
  const period = req.query.period || 'all';
  let dateFilter = '';

  if (period === 'weekly') {
    dateFilter = `AND datetime(cp.solved_at) >= datetime('now', '-7 days')`;
  } else if (period === 'monthly') {
    dateFilter = `AND datetime(cp.solved_at) >= datetime('now', '-30 days')`;
  }

  const rows = db.prepare(`
    SELECT
      u.id,
      u.display_name,
      u.leaderboard_visibility,
      COUNT(cp.id) AS total_solved,
      SUM(CASE WHEN cp.difficulty = 'EASY' THEN 1 ELSE 0 END) AS easy_count,
      SUM(CASE WHEN cp.difficulty = 'MEDIUM' THEN 1 ELSE 0 END) AS medium_count,
      SUM(CASE WHEN cp.difficulty = 'HARD' THEN 1 ELSE 0 END) AS hard_count
    FROM users u
    LEFT JOIN coding_problems cp
      ON cp.user_id = u.id ${dateFilter}
    WHERE u.is_active = 1
      AND u.leaderboard_visibility != 'HIDDEN'
    GROUP BY u.id
    ORDER BY total_solved DESC, hard_count DESC, medium_count DESC
  `).all();

  const leaderboard = rows.map((row, idx) => {
    const isMe = row.id === req.user.id;
    const isAnonymous = row.leaderboard_visibility === 'ANONYMOUS' && !isMe;

    return {
      rank: idx + 1,
      displayName: isAnonymous ? `Coder #${idx + 1}` : row.display_name,
      isAnonymous: row.leaderboard_visibility === 'ANONYMOUS',
      isCurrentUser: isMe,
      totalSolved: row.total_solved || 0,
      easy: row.easy_count || 0,
      medium: row.medium_count || 0,
      hard: row.hard_count || 0,
    };
  });

  // Aggregate team stats across ALL active users (even hidden ones)
  const teamTotals = db.prepare(`
    SELECT
      COUNT(cp.id) AS total_problems,
      COUNT(DISTINCT cp.user_id) AS active_coders
    FROM coding_problems cp
    JOIN users u ON u.id = cp.user_id
    WHERE u.is_active = 1 ${dateFilter}
  `).get();

  res.json({
    period,
    teamTotals: {
      totalProblems: teamTotals?.total_problems || 0,
      activeCoders: teamTotals?.active_coders || 0,
    },
    leaderboard,
  });
});

export default router;