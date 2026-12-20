import { Bot } from 'grammy';
import { db } from '../db/index.js';
import { nowISTISO, todayIST } from '../utils/time.js';

let botInstance = null;

function getUserByChatId(chatId) {
  return db
    .prepare('SELECT * FROM users WHERE telegram_chat_id = ? AND is_active = 1')
    .get(String(chatId));
}

function normalizeUrl(raw) {
  try {
    const u = new URL(raw.trim());
    return `${u.origin}${u.pathname}`.replace(/\/+$/, '').toLowerCase();
  } catch {
    return raw.trim().toLowerCase();
  }
}

export async function sendDM(chatId, text) {
  if (!botInstance || !chatId) return false;
  try {
    await botInstance.api.sendMessage(String(chatId), text, { parse_mode: 'Markdown' });
    return true;
  } catch (err) {
    console.error(`[BOT] Failed to send DM to ${chatId}:`, err.message);
    return false;
  }
}

export function buildSummaryMessage(userId, period = 'weekly') {
  const days = period === 'monthly' ? 30 : 7;
  const label = period === 'monthly' ? 'Monthly (30d)' : 'Weekly (7d)';

  const codingRows = db
    .prepare(`
      SELECT difficulty, COUNT(*) AS count
      FROM coding_problems
      WHERE user_id = ? AND datetime(solved_at) >= datetime('now', ?)
      GROUP BY difficulty
    `)
    .all(userId, `-${days} days`);

  const diffCounts = { EASY: 0, MEDIUM: 0, HARD: 0 };
  let totalSolved = 0;
  for (const r of codingRows) {
    if (r.difficulty in diffCounts) diffCounts[r.difficulty] = r.count;
    totalSolved += r.count;
  }

  const jobRows = db
    .prepare(`
      SELECT status, COUNT(*) AS count
      FROM job_applications
      WHERE user_id = ? AND datetime(created_at) >= datetime('now', ?)
      GROUP BY status
    `)
    .all(userId, `-${days} days`);

  let totalJobs = 0;
  let offers = 0;
  let interviews = 0;
  for (const r of jobRows) {
    totalJobs += r.count;
    if (r.status === 'OFFER') offers = r.count;
    if (r.status === 'INTERVIEW') interviews = r.count;
  }

  return [
    `📊 *${label} Summary*`,
    '',
    `💻 *Coding Practice*`,
    `• Solved: *${totalSolved}* (Easy: ${diffCounts.EASY} | Med: ${diffCounts.MEDIUM} | Hard: ${diffCounts.HARD})`,
    '',
    `💼 *Job Tracker*`,
    `• New applications: *${totalJobs}*`,
    `• Interviews: *${interviews}* | Offers: *${offers}*`,
  ].join('\n');
}

