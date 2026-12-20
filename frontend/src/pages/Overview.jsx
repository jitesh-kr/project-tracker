import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Code2, Briefcase, Flame, Target, ArrowRight } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Overview() {
  const { user } = useAuth();
  const [data, setData] = useState({ problems: 0, streak: 0, today: 0, target: 1, jobs: 0 });

  useEffect(() => {
    Promise.allSettled([
      api.get('/coding/problems'),
      api.get('/coding/heatmap'),
      api.get('/coding/goal'),
      api.get('/jobs'),
    ]).then(([prob, heat, goal, jobs]) => {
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
    });
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white">Welcome back, {user?.display_name}</h2>
        <p className="text-sm text-slate-400 mt-0.5">
          Here is your coding practice and job search snapshot (IST).
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Current Streak</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-2">{data.streak} days</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Today&apos;s Goal</span>
            <Target className={`w-4 h-4 ${data.today >= data.target ? 'text-emerald-400' : 'text-amber-400'}`} />
          </div>
          <p className="text-2xl font-bold text-white mt-2">
            {data.today} / {data.target}
          </p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Problems Logged</span>
            <Code2 className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-2">{data.problems}</p>
        </div>

        <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs">
            <span>Job Applications</span>
            <Briefcase className="w-4 h-4 text-blue-400" />
          </div>
          <p className="text-2xl font-bold text-white mt-2">{data.jobs}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Link
          to="/coding"
          className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-emerald-500/40 transition flex items-center justify-between"
        >
          <div>
            <h3 className="text-sm font-semibold text-white">Coding Practice Tracker</h3>
            <p className="text-xs text-slate-400 mt-0.5">Log problems, view heatmap & leaderboard.</p>
          </div>
          <ArrowRight className="w-4 h-4 text-emerald-400" />
        </Link>

        <Link
          to="/jobs"
          className="p-5 rounded-2xl bg-slate-900 border border-slate-800 hover:border-emerald-500/40 transition flex items-center justify-between"
        >
          <div>
            <h3 className="text-sm font-semibold text-white">Job & Placement Tracker</h3>
            <p className="text-xs text-slate-400 mt-0.5">Kanban board, table view & interview alerts.</p>
          </div>
          <ArrowRight className="w-4 h-4 text-emerald-400" />
        </Link>
      </div>
    </div>
  );
}