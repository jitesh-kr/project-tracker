import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Code2,
  Briefcase,
  Flame,
  Target,
  ArrowRight,
  CalendarDays,
  Trophy,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Overview() {
  const { user } = useAuth();
  const [data, setData] = useState({ problems: 0, streak: 0, today: 0, target: 1, jobs: 0 });
  const [leaderboard, setLeaderboard] = useState([]);
  const [lbLoading, setLbLoading] = useState(true);

  useEffect(() => {
    Promise.allSettled([
      api.get('/coding/problems'),
      api.get('/coding/stats'),
      api.get('/coding/goals'),
      api.get('/jobs'),
      api.get('/leaderboard'),
    ])
      .then(([prob, heat, goal, jobs, lb]) => {
        const pList = prob.status === 'fulfilled' ? prob.value.data.problems || prob.value.data || [] : [];
        const hData = heat.status === 'fulfilled' ? heat.value.data : {};
        const gData = goal.status === 'fulfilled' ? goal.value.data.goal || goal.value.data : {};
        const jList = jobs.status === 'fulfilled' ? jobs.value.data.applications || jobs.value.data.jobs || jobs.value.data || [] : [];

        const todayKey = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Kolkata',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date());

        let todayCount = 0;
        if (Array.isArray(hData.heatmap || hData.days)) {
          const hit = (hData.heatmap || hData.days).find((d) => d.date === todayKey);
          todayCount = hit?.count || 0;
        }

        setData({
          problems: Array.isArray(pList) ? pList.length : 0,
          streak: hData.currentStreak || 0,
          today: todayCount,
          target: gData?.daily_target || 1,
          jobs: Array.isArray(jList) ? jList.length : 0,
        });

        if (lb.status === 'fulfilled') {
          const rows = lb.value.data.leaderboard || lb.value.data || [];
          setLeaderboard(Array.isArray(rows) ? rows : []);
        }
      })
      .finally(() => {
        setLbLoading(false);
      });
  }, []);

  const target = Math.max(1, Number(data.target) || 1);
  const goalPct = Math.min(100, Math.round((data.today / target) * 100));
  const goalHit = data.today >= target;

  const maxLeaderboardSolved = Math.max(
    1,
    ...leaderboard.map((row) => Number(row.totalSolved ?? 0))
  );

  const [formattedDate] = useState(() =>
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date())
  );

  return (
    <div className="space-y-6 sm:space-y-7 min-w-0">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-white truncate">
            Welcome back, {user?.display_name}
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Here is your coding practice and job search snapshot.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/80 border border-slate-800/80 text-xs text-slate-400 self-start sm:self-auto shrink-0">
          <CalendarDays className="w-3.5 h-3.5 text-emerald-400" />
          <span>{formattedDate} • IST</span>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] hover:border-slate-700/80 transition">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Current Streak</span>
            <div className="w-8 h-8 rounded-lg bg-amber-500/12 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
              <Flame className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <p className="text-3xl font-bold tracking-tight text-white tabular-nums">
              {data.streak}
            </p>
            <span className="text-xs font-medium text-slate-500">days</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1.5">
            Keep solving daily to grow it
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] hover:border-slate-700/80 transition">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Today&apos;s Goal</span>
            <div
              className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                goalHit
                  ? 'bg-emerald-500/12 border-emerald-500/25 text-emerald-400'
                  : 'bg-amber-500/12 border-amber-500/20 text-amber-400'
              }`}
            >
              <Target className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <p className="text-3xl font-bold tracking-tight text-white tabular-nums">
              {data.today}
            </p>
            <span className="text-sm font-medium text-slate-500 tabular-nums">
              / {data.target}
            </span>
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <div className="h-1.5 flex-1 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  goalHit ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
                style={{ width: `${goalPct}%` }}
              />
            </div>
            <span className={`text-[11px] font-medium tabular-nums ${goalHit ? 'text-emerald-400' : 'text-amber-400'}`}>
              {goalPct}%
            </span>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] hover:border-slate-700/80 transition">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Problems Logged</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
              <Code2 className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold tracking-tight text-white tabular-nums mt-3">
            {data.problems}
          </p>
          <p className="text-[11px] text-slate-500 mt-1.5">
            Manual &amp; auto-synced entries
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] hover:border-slate-700/80 transition">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-400">Job Applications</span>
            <div className="w-8 h-8 rounded-lg bg-blue-500/12 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <p className="text-3xl font-bold tracking-tight text-white tabular-nums mt-3">
            {data.jobs}
          </p>
          <p className="text-[11px] text-slate-500 mt-1.5">
            Active &amp; archived roles
          </p>
        </div>
      </div>

      {/* Main Content Split: Team Leaderboard + Quick Access */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
        {/* Team Leaderboard (Moved from Coding.jsx) */}
        <div className="lg:col-span-2 p-5 rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] min-w-0">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <span className="w-6 h-6 rounded-md bg-amber-500/12 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <Trophy className="w-3.5 h-3.5" />
              </span>
              Team Leaderboard
            </h3>
            <Link
              to="/settings"
              className="text-[11px] font-medium text-slate-400 hover:text-emerald-400 transition"
            >
              Privacy settings
            </Link>
          </div>

          {lbLoading ? (
            <div className="py-8 text-center text-xs text-slate-500">Loading leaderboard...</div>
          ) : leaderboard.length === 0 ? (
            <div className="py-8 text-center rounded-xl border border-dashed border-slate-800 bg-slate-950/30">
              <p className="text-xs text-slate-500">No leaderboard entries yet.</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {leaderboard.map((row, idx) => {
                const rank = Number(row.rank ?? idx + 1);
                const solved = Number(row.totalSolved ?? 0);
                const easy = Number(row.easy ?? 0);
                const medium = Number(row.medium ?? 0);
                const hard = Number(row.hard ?? 0);
                const isAnonymous = Boolean(row.isAnonymous);
                const isCurrentUser = Boolean(row.isCurrentUser);
                const displayName = row.displayName || (isAnonymous ? 'Anonymous' : `Coder #${rank}`);
                const pct =
                  solved > 0
                    ? Math.max(4, Math.round((solved / maxLeaderboardSolved) * 100))
                    : 0;
                const rankBadge =
                  rank === 1
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : rank === 2
                    ? 'bg-slate-400/15 text-slate-200 border-slate-400/30'
                    : rank === 3
                    ? 'bg-orange-500/15 text-orange-300 border-orange-500/30'
                    : 'bg-slate-800/70 text-slate-400 border-slate-700/70';

                return (
                  <div
                    key={`${rank}-${displayName}-${idx}`}
                    className={`p-3 rounded-xl border space-y-2 ${
                      isCurrentUser
                        ? 'bg-emerald-500/[0.06] border-emerald-500/30'
                        : 'bg-slate-950/60 border-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-6 h-6 rounded-md border text-[11px] font-bold flex items-center justify-center tabular-nums shrink-0 ${rankBadge}`}
                        >
                          {rank}
                        </span>
                        <span
                          className={`text-sm font-medium truncate ${
                            isAnonymous ? 'text-slate-300 italic' : 'text-white'
                          }`}
                        >
                          {displayName}
                        </span>
                        {isCurrentUser && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-medium text-emerald-300 shrink-0">
                            You
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-semibold text-emerald-400 tabular-nums shrink-0">
                        {solved} <span className="text-slate-500 font-normal">solved</span>
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800/90 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          rank === 1 ? 'bg-amber-400' : 'bg-emerald-500/80'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-medium tabular-nums">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                        Easy {easy}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-amber-400">
                        Med {medium}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/20 text-rose-400">
                        Hard {hard}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick Access Cards */}
        <div className="space-y-3 min-w-0">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 px-0.5">
            Quick Access
          </h3>
          <Link
            to="/coding"
            className="group p-4 rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 hover:border-emerald-500/35 hover:bg-[#121a2a] transition flex items-center justify-between gap-3.5 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/12 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0 group-hover:bg-emerald-500/20 transition">
                <Code2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-white group-hover:text-emerald-300 transition truncate">
                  Coding Practice
                </h4>
                <p className="text-xs text-slate-400 mt-0.5 truncate">
                  Heatmap, sync &amp; problem log.
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition shrink-0" />
          </Link>

          <Link
            to="/jobs"
            className="group p-4 rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 hover:border-blue-500/35 hover:bg-[#121a2a] transition flex items-center justify-between gap-3.5 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-blue-500/12 border border-blue-500/25 flex items-center justify-center text-blue-400 shrink-0 group-hover:bg-blue-500/20 transition">
                <Briefcase className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h4 className="text-sm font-semibold text-white group-hover:text-blue-300 transition truncate">
                  Job Tracker
                </h4>
                <p className="text-xs text-slate-400 mt-0.5 truncate">
                  Kanban board &amp; interview alerts.
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-blue-400 group-hover:translate-x-0.5 transition shrink-0" />
          </Link>
        </div>
      </div>
    </div>
  );
}
