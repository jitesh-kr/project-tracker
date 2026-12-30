import { useEffect, useState } from 'react';
import { RefreshCw, Trophy, Code2, CheckCircle2 } from 'lucide-react';
import { api } from '../api/client';

export default function PlatformSyncCard({ onSynced }) {
  const [profiles, setProfiles] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [msg, setMsg] = useState('');

  const loadProfiles = async () => {
    try {
      const res = await api.get('/coding/profiles');
      setProfiles(res.data);
    } catch {
      setProfiles(null);
    }
  };

  useEffect(() => {
    loadProfiles();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    setMsg('');
    try {
      const res = await api.post('/coding/sync');
      const total = (res.data.leetcodeAdded || 0) + (res.data.codeforcesAdded || 0);
      setMsg(
        total > 0
          ? `Synced ${total} new problem(s) today!`
          : 'Already up to date for today.'
      );
      await loadProfiles();
      if (onSynced) onSynced();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  if (!profiles?.leetcode_username && !profiles?.codeforces_handle) return null;

  const lcSolved = profiles.leetcode?.solved;
  const lcTotal = Math.max(1, Number(lcSolved?.ALL) || 0);

  return (
    <div className="p-5 rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-white">Connected Coding Platforms</h3>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              Auto-sync
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-0.5">
            Pulls recent accepted submissions every 15 min (IST).
          </p>
        </div>

        <button
          type="button"
          onClick={handleSync}
          disabled={syncing}
          className="self-start sm:self-auto px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 shadow-sm shadow-emerald-500/20 transition cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Syncing...' : 'Sync Now'}
        </button>
      </div>

      {msg && (
        <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span>{msg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {profiles.leetcode_username && (
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/90 space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-amber-400 flex items-center gap-1.5 shrink-0">
                <span className="w-6 h-6 rounded-md bg-amber-500/12 border border-amber-500/20 flex items-center justify-center">
                  <Code2 className="w-3.5 h-3.5" />
                </span>
                LeetCode
              </span>
              <span className="text-[11px] font-mono text-slate-400 truncate">
                @{profiles.leetcode_username}
              </span>
            </div>

            {lcSolved ? (
              <div className="space-y-2.5">
                <div className="flex items-baseline justify-between gap-2 flex-wrap">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-xl font-bold text-white tabular-nums">
                      {lcSolved.ALL}
                    </span>
                    <span className="text-[11px] text-slate-500">solved</span>
                  </div>
                  <div className="flex items-center gap-2.5 text-[11px] font-medium tabular-nums">
                    <span className="text-emerald-400">E {lcSolved.EASY}</span>
                    <span className="text-amber-400">M {lcSolved.MEDIUM}</span>
                    <span className="text-rose-400">H {lcSolved.HARD}</span>
                  </div>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-800 overflow-hidden flex">
                  <div
                    className="h-full bg-emerald-500"
                    style={{ width: `${(lcSolved.EASY / lcTotal) * 100}%` }}
                  />
                  <div
                    className="h-full bg-amber-400"
                    style={{ width: `${(lcSolved.MEDIUM / lcTotal) * 100}%` }}
                  />
                  <div
                    className="h-full bg-rose-500"
                    style={{ width: `${(lcSolved.HARD / lcTotal) * 100}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Profile stats unavailable</p>
            )}
          </div>
        )}

        {profiles.codeforces_handle && (
          <div className="p-4 rounded-xl bg-slate-950/70 border border-slate-800/90 space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-blue-400 flex items-center gap-1.5 shrink-0">
                <span className="w-6 h-6 rounded-md bg-blue-500/12 border border-blue-500/20 flex items-center justify-center">
                  <Trophy className="w-3.5 h-3.5" />
                </span>
                Codeforces
              </span>
              <span className="text-[11px] font-mono text-slate-400 truncate">
                @{profiles.codeforces_handle}
              </span>
            </div>

            {profiles.codeforces ? (
              <div className="flex items-end justify-between gap-3 flex-wrap pt-0.5">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-xl font-bold text-white tabular-nums">
                    {profiles.codeforces.rating}
                  </span>
                  <span className="text-[11px] text-slate-500">rating</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-blue-500/12 border border-blue-500/25 text-[11px] font-medium text-blue-300 capitalize">
                    {profiles.codeforces.rank}
                  </span>
                  <span className="text-[11px] text-slate-400 tabular-nums">
                    Max {profiles.codeforces.maxRating}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Profile stats unavailable</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
