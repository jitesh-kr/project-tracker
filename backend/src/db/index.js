import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = process.env.DB_PATH || path.join(__dirname, '../../data/app.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new Database(dbPath);

// Performance & safety pragmas for SQLite
db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');
db.pragma('busy_timeout = 5000');

export function initDatabase() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schemaSql);

  // Safely add LeetCode & Codeforces columns to existing DBs
  const userCols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!userCols.includes('leetcode_username')) {
    db.exec('ALTER TABLE users ADD COLUMN leetcode_username TEXT');
  }
  if (!userCols.includes('codeforces_handle')) {
    db.exec('ALTER TABLE users ADD COLUMN codeforces_handle TEXT');
  }

  console.log(`[DB] SQLite initialized in WAL mode at ${dbPath}`);
}