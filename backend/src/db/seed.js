import 'dotenv/config';
import bcrypt from 'bcrypt';
import { db, initDatabase } from './index.js';

initDatabase();

const email = process.env.ADMIN_EMAIL || 'admin@tracker.local';
const password = process.env.ADMIN_PASSWORD || 'admin1234';
const displayName = process.env.ADMIN_NAME || 'Jitesh';

const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
if (existing) {
  console.log(`[SEED] Admin already exists: ${email}`);
  process.exit(0);
}

const hash = await bcrypt.hash(password, 10);
const info = db.prepare(`
  INSERT INTO users (email, password_hash, display_name, role)
  VALUES (?, ?, ?, 'ADMIN')
`).run(email, hash, displayName);

db.prepare('INSERT OR IGNORE INTO coding_goals (user_id) VALUES (?)').run(info.lastInsertRowid);

console.log(`[SEED] Created ADMIN user: ${email} (password: ${password})`);