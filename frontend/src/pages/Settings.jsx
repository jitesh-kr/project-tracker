import { useState } from 'react';
import { Send, Eye, CheckCircle2, Copy, Code2 } from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function Settings() {
  const { user, setUser } = useAuth();
  const [visibility, setVisibility] = useState(user?.leaderboard_visibility || 'PUBLIC');
  const [leetcodeUsername, setLeetcodeUsername] = useState(user?.leetcode_username || '');
  const [codeforcesHandle, setCodeforcesHandle] = useState(user?.codeforces_handle || '');
  const [prefMsg, setPrefMsg] = useState('');
  const [handleMsg, setHandleMsg] = useState('');
  const [linkCode, setLinkCode] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [copied, setCopied] = useState(false);

  const handleSavePrivacy = async (e) => {
    e.preventDefault();
    setPrefMsg('');
    try {
      await api.patch('/auth/preferences', { leaderboard_visibility: visibility });
      setUser({ ...user, leaderboard_visibility: visibility });
      setPrefMsg('Privacy preference updated!');
      setTimeout(() => setPrefMsg(''), 2500);
    } catch {
      setPrefMsg('Failed to update preference.');
    }
  };

  const handleSaveHandles = async (e) => {
    e.preventDefault();
    setHandleMsg('');
    try {
      await api.patch('/auth/preferences', {
        leetcode_username: leetcodeUsername.trim(),
        codeforces_handle: codeforcesHandle.trim(),
      });
      setUser({
        ...user,
        leetcode_username: leetcodeUsername.trim(),
        codeforces_handle: codeforcesHandle.trim(),
      });
      setHandleMsg('Coding profiles saved! Auto-sync is now active.');
      setTimeout(() => setHandleMsg(''), 3000);
    } catch {
      setHandleMsg('Failed to save coding profiles.');
    }
  };

  const handleGenerateCode = async () => {
    try {
      const res = await api.post('/auth/telegram-link-code');
      setLinkCode(res.data.code);
      setExpiresAt(res.data.expiresAt);
      setCopied(false);
    } catch {
      setLinkCode(null);
    }
  };

  const handleCopy = () => {
    if (!linkCode) return;
    navigator.clipboard.writeText(`/start ${linkCode}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h2 className="text-2xl font-bold text-white">Settings</h2>
        <p className="text-sm text-slate-400 mt-0.5">
          Link your coding platforms, Telegram bot, and leaderboard privacy.
        </p>
      </div>

      {/* Coding Platform Auto-Sync */}
      <form
        onSubmit={handleSaveHandles}
        className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4"
      >
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Code2 className="w-4 h-4 text-emerald-400" /> Coding Platform Auto-Sync
        </h3>
        <p className="text-xs text-slate-400">
          Connect your public profiles to automatically fetch solved problems every 15 minutes (IST).
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              LeetCode Username
            </label>
            <input
              placeholder="e.g. jitesh_kr"
              value={leetcodeUsername}
              onChange={(e) => setLeetcodeUsername(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1.5">
              Codeforces Handle
            </label>
            <input
              placeholder="e.g. tourist"
              value={codeforcesHandle}
              onChange={(e) => setCodeforcesHandle(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
            />
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition cursor-pointer"
          >
            Save Coding Profiles
          </button>
          {handleMsg && (
            <span className="text-xs text-emerald-400 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> {handleMsg}
            </span>
          )}
        </div>
      </form>

      {/* Telegram Linking */}
      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-white flex items-center gap-2">
            <Send className="w-4 h-4 text-emerald-400" /> Shared Telegram Bot
          </h3>
          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
              user?.telegram_linked
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
            }`}
          >
            {user?.telegram_linked ? 'Linked' : 'Not Linked'}
          </span>
        </div>

        <p className="text-xs text-slate-400">
          Generate a one-time code (valid for 10 minutes) and send it to @xyccmember_bot
          for private reminders and interview alerts.
        </p>

        <button
          onClick={handleGenerateCode}
          className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold text-xs transition cursor-pointer"
        >
          {user?.telegram_linked ? 'Re-link Telegram' : 'Generate Link Code'}
        </button>

        {linkCode && (
          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
            <p className="text-xs text-slate-400">Send this command to your Telegram bot:</p>
            <div className="flex items-center justify-between gap-2">
              <code className="text-sm font-mono font-bold text-emerald-400">
                /start {linkCode}
              </code>
              <button
                onClick={handleCopy}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            {expiresAt && (
              <p className="text-[11px] text-slate-500">
                Expires at: {new Date(expiresAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </p>
            )}
          </div>
        )}
      </div>

      {/* Leaderboard Privacy */}
      <form
        onSubmit={handleSavePrivacy}
        className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4"
      >
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <Eye className="w-4 h-4 text-emerald-400" /> Leaderboard Visibility
        </h3>

        <div className="space-y-2">
          {[
            { value: 'PUBLIC', label: 'Public', desc: 'Show my display name on the team leaderboard.' },
            { value: 'ANONYMOUS', label: 'Anonymous', desc: 'Show my stats as an anonymous coder (e.g., Coder #4).' },
            { value: 'HIDDEN', label: 'Hidden', desc: 'Exclude me from the team leaderboard entirely.' },
          ].map((opt) => (
            <label
              key={opt.value}
              className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition ${
                visibility === opt.value
                  ? 'bg-emerald-500/10 border-emerald-500/40'
                  : 'bg-slate-950/60 border-slate-800 hover:border-slate-700'
              }`}
            >
              <input
                type="radio"
                name="visibility"
                value={opt.value}
                checked={visibility === opt.value}
                onChange={() => setVisibility(opt.value)}
                className="mt-0.5 accent-emerald-500"
              />
              <div>
                <p className="text-sm font-medium text-white">{opt.label}</p>
                <p className="text-xs text-slate-400">{opt.desc}</p>
              </div>
            </label>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-sm font-medium text-white transition cursor-pointer"
          >
            Save Preference
          </button>
          {prefMsg && (
            <span className="text-xs text-emerald-400 inline-flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" /> {prefMsg}
            </span>
          )}
        </div>
      </form>
    </div>
  );
}