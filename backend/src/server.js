import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { db, initDatabase } from './db/index.js';
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import codingRoutes from './routes/coding.routes.js';
import leaderboardRoutes from './routes/leaderboard.routes.js';
import jobsRoutes from './routes/jobs.routes.js';
import { initBot } from './bot/index.js';
import { initScheduler } from './scheduler/index.js';

initDatabase();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json());
app.use(cookieParser());

// Health check for Uptime Kuma (verifies API + SQLite responsiveness)
app.get('/api/health', (req, res) => {
  try {
    db.prepare('SELECT 1').get();
    res.json({
      status: 'ok',
      db: 'connected',
      uptimeSec: Math.floor(process.uptime()),
      timestamp: new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    });
  } catch (err) {
    res.status(500).json({ status: 'error', db: 'disconnected' });
  }
});

//  module routes :

app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/coding', codingRoutes);
app.use('/api/leaderboard', leaderboardRoutes);
app.use('/api/jobs', jobsRoutes);

// app.listen(PORT, () => {
//   console.log(`[API] Server running on http://localhost:${PORT} (TZ: ${process.env.TZ || 'Asia/Kolkata'})`);
// });
app.listen(PORT, () => {
  console.log(`[API] Server running on http://localhost:${PORT} (TZ: ${process.env.TZ || 'Asia/Kolkata'})`);
  initBot();
  initScheduler();
});