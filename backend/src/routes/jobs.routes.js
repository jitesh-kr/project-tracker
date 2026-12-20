import express from 'express';
import { db } from '../db/index.js';
import { requireAuth } from '../middleware/auth.js';
import { nowISTISO } from '../utils/time.js';

const router = express.Router();
router.use(requireAuth);

const VALID_STATUSES = [
  'INTERESTED',
  'APPLIED',
  'ONLINE_ASSESSMENT',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
  'WITHDRAWN',
];

const isValidStatus = (status) =>
  typeof status === 'string' && VALID_STATUSES.includes(status.toUpperCase());

const isValidDate = (value) =>
  typeof value === 'string' && !Number.isNaN(Date.parse(value));

const cleanText = (val) => (typeof val === 'string' && val.trim() ? val.trim() : null);

function findMyJob(jobId, userId) {
  return db
    .prepare('SELECT * FROM job_applications WHERE id = ? AND user_id = ?')
    .get(Number(jobId), userId);
}

// Reports & Upcoming Schedule (kept above /:id so Express matches them first)

router.get('/reports', (req, res) => {
  const period = req.query.period || 'all';
  let dateFilter = '';

  if (period === 'weekly') dateFilter = `AND datetime(created_at) >= datetime('now', '-7 days')`;
  if (period === 'monthly') dateFilter = `AND datetime(created_at) >= datetime('now', '-30 days')`;

  const rows = db.prepare(`
    SELECT status, COUNT(*) AS count
    FROM job_applications
    WHERE user_id = ? ${dateFilter}
    GROUP BY status
  `).all(req.user.id);

  const byStatus = Object.fromEntries(VALID_STATUSES.map((s) => [s, 0]));
  let total = 0;

  for (const row of rows) {
    if (row.status in byStatus) byStatus[row.status] = row.count;
    total += row.count;
  }

  // Anything beyond "INTERESTED" counts as an active/past application
  const appliedCount = total - byStatus.INTERESTED;
  const reachedInterview = byStatus.INTERVIEW + byStatus.OFFER;
  const interviewConversionRate =
    appliedCount > 0 ? Number(((reachedInterview / appliedCount) * 100).toFixed(1)) : 0;

  const upcomingInterviews = db.prepare(`
    SELECT i.id, i.application_id, i.round_name, i.scheduled_at, i.notes, ja.company, ja.position
    FROM interviews i
    JOIN job_applications ja ON ja.id = i.application_id
    WHERE i.user_id = ? AND datetime(i.scheduled_at) >= datetime(?)
    ORDER BY i.scheduled_at ASC
    LIMIT 10
  `).all(req.user.id, nowISTISO());

  res.json({
    period,
    total,
    byStatus,
    interviewConversionRate,
    offers: byStatus.OFFER,
    upcomingInterviews,
  });
});

router.get('/upcoming', (req, res) => {
  const interviews = db.prepare(`
    SELECT i.*, ja.company, ja.position
    FROM interviews i
    JOIN job_applications ja ON ja.id = i.application_id
    WHERE i.user_id = ? AND datetime(i.scheduled_at) >= datetime(?)
    ORDER BY i.scheduled_at ASC
    LIMIT 20
  `).all(req.user.id, nowISTISO());

  const followUps = db.prepare(`
    SELECT f.*, ja.company, ja.position
    FROM follow_up_reminders f
    JOIN job_applications ja ON ja.id = f.application_id
    WHERE f.user_id = ? AND f.sent = 0
    ORDER BY f.remind_at ASC
    LIMIT 20
  `).all(req.user.id);

  res.json({ interviews, followUps });
});

// Job Applications CRUD

router.get('/', (req, res) => {
  const { status, search } = req.query;
  let sql = 'SELECT * FROM job_applications WHERE user_id = ?';
  const params = [req.user.id];

  if (status && isValidStatus(status)) {
    sql += ' AND status = ?';
    params.push(status.toUpperCase());
  }

  if (search?.trim()) {
    const term = `%${search.trim()}%`;
    sql += ' AND (company LIKE ? OR position LIKE ? OR location LIKE ?)';
    params.push(term, term, term);
  }

  sql += ' ORDER BY updated_at DESC, id DESC';
  res.json({ applications: db.prepare(sql).all(...params) });
});

