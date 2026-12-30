import { useEffect, useState } from 'react';
import {
  Send,
  Eye,
  CheckCircle2,
  Copy,
  Check,
  Code2,
  Globe,
  Shield,
  EyeOff,
  Target,
  Clock,
  Pencil,
  AlertCircle,
} from 'lucide-react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/20 transition';

const VISIBILITY_OPTIONS = [
  {
    value: 'PUBLIC',
    label: 'Public',
    desc: 'Show display name on leaderboard.',
    icon: Globe,
  },
  {
    value: 'ANONYMOUS',
    label: 'Anonymous',
    desc: 'Appear as anonymous (e.g., Coder #4).',
    icon: Shield,
  },
  {
    value: 'HIDDEN',
    label: 'Hidden',
    desc: 'Exclude me from leaderboard.',
    icon: EyeOff,
  },
];

export default function Settings() {
  const { user, setUser } = useAuth();

  // Coding platform handles state
  const [leetcodeUsername, setLeetcodeUsername] = useState(user?.leetcode_username || '');
  const [codeforcesHandle, setCodeforcesHandle] = useState(user?.codeforces_handle || '');
  const [editingHandles, setEditingHandles] = useState(
    !user?.leetcode_username && !user?.codeforces_handle
  );
  const [handleStatus, setHandleStatus] = useState(null);

  // Daily Goal & Reminder state (moved from Coding.jsx)
  const [savedGoal, setSavedGoal] = useState({
    daily_target: 1,
    reminder_time: '21:00',
    reminders_enabled: 1,
  });
  const [goalForm, setGoalForm] = useState({
    daily_target: 1,
    reminder_time: '21:00',
    reminders_enabled: 1,
  });
  const [goalLoading, setGoalLoading] = useState(true);
  const [editingGoal, setEditingGoal] = useState(false);
  const [goalStatus, setGoalStatus] = useState(null);

  // Leaderboard visibility state
  const [visibility, setVisibility] = useState(user?.leaderboard_visibility || 'PUBLIC');
  const [editingPrivacy, setEditingPrivacy] = useState(false);
  const [prefStatus, setPrefStatus] = useState(null);

  // Telegram linking state
  const [linkCode, setLinkCode] = useState(null);
  const [expiresAt, setExpiresAt] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get('/coding/goals')
      .then((res) => {
        if (!active) return;
        const g = res.data?.goal || res.data;
        if (g?.daily_target) {
          const loaded = {
            daily_target: Number(g.daily_target),
            reminder_time: g.reminder_time || '21:00',
            reminders_enabled: g.reminders_enabled ?? 1,
          };
          setSavedGoal(loaded);
          setGoalForm(loaded);
        }
      })
      .catch(() => {
        // Keep defaults if request fails
      })
      .finally(() => {
        if (active) setGoalLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const flashStatus = (setter, payload, ms = 3000) => {
    setter(payload);
    setTimeout(() => setter(null), ms);
  };

  const handleSaveHandles = async (e) => {
    e.preventDefault();
    setHandleStatus(null);
    const lc = leetcodeUsername.trim();
    const cf = codeforcesHandle.trim();
    try {
      await api.patch('/auth/preferences', {
        leetcode_username: lc,
        codeforces_handle: cf,
      });
      setLeetcodeUsername(lc);
      setCodeforcesHandle(cf);
      setUser({
        ...user,
        leetcode_username: lc,
        codeforces_handle: cf,
      });
      setEditingHandles(false);
      flashStatus(setHandleStatus, { type: 'success', text: 'Saved' });
    } catch {
      setHandleStatus({ type: 'error', text: 'Failed to save coding profiles.' });
    }
  };

  const handleCancelHandles = () => {
    setLeetcodeUsername(user?.leetcode_username || '');
    setCodeforcesHandle(user?.codeforces_handle || '');
    setHandleStatus(null);
    setEditingHandles(false);
  };

  const handleSaveGoal = async (e) => {
    e.preventDefault();
    setGoalStatus(null);
    try {
      const payload = {
        daily_target: Number(goalForm.daily_target),
        reminder_time: goalForm.reminder_time,
        reminders_enabled: Boolean(goalForm.reminders_enabled),
      };
      await api.put('/coding/goals', payload);
      const nextGoal = {
        daily_target: Math.max(1, payload.daily_target),
        reminder_time: payload.reminder_time,
        reminders_enabled: payload.reminders_enabled ? 1 : 0,
      };
      setSavedGoal(nextGoal);
      setGoalForm(nextGoal);
      setEditingGoal(false);
      flashStatus(setGoalStatus, { type: 'success', text: 'Saved' });
    } catch {
      setGoalStatus({ type: 'error', text: 'Error saving goal.' });
    }
  };

  const handleCancelGoal = () => {
    setGoalForm(savedGoal);
    setGoalStatus(null);
    setEditingGoal(false);
  };

  const handleSavePrivacy = async (e) => {
    e.preventDefault();
    setPrefStatus(null);
    try {
      await api.patch('/auth/preferences', { leaderboard_visibility: visibility });
      setUser({ ...user, leaderboard_visibility: visibility });
      setEditingPrivacy(false);
      flashStatus(setPrefStatus, { type: 'success', text: 'Saved' });
    } catch {
      setPrefStatus({ type: 'error', text: 'Failed to update preference.' });
    }
  };

  const handleCancelPrivacy = () => {
    setVisibility(user?.leaderboard_visibility || 'PUBLIC');
    setPrefStatus(null);
    setEditingPrivacy(false);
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

  const savedVisibility = user?.leaderboard_visibility || visibility || 'PUBLIC';
  const activeVisibilityMeta =
    VISIBILITY_OPTIONS.find((opt) => opt.value === savedVisibility) || VISIBILITY_OPTIONS[0];
  const savedLc = user?.leetcode_username || '';
  const savedCf = user?.codeforces_handle || '';

  return (
    <div className="space-y-4 max-w-3xl min-w-0">
      <div className="pb-1">
        <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-white">
          Settings
        </h2>
        <p className="text-sm text-slate-400 mt-1">
          Manage coding auto-sync, daily goals, Telegram alerts, and leaderboard privacy.
        </p>
      </div>

      {/* 1. Coding Platform Auto-Sync (Collapsible) */}
      <div className="rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] overflow-hidden">
        {!editingHandles ? (
          <div className="px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                <Code2 className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-2.5">
                <span className="text-sm font-semibold text-white whitespace-nowrap">
                  Coding Auto-Sync
                </span>
                <span className="hidden sm:inline text-slate-700">•</span>
                <span className="text-xs text-slate-400 truncate">
                  {savedLc && (
                    <span className="text-amber-300/90 font-mono">LC @{savedLc}</span>
                  )}
                  {savedLc && savedCf && <span className="mx-1.5 text-slate-600">·</span>}
                  {savedCf && (
                    <span className="text-blue-300/90 font-mono">CF @{savedCf}</span>
                  )}
                  {!savedLc && !savedCf && 'Not connected'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {handleStatus?.type === 'success' && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {handleStatus.text}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setHandleStatus(null);
                  setEditingHandles(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Pencil className="w-3 h-3" /> Edit
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveHandles} className="p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                <Code2 className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-white">Coding Platform Auto-Sync</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Connect public profiles to auto-fetch solved problems every 15 minutes (IST).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="set-lc" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  LeetCode Username
                </label>
                <input
                  id="set-lc"
                  placeholder="e.g. jitesh_kr"
                  value={leetcodeUsername}
                  onChange={(e) => setLeetcodeUsername(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label htmlFor="set-cf" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Codeforces Handle
                </label>
                <input
                  id="set-cf"
                  placeholder="e.g. tourist"
                  value={codeforcesHandle}
                  onChange={(e) => setCodeforcesHandle(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {handleStatus?.type === 'error' && (
              <p className="text-xs text-red-400 inline-flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {handleStatus.text}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs shadow-sm shadow-emerald-500/20 transition cursor-pointer"
              >
                Save Coding Profiles
              </button>
              <button
                type="button"
                onClick={handleCancelHandles}
                className="px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs font-medium text-slate-300 transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 2. Daily Goal & Reminder (Moved from Coding.jsx, Collapsible) */}
      <div className="rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] overflow-hidden">
        {!editingGoal ? (
          <div className="px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-amber-500/12 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <Target className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-2.5">
                <span className="text-sm font-semibold text-white whitespace-nowrap">
                  Daily Goal &amp; Reminder
                </span>
                <span className="hidden sm:inline text-slate-700">•</span>
                <span className="text-xs text-slate-400 truncate tabular-nums">
                  {goalLoading ? (
                    'Loading...'
                  ) : (
                    <>
                      <span className="text-slate-200 font-medium">
                        {savedGoal.daily_target}{' '}
                        {Number(savedGoal.daily_target) === 1 ? 'problem' : 'problems'}/day
                      </span>
                      <span className="mx-1.5 text-slate-600">·</span>
                      <span>{savedGoal.reminder_time} IST</span>
                      <span className="mx-1.5 text-slate-600">·</span>
                      <span
                        className={
                          savedGoal.reminders_enabled
                            ? 'text-emerald-400'
                            : 'text-slate-500'
                        }
                      >
                        {savedGoal.reminders_enabled ? 'Reminders on' : 'Reminders off'}
                      </span>
                    </>
                  )}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {goalStatus?.type === 'success' && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {goalStatus.text}
                </span>
              )}
              <button
                type="button"
                disabled={goalLoading}
                onClick={() => {
                  setGoalStatus(null);
                  setGoalForm(savedGoal);
                  setEditingGoal(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 disabled:opacity-50 border border-slate-700/80 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Pencil className="w-3 h-3" /> Edit
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSaveGoal} className="p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/12 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                <Target className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-semibold text-white">Daily Goal &amp; Reminder</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Sets your green target threshold on the heatmap and daily Telegram nudge (IST).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="goal-target" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Daily Target (problems)
                </label>
                <input
                  id="goal-target"
                  type="number"
                  min={1}
                  max={20}
                  value={goalForm.daily_target}
                  onChange={(e) => setGoalForm({ ...goalForm, daily_target: e.target.value })}
                  className={`${INPUT_CLASS} tabular-nums`}
                />
              </div>

              <div>
                <label htmlFor="goal-time" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Telegram Reminder Time (IST)
                </label>
                <div className="relative">
                  <Clock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="goal-time"
                    type="time"
                    value={goalForm.reminder_time}
                    onChange={(e) => setGoalForm({ ...goalForm, reminder_time: e.target.value })}
                    className={`${INPUT_CLASS} pl-10 tabular-nums`}
                  />
                </div>
              </div>
            </div>

            <label className="flex items-start gap-3 p-3 rounded-xl bg-slate-950/60 border border-slate-800/90 hover:border-slate-700/80 cursor-pointer transition">
              <input
                type="checkbox"
                checked={Boolean(goalForm.reminders_enabled)}
                onChange={(e) =>
                  setGoalForm({ ...goalForm, reminders_enabled: e.target.checked ? 1 : 0 })
                }
                className="mt-0.5 w-4 h-4 rounded accent-emerald-500 shrink-0"
              />
              <div className="min-w-0">
                <span className="block text-xs font-medium text-slate-200">
                  Enable daily Telegram reminder
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  Nudge at your scheduled IST time if today&apos;s target isn&apos;t met yet
                </span>
              </div>
            </label>

            {goalStatus?.type === 'error' && (
              <p className="text-xs text-red-400 inline-flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {goalStatus.text}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs shadow-sm shadow-emerald-500/20 transition cursor-pointer"
              >
                Save Goal
              </button>
              <button
                type="button"
                onClick={handleCancelGoal}
                className="px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs font-medium text-slate-300 transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 3. Leaderboard Visibility (Collapsible + Compact 3-Column Grid) */}
      <div className="rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] overflow-hidden">
        {!editingPrivacy ? (
          <div className="px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-purple-500/12 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
                <Eye className="w-4 h-4" />
              </div>
              <div className="min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-2.5">
                <span className="text-sm font-semibold text-white whitespace-nowrap">
                  Leaderboard Visibility
                </span>
                <span className="hidden sm:inline text-slate-700">•</span>
                <span className="text-xs text-slate-400 truncate inline-flex items-center gap-1.5">
                  <activeVisibilityMeta.icon className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span className="text-slate-200 font-medium">{activeVisibilityMeta.label}</span>
                  <span className="hidden md:inline text-slate-500">
                    — {activeVisibilityMeta.desc}
                  </span>
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {prefStatus?.type === 'success' && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                  <CheckCircle2 className="w-3.5 h-3.5" /> {prefStatus.text}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setPrefStatus(null);
                  setVisibility(savedVisibility);
                  setEditingPrivacy(true);
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition cursor-pointer"
              >
                <Pencil className="w-3 h-3" /> Edit
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSavePrivacy} className="p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-purple-500/12 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
                <Eye className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-white">Leaderboard Visibility</h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Control how your coding activity appears to teammates.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {VISIBILITY_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const active = visibility === opt.value;
                return (
                  <label
                    key={opt.value}
                    className={`flex flex-col gap-1.5 p-3 rounded-xl border cursor-pointer transition ${
                      active
                        ? 'bg-emerald-500/10 border-emerald-500/40'
                        : 'bg-slate-950/60 border-slate-800/90 hover:border-slate-700/80'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5">
                        <Icon
                          className={`w-3.5 h-3.5 ${active ? 'text-emerald-400' : 'text-slate-500'}`}
                        />
                        <span className="text-xs font-semibold text-white">{opt.label}</span>
                      </span>
                      <input
                        type="radio"
                        name="visibility"
                        value={opt.value}
                        checked={active}
                        onChange={() => setVisibility(opt.value)}
                        className="accent-emerald-500 shrink-0"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 leading-snug">{opt.desc}</p>
                  </label>
                );
              })}
            </div>

            {prefStatus?.type === 'error' && (
              <p className="text-xs text-red-400 inline-flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" /> {prefStatus.text}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs shadow-sm shadow-emerald-500/20 transition cursor-pointer"
              >
                Save Preference
              </button>
              <button
                type="button"
                onClick={handleCancelPrivacy}
                className="px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs font-medium text-slate-300 transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>

      {/* 4. Shared Telegram Bot */}
      <div className="p-5 rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-blue-500/12 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
              <Send className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-semibold text-white">Shared Telegram Bot</h3>
              <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
                Generate a one-time code (valid for 10 minutes) and send it to{' '}
                <span className="font-mono text-slate-300">@xyccmember_bot</span> for private
                reminders and interview alerts.
              </p>
            </div>
          </div>

          <span
            className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border shrink-0 ${
              user?.telegram_linked
                ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
            }`}
          >
            {user?.telegram_linked ? 'Linked' : 'Not Linked'}
          </span>
        </div>

        <button
          type="button"
          onClick={handleGenerateCode}
          className="px-4 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700/80 text-white font-semibold text-xs transition cursor-pointer"
        >
          {user?.telegram_linked ? 'Re-link Telegram' : 'Generate Link Code'}
        </button>

        {linkCode && (
          <div className="animate-modal-in p-4 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2.5">
            <p className="text-xs text-slate-400">Send this command to your Telegram bot:</p>
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <code className="text-sm font-mono font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-lg break-all">
                /start {linkCode}
              </code>
              <button
                type="button"
                onClick={handleCopy}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition cursor-pointer shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </>
                )}
              </button>
            </div>
            {expiresAt && (
              <p className="text-[11px] text-slate-500 tabular-nums">
                Expires at:{' '}
                {new Date(expiresAt).toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
