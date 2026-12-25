import { useEffect, useState } from 'react';
import { RefreshCw, Trophy, Code2 } from 'lucide-react';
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

  return (
    <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-white">Connected Coding Platforms</h3>
          <p className="text-xs text-slate-400">Auto-syncs every 15 min (IST) into your tracker.</p>
        </div>
        <button
          onClick={handleSync}
          disabled={syncing}
          className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs inline-flex items-center gap-1.5 transition cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Syncing...' : 'Sync Now'}
        </button>
      </div>

      {msg && (
        <p className="text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">
          {msg}
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {profiles.leetcode_username && (
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5" /> LeetCode
              </span>
              <span className="text-[11px] text-slate-400">@{profiles.leetcode_username}</span>
            </div>
            {profiles.leetcode ? (
              <div className="flex items-center gap-3 pt-1 text-xs">
                <span className="text-white font-bold">{profiles.leetcode.solved.ALL} solved</span>
                <span className="text-emerald-400">E: {profiles.leetcode.solved.EASY}</span>
                <span className="text-amber-400">M: {profiles.leetcode.solved.MEDIUM}</span>
                <span className="text-red-400">H: {profiles.leetcode.solved.HARD}</span>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Profile stats unavailable</p>
            )}
          </div>
        )}

        {profiles.codeforces_handle && (
          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-blue-400 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5" /> Codeforces
              </span>
              <span className="text-[11px] text-slate-400">@{profiles.codeforces_handle}</span>
            </div>
            {profiles.codeforces ? (
              <div className="flex items-center gap-3 pt-1 text-xs">
                <span className="text-white font-bold">
                  Rating: {profiles.codeforces.rating}
                </span>
                <span className="text-blue-400 capitalize">{profiles.codeforces.rank}</span>
                <span className="text-slate-400">Max: {profiles.codeforces.maxRating}</span>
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