router.get('/:id', (req, res) => {
  const application = findMyJob(req.params.id, req.user.id);
  if (!application) {
    return res.status(404).json({ error: 'Job application not found' });
  }

  const interviews = db
    .prepare('SELECT * FROM interviews WHERE application_id = ? AND user_id = ? ORDER BY scheduled_at ASC')
    .all(application.id, req.user.id);

  const followUps = db
    .prepare('SELECT * FROM follow_up_reminders WHERE application_id = ? AND user_id = ? ORDER BY remind_at ASC')
    .all(application.id, req.user.id);

  res.json({ application, interviews, followUps });
});

router.post('/', (req, res) => {
  const { company, position, job_url, location, expected_ctc, status = 'INTERESTED', applied_at, notes = '' } =
    req.body || {};

  if (!cleanText(company) || !cleanText(position)) {
    return res.status(400).json({ error: 'Company and position are required' });
  }

  if (!isValidStatus(status)) {
    return res.status(400).json({ error: `Status must be one of: ${VALID_STATUSES.join(', ')}` });
  }

  const now = nowISTISO();
  const normalizedStatus = status.toUpperCase();
  const appliedAt = applied_at || (normalizedStatus === 'APPLIED' ? now : null);

  const result = db.prepare(`
    INSERT INTO job_applications (
      user_id, company, position, job_url, location, expected_ctc, status, applied_at, notes, updated_at
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    req.user.id,
    company.trim(),
    position.trim(),
    cleanText(job_url),
    cleanText(location),
    cleanText(expected_ctc),
    normalizedStatus,
    appliedAt,
    notes,
    now
  );

  res.status(201).json(findMyJob(result.lastInsertRowid, req.user.id));
});

router.put('/:id', (req, res) => {
  const existing = findMyJob(req.params.id, req.user.id);
  if (!existing) {
    return res.status(404).json({ error: 'Job application not found' });
  }

  const { company, position, job_url, location, expected_ctc, status, applied_at, notes } = req.body || {};

  let nextStatus = existing.status;
  if (status !== undefined) {
    if (!isValidStatus(status)) {
      return res.status(400).json({ error: `Status must be one of: ${VALID_STATUSES.join(', ')}` });
    }
    nextStatus = status.toUpperCase();
  }

  const now = nowISTISO();
  const nextAppliedAt =
    applied_at !== undefined
      ? applied_at
      : nextStatus === 'APPLIED' && !existing.applied_at
        ? now
        : existing.applied_at;

  db.prepare(`
    UPDATE job_applications
    SET company = ?, position = ?, job_url = ?, location = ?, expected_ctc = ?,
        status = ?, applied_at = ?, notes = ?, updated_at = ?
    WHERE id = ? AND user_id = ?
  `).run(
    company !== undefined ? company.trim() : existing.company,
    position !== undefined ? position.trim() : existing.position,
    job_url !== undefined ? cleanText(job_url) : existing.job_url,
    location !== undefined ? cleanText(location) : existing.location,
    expected_ctc !== undefined ? cleanText(expected_ctc) : existing.expected_ctc,
    nextStatus,
    nextAppliedAt,
    notes !== undefined ? notes : existing.notes,
    now,
    existing.id,
    req.user.id
  );

  res.json(findMyJob(existing.id, req.user.id));
});

router.delete('/:id', (req, res) => {
  const { changes } = db
    .prepare('DELETE FROM job_applications WHERE id = ? AND user_id = ?')
    .run(Number(req.params.id), req.user.id);

  if (changes === 0) {
    return res.status(404).json({ error: 'Job application not found' });
  }
  res.json({ deleted: true });
});

// Interview Rounds

router.post('/:id/interviews', (req, res) => {
  const job = findMyJob(req.params.id, req.user.id);
  if (!job) {
    return res.status(404).json({ error: 'Job application not found' });
  }

  const { round_name, scheduled_at, notes = '' } = req.body || {};
  if (!cleanText(round_name) || !isValidDate(scheduled_at)) {
    return res.status(400).json({ error: 'A valid round_name and scheduled_at date are required' });
  }

  const result = db
    .prepare('INSERT INTO interviews (application_id, user_id, round_name, scheduled_at, notes) VALUES (?, ?, ?, ?, ?)')
    .run(job.id, req.user.id, round_name.trim(), scheduled_at.trim(), notes);

  const created = db.prepare('SELECT * FROM interviews WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(created);
});

router.put('/:id/interviews/:interviewId', (req, res) => {
  const existing = db
    .prepare('SELECT * FROM interviews WHERE id = ? AND application_id = ? AND user_id = ?')
    .get(Number(req.params.interviewId), Number(req.params.id), req.user.id);

  if (!existing) {
    return res.status(404).json({ error: 'Interview round not found' });
  }

  const { round_name, scheduled_at, notes } = req.body || {};
  if (scheduled_at !== undefined && !isValidDate(scheduled_at)) {
    return res.status(400).json({ error: 'scheduled_at must be a valid date string' });
  }

  // If the time changed, reset reminder flags so the Telegram alerts fire again
  const rescheduled = scheduled_at !== undefined && scheduled_at.trim() !== existing.scheduled_at;

  db.prepare(`
    UPDATE interviews
    SET round_name = ?, scheduled_at = ?, notes = ?, reminded_24h = ?, reminded_1h = ?
    WHERE id = ? AND user_id = ?
  `).run(
    round_name !== undefined ? round_name.trim() : existing.round_name,
    scheduled_at !== undefined ? scheduled_at.trim() : existing.scheduled_at,
    notes !== undefined ? notes : existing.notes,
    rescheduled ? 0 : existing.reminded_24h,
    rescheduled ? 0 : existing.reminded_1h,
    existing.id,
    req.user.id
  );

  res.json(db.prepare('SELECT * FROM interviews WHERE id = ?').get(existing.id));
});

router.delete('/:id/interviews/:interviewId', (req, res) => {
  const { changes } = db
    .prepare('DELETE FROM interviews WHERE id = ? AND application_id = ? AND user_id = ?')
    .run(Number(req.params.interviewId), Number(req.params.id), req.user.id);

  if (changes === 0) {
    return res.status(404).json({ error: 'Interview round not found' });
  }
  res.json({ deleted: true });
});

// -----------------------------------------------------------------------------
// Custom Follow-up Reminders
// -----------------------------------------------------------------------------

router.post('/:id/follow-ups', (req, res) => {
  const job = findMyJob(req.params.id, req.user.id);
  if (!job) {
    return res.status(404).json({ error: 'Job application not found' });
  }

  const { remind_at, message } = req.body || {};
  if (!isValidDate(remind_at) || !cleanText(message)) {
    return res.status(400).json({ error: 'A valid remind_at date and message are required' });
  }

  const result = db
    .prepare('INSERT INTO follow_up_reminders (application_id, user_id, remind_at, message) VALUES (?, ?, ?, ?)')
    .run(job.id, req.user.id, remind_at.trim(), message.trim());

  const created = db.prepare('SELECT * FROM follow_up_reminders WHERE id = ?').get(result.lastInsertRowid);
  res.status(201).json(created);
});

router.delete('/:id/follow-ups/:followUpId', (req, res) => {
  const { changes } = db
    .prepare('DELETE FROM follow_up_reminders WHERE id = ? AND application_id = ? AND user_id = ?')
    .run(Number(req.params.followUpId), Number(req.params.id), req.user.id);

  if (changes === 0) {
    return res.status(404).json({ error: 'Follow-up reminder not found' });
  }
  res.json({ deleted: true });
});

export default router;