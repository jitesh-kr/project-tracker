PRAGMA foreign_keys = ON;

-- 1. Users (Auth, Roles, Leaderboard Privacy & Telegram Linking)
CREATE TABLE IF NOT EXISTS users (
  id                     INTEGER PRIMARY KEY AUTOINCREMENT,
  email                  TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash          TEXT NOT NULL,
  display_name           TEXT NOT NULL,
  role                   TEXT NOT NULL DEFAULT 'MEMBER'
                         CHECK (role IN ('ADMIN', 'MEMBER')),
  leaderboard_visibility TEXT NOT NULL DEFAULT 'PUBLIC'
                         CHECK (leaderboard_visibility IN ('PUBLIC', 'ANONYMOUS', 'HIDDEN')),
  telegram_chat_id       TEXT UNIQUE,
  telegram_link_code     TEXT UNIQUE,
  link_code_expires_at   TEXT,
  is_active              INTEGER NOT NULL DEFAULT 1,
  created_at             TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Module 1: Coding Practice Logs
CREATE TABLE IF NOT EXISTS coding_problems (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id        INTEGER NOT NULL,
  title          TEXT NOT NULL,
  url            TEXT NOT NULL,
  normalized_url TEXT NOT NULL,
  difficulty     TEXT NOT NULL CHECK (difficulty IN ('EASY', 'MEDIUM', 'HARD')),
  topics         TEXT NOT NULL DEFAULT '[]',
  solved_at      TEXT NOT NULL,
  notes          TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_coding_user_url
  ON coding_problems (user_id, normalized_url, solved_at DESC);
CREATE INDEX IF NOT EXISTS idx_coding_user_solved
  ON coding_problems (user_id, solved_at);

-- 3. Module 1: Daily Coding Goals & Reminder Settings
CREATE TABLE IF NOT EXISTS coding_goals (
  user_id           INTEGER PRIMARY KEY,
  daily_target      INTEGER NOT NULL DEFAULT 1 CHECK (daily_target >= 1),
  reminder_time     TEXT NOT NULL DEFAULT '21:00',
  reminders_enabled INTEGER NOT NULL DEFAULT 1,
  updated_at        TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 4. Module 2: Job Applications
CREATE TABLE IF NOT EXISTS job_applications (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id      INTEGER NOT NULL,
  company      TEXT NOT NULL,
  position     TEXT NOT NULL,
  job_url      TEXT,
  location     TEXT,
  expected_ctc TEXT,
  status       TEXT NOT NULL DEFAULT 'INTERESTED'
               CHECK (status IN (
                 'INTERESTED',
                 'APPLIED',
                 'ONLINE_ASSESSMENT',
                 'INTERVIEW',
                 'OFFER',
                 'REJECTED',
                 'WITHDRAWN'
               )),
  applied_at   TEXT,
  notes        TEXT,
  created_at   TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at   TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_jobs_user_status
  ON job_applications (user_id, status);

-- 5. Module 2: Interview Rounds (multiple per application)
CREATE TABLE IF NOT EXISTS interviews (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL,
  user_id        INTEGER NOT NULL,
  round_name     TEXT NOT NULL,
  scheduled_at   TEXT NOT NULL,
  reminded_24h   INTEGER NOT NULL DEFAULT 0,
  reminded_1h    INTEGER NOT NULL DEFAULT 0,
  notes          TEXT,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (application_id) REFERENCES job_applications(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_interviews_schedule
  ON interviews (scheduled_at, reminded_24h, reminded_1h);

-- 6. Module 2: Custom Follow-up Reminders
CREATE TABLE IF NOT EXISTS follow_up_reminders (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  application_id INTEGER NOT NULL,
  user_id        INTEGER NOT NULL,
  remind_at      TEXT NOT NULL,
  message        TEXT NOT NULL,
  sent           INTEGER NOT NULL DEFAULT 0,
  created_at     TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (application_id) REFERENCES job_applications(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_followups_pending
  ON follow_up_reminders (sent, remind_at);