export function initBot() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    console.log('[BOT] TELEGRAM_BOT_TOKEN not set — skipping Telegram bot startup.');
    return null;
  }

  const bot = new Bot(token);
  botInstance = bot;

  // /start <code> — Link Telegram account to web profile
  bot.command('start', async (ctx) => {
    const code = ctx.match?.trim().toUpperCase();
    const chatId = String(ctx.chat.id);

    if (!code) {
      const existing = getUserByChatId(chatId);
      if (existing) {
        return ctx.reply(`👋 Welcome back, *${existing.display_name}*! Use /help to see commands.`, {
          parse_mode: 'Markdown',
        });
      }
      return ctx.reply(
        '👋 Welcome! To link your account:\n1. Open the web dashboard and click *Link Telegram*.\n2. Send `/start LINK-XXXXXX` here.',
        { parse_mode: 'Markdown' }
      );
    }

    const user = db
      .prepare('SELECT * FROM users WHERE telegram_link_code = ? AND is_active = 1')
      .get(code);

    if (!user) {
      return ctx.reply('❌ Invalid or already-used link code.');
    }

    if (user.link_code_expires_at && new Date(user.link_code_expires_at) < new Date()) {
      return ctx.reply('⌛ This link code has expired. Generate a fresh one from the web dashboard.');
    }

    db.prepare(`
      UPDATE users
      SET telegram_chat_id = ?, telegram_link_code = NULL, link_code_expires_at = NULL
      WHERE id = ?
    `).run(chatId, user.id);

    return ctx.reply(
      `✅ Linked successfully to *${user.display_name}*!\nUse /help to see all available commands.`,
      { parse_mode: 'Markdown' }
    );
  });

  // /help
  bot.command('help', async (ctx) => {
    return ctx.reply(
      [
        '🤖 *Available Commands*',
        '• `/start <code>` — Link your account',
        '• `/log <url> <easy|medium|hard> <topics>` — Log a solved problem',
        '• `/streak` — Check today’s progress & streak',
        '• `/jobs` — View active applications & upcoming interviews',
        '• `/summary` — Get your weekly summary',
        '• `/help` — Show this message',
      ].join('\n'),
      { parse_mode: 'Markdown' }
    );
  });

  // /log <url> <easy|medium|hard> <topics...>
  bot.command('log', async (ctx) => {
    const user = getUserByChatId(ctx.chat.id);
    if (!user) return ctx.reply('🔒 Please link your account first using `/start <code>`.', { parse_mode: 'Markdown' });

    const parts = (ctx.match || '').trim().split(/\s+/);
    if (parts.length < 2) {
      return ctx.reply('Usage: `/log <url> <easy|medium|hard> [topic1,topic2]`', { parse_mode: 'Markdown' });
    }

    const [rawUrl, rawDiff, ...topicParts] = parts;
    const difficulty = rawDiff.toUpperCase();
    if (!['EASY', 'MEDIUM', 'HARD'].includes(difficulty)) {
      return ctx.reply('❌ Difficulty must be `easy`, `medium`, or `hard`.', { parse_mode: 'Markdown' });
    }

    const normalized = normalizeUrl(rawUrl);

    // Enforce 6-day duplicate URL cooldown
    const recent = db
      .prepare(`
        SELECT solved_at FROM coding_problems
        WHERE user_id = ? AND lower(trim(url, '/')) = ?
        ORDER BY solved_at DESC LIMIT 1
      `)
      .get(user.id, normalized);

    if (recent) {
      const diffDays = (Date.now() - new Date(recent.solved_at).getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays < 6) {
        return ctx.reply(
          `⏳ Already logged ${Math.floor(diffDays)} day(s) ago. You can re-log it for revision after 6 days.`
        );
      }
    }

    const topics = topicParts.length
      ? topicParts.join(' ').split(',').map((t) => t.trim()).filter(Boolean)
      : [];

    // Derive a clean title from the URL slug
    const slug = normalized.split('/').filter(Boolean).pop() || 'LeetCode Problem';
    const title = slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

    db.prepare(`
      INSERT INTO coding_problems (user_id, title, url, difficulty, topics, solved_at, notes)
      VALUES (?, ?, ?, ?, ?, ?, '')
    `).run(user.id, title, normalized, difficulty, JSON.stringify(topics), nowISTISO());

    return ctx.reply(`✅ Logged *${title}* (${difficulty})!`, { parse_mode: 'Markdown' });
  });

  // /streak
  bot.command('streak', async (ctx) => {
    const user = getUserByChatId(ctx.chat.id);
    if (!user) return ctx.reply('🔒 Please link your account first using `/start <code>`.', { parse_mode: 'Markdown' });

    const goal = db
      .prepare('SELECT daily_target FROM coding_goals WHERE user_id = ?')
      .get(user.id) || { daily_target: 1 };

    const today = todayIST();
    const todayCount = db
      .prepare(`SELECT COUNT(*) AS count FROM coding_problems WHERE user_id = ? AND substr(solved_at, 1, 10) = ?`)
      .get(user.id, today).count;

    const statusBadge =
      todayCount === 0
        ? '⚪ 0 solved today'
        : todayCount >= goal.daily_target
          ? '🟢 Daily target completed!'
          : '🟡 Streak safe (below target)';

    return ctx.reply(
      `🔥 *Daily Progress (${today})*\n• Solved today: *${todayCount} / ${goal.daily_target}*\n• Status: ${statusBadge}`,
      { parse_mode: 'Markdown' }
    );
  });

  // /jobs
  bot.command('jobs', async (ctx) => {
    const user = getUserByChatId(ctx.chat.id);
    if (!user) return ctx.reply('🔒 Please link your account first using `/start <code>`.', { parse_mode: 'Markdown' });

    const apps = db
      .prepare(`
        SELECT company, position, status
        FROM job_applications
        WHERE user_id = ? AND status NOT IN ('REJECTED', 'WITHDRAWN')
        ORDER BY updated_at DESC LIMIT 10
      `)
      .all(user.id);

    const interviews = db
      .prepare(`
        SELECT i.round_name, i.scheduled_at, ja.company
        FROM interviews i
        JOIN job_applications ja ON ja.id = i.application_id
        WHERE i.user_id = ? AND datetime(i.scheduled_at) >= datetime(?)
        ORDER BY i.scheduled_at ASC LIMIT 5
      `)
      .all(user.id, nowISTISO());

    const lines = ['💼 *Active Applications*'];
    if (!apps.length) lines.push('• No active applications yet.');
    for (const a of apps) lines.push(`• *${a.company}* — ${a.position} (${a.status})`);

    lines.push('', '🗓 *Upcoming Interviews*');
    if (!interviews.length) lines.push('• None scheduled.');
    for (const iv of interviews) {
      lines.push(`• *${iv.company}* (${iv.round_name}) — \`${iv.scheduled_at.replace('T', ' ').slice(0, 16)} IST\``);
    }

    return ctx.reply(lines.join('\n'), { parse_mode: 'Markdown' });
  });

  // /summary
  bot.command('summary', async (ctx) => {
    const user = getUserByChatId(ctx.chat.id);
    if (!user) return ctx.reply('🔒 Please link your account first using `/start <code>`.', { parse_mode: 'Markdown' });

    return ctx.reply(buildSummaryMessage(user.id, 'weekly'), { parse_mode: 'Markdown' });
  });

  bot.catch((err) => console.error('[BOT] Error:', err));
  bot.start({ onStart: (info) => console.log(`[BOT] Running as @${info.username}`) });

  return bot;
}