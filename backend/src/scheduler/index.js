import cron from 'node-cron';
import { db } from '../db/index.js';
import { sendDM, buildSummaryMessage } from '../bot/index.js';
import { todayIST } from '../utils/time.js';
import { syncUserCodingPlatforms } from '../utils/codingPlatforms.js';

function currentISTHHMM() {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date());
}

export function initScheduler() {
  // 1. Every minute: daily coding reminders, 24h/1h interview alerts, follow-ups
  cron.schedule(
    '* * * * *',
    async () => {
      const hhmm = currentISTHHMM();
      const today = todayIST();
      const nowMs = Date.now();

      // (a) Daily coding reminders
      const dueGoals = db
        .prepare(`
          SELECT g.user_id, g.daily_target, u.telegram_chat_id, u.display_name
          FROM coding_goals g
          JOIN users u ON u.id = g.user_id
          WHERE g.reminders_enabled = 1
            AND g.reminder_time = ?
            AND u.telegram_chat_id IS NOT NULL
            AND u.is_active = 1
        `)
        .all(hhmm);

      for (const g of dueGoals) {
        const solvedToday = db
          .prepare(`SELECT COUNT(*) AS count FROM coding_problems WHERE user_id = ? AND substr(solved_at, 1, 10) = ?`)
          .get(g.user_id, today).count;

        if (solvedToday < g.daily_target) {
          await sendDM(
            g.telegram_chat_id,
            `⏰ *Daily Coding Reminder*\nHey ${g.display_name}! You've solved *${solvedToday}/${g.daily_target}* problems today. Solve one before midnight IST to keep your streak alive! 🔥`
          );
        }
      }

      // (b) Interview reminders (24h and 1h before)
      const upcomingInterviews = db
        .prepare(`
          SELECT i.*, ja.company, ja.position, u.telegram_chat_id
          FROM interviews i
          JOIN job_applications ja ON ja.id = i.application_id
          JOIN users u ON u.id = i.user_id
          WHERE u.telegram_chat_id IS NOT NULL
            AND u.is_active = 1
            AND (i.reminded_24h = 0 OR i.reminded_1h = 0)
        `)
        .all();

      for (const iv of upcomingInterviews) {
        const schedMs = Date.parse(iv.scheduled_at);
        if (Number.isNaN(schedMs)) continue;

        const hoursLeft = (schedMs - nowMs) / (1000 * 60 * 60);

        if (iv.reminded_24h === 0 && hoursLeft > 1 && hoursLeft <= 24) {
          await sendDM(
            iv.telegram_chat_id,
            `🗓 *Interview in ~24 Hours*\n• Company: *${iv.company}* (${iv.position})\n• Round: *${iv.round_name}*\n• Time: \`${iv.scheduled_at.replace('T', ' ').slice(0, 16)} IST\``
          );
          db.prepare('UPDATE interviews SET reminded_24h = 1 WHERE id = ?').run(iv.id);
        }

        if (iv.reminded_1h === 0 && hoursLeft > 0 && hoursLeft <= 1) {
          await sendDM(
            iv.telegram_chat_id,
            `🚨 *Interview in < 1 Hour!*\n• Company: *${iv.company}* (${iv.position})\n• Round: *${iv.round_name}*\n• Time: \`${iv.scheduled_at.replace('T', ' ').slice(0, 16)} IST\`\nGood luck! 💪`
          );
          db.prepare('UPDATE interviews SET reminded_1h = 1 WHERE id = ?').run(iv.id);
        }
      }

      // (c) Custom follow-up reminders
      const pendingFollowUps = db
        .prepare(`
          SELECT f.*, ja.company, ja.position, u.telegram_chat_id
          FROM follow_up_reminders f
          JOIN job_applications ja ON ja.id = f.application_id
          JOIN users u ON u.id = f.user_id
          WHERE f.sent = 0
            AND u.telegram_chat_id IS NOT NULL
            AND u.is_active = 1
        `)
        .all();

      for (const f of pendingFollowUps) {
        const remindMs = Date.parse(f.remind_at);
        if (Number.isNaN(remindMs) || remindMs > nowMs) continue;

        await sendDM(
          f.telegram_chat_id,
          `📌 *Follow-up Reminder*\n• *${f.company}* (${f.position})\n• Note: ${f.message}`
        );
        db.prepare('UPDATE follow_up_reminders SET sent = 1 WHERE id = ?').run(f.id);
      }
    },
    { timezone: 'Asia/Kolkata' }
  );

  // 2. Weekly summary — every Sunday at 9:00 PM IST
  cron.schedule(
    '0 21 * * 0',
    async () => {
      const users = db
        .prepare('SELECT id, telegram_chat_id FROM users WHERE telegram_chat_id IS NOT NULL AND is_active = 1')
        .all();
      for (const u of users) {
        await sendDM(u.telegram_chat_id, buildSummaryMessage(u.id, 'weekly'));
      }
    },
    { timezone: 'Asia/Kolkata' }
  );

  // 3. Monthly summary — 1st of every month at 9:00 AM IST
  cron.schedule(
    '0 9 1 * *',
    async () => {
      const users = db
        .prepare('SELECT id, telegram_chat_id FROM users WHERE telegram_chat_id IS NOT NULL AND is_active = 1')
        .all();
      for (const u of users) {
        await sendDM(u.telegram_chat_id, buildSummaryMessage(u.id, 'monthly'));
      }
    },
    { timezone: 'Asia/Kolkata' }
  );

  // 4. Every 15 minutes — auto-sync LeetCode & Codeforces for linked users (IST)
  cron.schedule(
    '*/15 * * * *',
    async () => {
      const users = db
        .prepare(
          `SELECT id, leetcode_username, codeforces_handle FROM users
           WHERE is_active = 1 AND (leetcode_username IS NOT NULL OR codeforces_handle IS NOT NULL)`
        )
        .all();

      for (const u of users) {
        await syncUserCodingPlatforms(db, u).catch((err) =>
          console.error(`[SYNC] User ${u.id} failed:`, err.message)
        );
      }
    },
    { timezone: 'Asia/Kolkata' }
  );

  console.log('[CRON] IST Scheduler initialized (Asia/Kolkata).');
}