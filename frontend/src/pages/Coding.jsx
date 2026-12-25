import { useEffect, useState, useMemo } from 'react';
import {
  Flame,
  Plus,
  Target,
  Trophy,
  ExternalLink,
  Trash2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { api } from '../api/client';
import PlatformSyncCard from '../components/PlatformSyncCard';

const DIFF_STYLES = {
  EASY: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  MEDIUM: 'bg-amber-500/15 text-amber-400 border-amber-500/30',
  HARD: 'bg-red-500/15 text-red-400 border-red-500/30',
};

function getLast90Days() {
  const days = [];
  const now = new Date();
  for (let i = 89; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const key = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
    days.push(key);
  }
  return days;
}

export default function Coding() {
  const [problems, setProblems] = useState([]);
  const [heatmap, setHeatmap] = useState({});
  const [goal, setGoal] = useState({ daily_target: 1, reminder_time: '21:00', reminders_enabled: 1 });
  const [leaderboard, setLeaderboard] = useState([]);
  const [stats, setStats] = useState({ currentStreak: 0, longestStreak: 0, todayCount: 0 });
  const [loading, setLoading] = useState(true);

  // Add problem form state
  const [form, setForm] = useState({
    title: '',
    url: '',
    difficulty: 'MEDIUM',
    topics: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Goal saving state
  const [goalMsg, setGoalMsg] = useState('');

  const last90Days = useMemo(() => getLast90Days(), []);
  const todayKey = last90Days[last90Days.length - 1];

  const loadAll = async () => {
    try {
      const [probRes, heatRes, goalRes, lbRes] = await Promise.allSettled([
        api.get('/coding/problems'),
        api.get('/coding/heatmap'),
        api.get('/coding/goal'),
        api.get('/leaderboard'),
      ]);

      if (probRes.status === 'fulfilled') {
        const list = probRes.value.data.problems || probRes.value.data || [];
        setProblems(Array.isArray(list) ? list : []);
      }

      if (heatRes.status === 'fulfilled') {
        const raw = heatRes.value.data.heatmap || heatRes.value.data.days || heatRes.value.data || [];
        const map = {};
        if (Array.isArray(raw)) {
          raw.forEach((item) => {
            if (item.date) map[item.date] = item.count || 0;
          });
        } else if (typeof raw === 'object' && raw !== null) {
          Object.assign(map, raw);
        }
        setHeatmap(map);

        if (heatRes.value.data.currentStreak !== undefined) {
          setStats({
            currentStreak: heatRes.value.data.currentStreak || 0,
            longestStreak: heatRes.value.data.longestStreak || 0,
            todayCount: map[todayKey] || 0,
          });
        } else {
          setStats((prev) => ({ ...prev, todayCount: map[todayKey] || 0 }));
        }
      }

      if (goalRes.status === 'fulfilled') {
        const g = goalRes.value.data.goal || goalRes.value.data;
        if (g?.daily_target) {
          setGoal({
            daily_target: g.daily_target,
            reminder_time: g.reminder_time || '21:00',
            reminders_enabled: g.reminders_enabled ?? 1,
          });
        }
      }

      if (lbRes.status === 'fulfilled') {
        const rows = lbRes.value.data.leaderboard || lbRes.value.data || [];
        setLeaderboard(Array.isArray(rows) ? rows : []);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleAddProblem = async (e) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);
    try {
      const topicsArray = form.topics
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);

      await api.post('/coding/problems', {
        title: form.title.trim(),
        url: form.url.trim(),
        difficulty: form.difficulty,
        topics: topicsArray,
        notes: form.notes.trim(),
      });

      setForm({ title: '', url: '', difficulty: 'MEDIUM', topics: '', notes: '' });
      setFeedback({ type: 'success', text: 'Problem logged successfully!' });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err.response?.data?.error || 'Failed to log problem.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.delete(`/coding/problems/${id}`);
      await loadAll();
    } catch {
      setFeedback({ type: 'error', text: 'Could not delete problem.' });
    }
  };

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    setGoalMsg('');
    try {
      await api.put('/coding/goal', {
        daily_target: Number(goal.daily_target),
        reminder_time: goal.reminder_time,
        reminders_enabled: Boolean(goal.reminders_enabled),
      });
      setGoalMsg('Saved!');
      setTimeout(() => setGoalMsg(''), 2500);
    } catch {
      setGoalMsg('Error saving goal.');
    }
  };

  const target = Math.max(1, Number(goal.daily_target) || 1);
  const todayCount = heatmap[todayKey] || stats.todayCount || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Coding Tracker</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Track LeetCode &amp; Codeforces problems, daily goals, streaks (IST), and team leaderboard.
          </p>
        </div>

        {/* Quick Status Cards */}
        <div className="flex items-center gap-3">
          <div className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-2.5">
            <Flame className="w-4 h-4 text-amber-400" />
            <div>
              <p className="text-[11px] text-slate-400 leading-none">Streak</p>
              <p className="text-sm font-bold text-white mt-0.5">{stats.currentStreak}d</p>
            </div>
          </div>

          <div className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-800 flex items-center gap-2.5">
            <Target className={`w-4 h-4 ${todayCount >= target ? 'text-emerald-400' : 'text-amber-400'}`} />
            <div>
              <p className="text-[11px] text-slate-400 leading-none">Today</p>
              <p className="text-sm font-bold text-white mt-0.5">
                {todayCount} / {target}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Connected Coding Platforms (LeetCode & Codeforces Auto-Sync) */}
      <PlatformSyncCard onSynced={loadAll} />

      {/* Heatmap Card */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h3 className="text-sm font-semibold text-white">Activity Heatmap (Last 90 Days)</h3>
          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-slate-800 border border-slate-700" /> 0
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-amber-400" /> Streak (&lt; target)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-emerald-500" /> Target hit
            </span>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {last90Days.map((dateKey) => {
            const count = heatmap[dateKey] || 0;
            let color = 'bg-slate-800 border-slate-700/60';
            if (count >= target) color = 'bg-emerald-500 border-emerald-400';
            else if (count >= 1) color = 'bg-amber-400 border-amber-300';

            return (
              <div
                key={dateKey}
                title={`${dateKey}: ${count} solved`}
                className={`w-4 h-4 rounded-sm border transition ${color}`}
              />
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Log Problem Form */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-900 border border-slate-800">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <Plus className="w-4 h-4 text-emerald-400" /> Log Solved Problem
          </h3>

          {feedback && (
            <div
              className={`mb-4 p-3 rounded-lg text-sm flex items-center gap-2 border ${
                feedback.type === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                  : 'bg-red-500/10 border-red-500/30 text-red-400'
              }`}
            >
              {feedback.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <form onSubmit={handleAddProblem} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <input
              type="text"
              required
              placeholder="Problem Title (e.g. Two Sum)"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <select
              value={form.difficulty}
              onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              className="px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
            >
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
            <input
              type="url"
              required
              placeholder="https://leetcode.com/problems/two-sum/"
              value={form.url}
              onChange={(e) => setForm({ ...form, url: e.target.value })}
              className="sm:col-span-2 px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              placeholder="Topics (comma-separated: Arrays, Hash Table)"
              value={form.topics}
              onChange={(e) => setForm({ ...form, topics: e.target.value })}
              className="sm:col-span-2 px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <input
              type="text"
              placeholder="Optional notes (time/space complexity, key trick)"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="sm:col-span-2 px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={submitting}
              className="sm:col-span-2 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm transition cursor-pointer"
            >
              {submitting ? 'Logging...' : 'Log Problem'}
            </button>
          </form>
        </div>

        {/* Right: Daily Goal Settings */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
              <Target className="w-4 h-4 text-emerald-400" /> Daily Goal &amp; Reminder
            </h3>
            <form onSubmit={handleSaveGoal} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Daily Target (problems)</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={goal.daily_target}
                  onChange={(e) => setGoal({ ...goal, daily_target: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Telegram Reminder Time (IST)</label>
                <input
                  type="time"
                  value={goal.reminder_time}
                  onChange={(e) => setGoal({ ...goal, reminder_time: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
                />
              </div>
              <label className="flex items-center gap-2 text-sm text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(goal.reminders_enabled)}
                  onChange={(e) => setGoal({ ...goal, reminders_enabled: e.target.checked ? 1 : 0 })}
                  className="accent-emerald-500"
                />
                Enable daily Telegram reminder
              </label>
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm font-medium text-white transition cursor-pointer"
              >
                Save Goal
              </button>
              {goalMsg && <p className="text-xs text-emerald-400 text-center">{goalMsg}</p>}
            </form>
          </div>
        </div>
      </div>

      {/* Bottom Grid: Recent Problems + Leaderboard */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-5 rounded-2xl bg-slate-900 border border-slate-800">
          <h3 className="text-sm font-semibold text-white mb-4">Recent Problems</h3>
          {loading ? (
            <p className="text-sm text-slate-400">Loading...</p>
          ) : problems.length === 0 ? (
            <p className="text-sm text-slate-500">No problems logged yet. Add your first one above!</p>
          ) : (
            <div className="divide-y divide-slate-800">
              {problems.map((p) => {
                const parsedTopics = Array.isArray(p.topics)
                  ? p.topics
                  : (() => {
                      try {
                        return JSON.parse(p.topics || '[]');
                      } catch {
                        return [];
                      }
                    })();

                return (
                  <div key={p.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <a
                          href={p.url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm font-medium text-white hover:text-emerald-400 inline-flex items-center gap-1"
                        >
                          {p.title}
                          <ExternalLink className="w-3 h-3 opacity-60" />
                        </a>
                        <span className={`px-2 py-0.5 text-[10px] font-semibold rounded border ${DIFF_STYLES[p.difficulty] || ''}`}>
                          {p.difficulty}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 flex-wrap text-[11px] text-slate-400">
                        <span>{String(p.solved_at || '').slice(0, 10)}</span>
                        {parsedTopics.map((t) => (
                          <span key={t} className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                            {t}
                          </span>
                        ))}
                      </div>
                      {p.notes && <p className="text-xs text-slate-400 mt-1">{p.notes}</p>}
                    </div>
                    <button
                      onClick={() => handleDelete(p.id)}
                      className="p-1.5 text-slate-500 hover:text-red-400 transition cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Team Leaderboard */}
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
          <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-400" /> Team Leaderboard
          </h3>
          {leaderboard.length === 0 ? (
            <p className="text-sm text-slate-500">No leaderboard entries yet.</p>
          ) : (
            <div className="space-y-2.5">
              {leaderboard.map((row, idx) => (
                <div
                  key={row.user_id || idx}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-slate-950/60 border border-slate-800"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 text-xs font-bold text-slate-400">#{idx + 1}</span>
                    <span className="text-sm text-white truncate">
                      {row.display_name || row.name || `Coder #${idx + 1}`}
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-emerald-400">
                    {row.total_solved ?? row.count ?? 0} solved
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}