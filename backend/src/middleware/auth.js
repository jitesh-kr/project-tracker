import jwt from 'jsonwebtoken';
import { db } from '../db/index.js';

export function requireAuth(req, res, next) {
  const token = req.cookies?.token;

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = db.prepare(`
      SELECT id, email, display_name, role, leaderboard_visibility, telegram_chat_id, is_active
      FROM users
      WHERE id = ?
    `).get(payload.userId || payload.userId || payload.sub);

    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'Invalid or deactivated account' });
    }

    req.user = user;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired session' });
  }
}