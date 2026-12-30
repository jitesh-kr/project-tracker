import { useEffect, useState, useMemo, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Flame,
  Plus,
  Target,
  ExternalLink,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Award,
  CalendarDays,
  Settings as SettingsIcon,
  X,
  ArrowRight,
} from 'lucide-react';
import { api } from '../api/client';
import PlatformSyncCard from '../components/PlatformSyncCard';

const DIFF_STYLES = {
  EASY: 'bg-emerald-500/12 text-emerald-400 border-emerald-500/25',
  MEDIUM: 'bg-amber-500/12 text-amber-400 border-amber-500/25',
  HARD: 'bg-rose-500/12 text-rose-400 border-rose-500/25',
};

const TOOLTIP_WIDTH = 176;
const TOOLTIP_HALF = TOOLTIP_WIDTH / 2;

function getLastNDaysFallback(n) {
  const days = [];
  const now = new Date();
  for (let i = n - 1; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    const date = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
    days.push({ date, count: 0, status: 'NONE' });
  }
  return days;
}

function formatTooltipDate(dateKey) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date(`${dateKey}T12:00:00+05:30`));
}

function getMonthShort(dateKey) {
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
  }).format(new Date(`${dateKey}T12:00:00+05:30`));
}

function computeLongestStreak(days) {
  let best = 0;
  let cur = 0;
  for (const d of days) {
    if ((d.count || 0) > 0) {
      cur += 1;
      if (cur > best) best = cur;
    } else {
      cur = 0;
    }
  }
  return best;
}

export default function Coding() {
  const [problems, setProblems] = useState([]);
  const [heatmapDays, setHeatmapDays] = useState(() => getLastNDaysFallback(180));
  const [dailyTarget, setDailyTarget] = useState(1);
  const [byDifficulty, setByDifficulty] = useState({ EASY: 0, MEDIUM: 0, HARD: 0 });
  const [stats, setStats] = useState({ currentStreak: 0, longestStreak: 0, todayCount: 0 });
  const [range, setRange] = useState(180); // 90 | 180
  const [loading, setLoading] = useState(true);

  // Interactive tooltip state (custom dark tooltip, edge-clamped)
  const [tooltip, setTooltip] = useState(null);
  const heatmapCardRef = useRef(null);
  const scrollWrapRef = useRef(null);

  // Collapsible Add Problem form state (collapsed by default)
  const [showLogForm, setShowLogForm] = useState(false);
  const [form, setForm] = useState({
    title: '',
    url: '',
    difficulty: 'MEDIUM',
    topics: '',
    notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const loadAll = async () => {
    try {
      const [probRes, heatRes, goalRes] = await Promise.allSettled([
        api.get('/coding/problems'),
        api.get('/coding/stats'),
        api.get('/coding/goals'),
      ]);

      if (probRes.status === 'fulfilled') {
        const list = probRes.value.data.problems || probRes.value.data || [];
        setProblems(Array.isArray(list) ? list : []);
      }

      let resolvedTarget = null;
      if (goalRes.status === 'fulfilled') {
        const g = goalRes.value.data.goal || goalRes.value.data;
        if (g?.daily_target) {
          resolvedTarget = Math.max(1, Number(g.daily_target));
          setDailyTarget(resolvedTarget);
        }
      }

      if (heatRes.status === 'fulfilled') {
        const payload = heatRes.value.data || {};
        const raw = payload.heatmap || payload.days || [];

        if (Array.isArray(raw) && raw.length > 0) {
          setHeatmapDays(
            raw.map((item) => ({
              date: item.date,
              count: Number(item.count || 0),
              status: item.status,
            }))
          );
        } else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
          const fallback = getLastNDaysFallback(180).map((d) => ({
            ...d,
            count: Number(raw[d.date] || 0),
          }));
          setHeatmapDays(fallback);
        }

        if (payload.byDifficulty) {
          setByDifficulty({
            EASY: Number(payload.byDifficulty.EASY || 0),
            MEDIUM: Number(payload.byDifficulty.MEDIUM || 0),
            HARD: Number(payload.byDifficulty.HARD || 0),
          });
        }

        if (resolvedTarget === null && payload.today?.target) {
          setDailyTarget(Math.max(1, Number(payload.today.target)));
        }

        const todayKey = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Kolkata',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date());

        const todayEntry = Array.isArray(raw)
          ? raw.find((d) => d.date === todayKey)
          : null;
        const computedTodayCount =
          payload.today?.count ?? todayEntry?.count ?? (raw?.[todayKey] || 0);
        const computedLongest =
          payload.longestStreak !== undefined
            ? payload.longestStreak
            : Array.isArray(raw)
            ? computeLongestStreak(raw)
            : 0;

        setStats({
          currentStreak: payload.currentStreak || 0,
          longestStreak: computedLongest,
          todayCount: Number(computedTodayCount || 0),
        });
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  // Dismiss tapped tooltip on outside pointer down or Escape
  useEffect(() => {
    if (!tooltip) return;
    const onPointerDown = (e) => {
      if (heatmapCardRef.current && !heatmapCardRef.current.contains(e.target)) {
        setTooltip(null);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setTooltip(null);
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [tooltip]);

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

  const target = Math.max(1, Number(dailyTarget) || 1);

  const visibleDays = useMemo(() => {
    if (range === 90) return heatmapDays.slice(-90);
    return heatmapDays;
  }, [heatmapDays, range]);

  const todayKey = visibleDays[visibleDays.length - 1]?.date || '';
  const todayCount =
    visibleDays.find((d) => d.date === todayKey)?.count ?? stats.todayCount ?? 0;

  // Group consecutive days into separate calendar month blocks (YYYY-MM)
  // with leading invisible spacer slots aligned to Sun(0)..Sat(6).
  const monthBlocks = useMemo(() => {
    if (!visibleDays.length) return [];

    const groups = [];
    for (const day of visibleDays) {
      const monthKey = day.date.slice(0, 7);
      const last = groups[groups.length - 1];
      if (!last || last.key !== monthKey) {
        groups.push({
          key: monthKey,
          label: getMonthShort(day.date),
          days: [day],
        });
      } else {
        last.days.push(day);
      }
    }

    return groups.map((group) => {
      const firstWeekday = new Date(`${group.days[0].date}T12:00:00+05:30`).getDay();
      return {
        ...group,
        leadingSpacers: firstWeekday,
      };
    });
  }, [visibleDays]);

  const rangeSummary = useMemo(() => {
    let solved = 0;
    let activeDays = 0;
    let targetHitDays = 0;
    for (const d of visibleDays) {
      const c = Number(d.count || 0);
      solved += c;
      if (c >= 1) activeDays += 1;
      if (c >= target) targetHitDays += 1;
    }
    return { solved, activeDays, targetHitDays };
  }, [visibleDays, target]);

  const showCellTooltip = (e, day) => {
    if (!heatmapCardRef.current) return;
    const cellRect = e.currentTarget.getBoundingClientRect();
    const cardRect = heatmapCardRef.current.getBoundingClientRect();

    const cellCenterX = cellRect.left - cardRect.left + cellRect.width / 2;
    const cellTop = cellRect.top - cardRect.top;
    const cellBottom = cellRect.bottom - cardRect.top;

    // Flip tooltip below if near the top edge of the card
    const placeBelow = cellTop < 82;
    const top = placeBelow ? cellBottom + 8 : cellTop - 8;

    // Clamp tooltip horizontally inside the card container (never clip left or right)
    const minCenter = TOOLTIP_HALF + 8;
    const maxCenter = Math.max(minCenter, cardRect.width - TOOLTIP_HALF - 8);
    const clampedCenterX = Math.max(minCenter, Math.min(maxCenter, cellCenterX));
    const arrowOffset = Math.max(
      -TOOLTIP_HALF + 14,
      Math.min(TOOLTIP_HALF - 14, cellCenterX - clampedCenterX)
    );

    const count = Number(day.count || 0);
    let statusLabel = 'No activity';
    let dotClass = 'bg-slate-600';
    let statusTextClass = 'text-slate-400';

    if (count >= target) {
      statusLabel = 'Target hit';
      dotClass = 'bg-emerald-500';
      statusTextClass = 'text-emerald-400';
    } else if (count >= 1) {
      statusLabel = 'Streak kept';
      dotClass = 'bg-amber-400';
      statusTextClass = 'text-amber-400';
    }

    setTooltip({
      dateKey: day.date,
      formattedDate: formatTooltipDate(day.date),
      count,
      statusLabel,
      dotClass,
      statusTextClass,
      top,
      left: clampedCenterX,
      placeBelow,
      arrowOffset,
    });
  };

  const handleCellClick = (e, day) => {
    e.stopPropagation();
    if (tooltip?.dateKey === day.date) {
      setTooltip(null);
      return;
    }
    showCellTooltip(e, day);
  };

  const handleRangeChange = (nextRange) => {
    setRange(nextRange);
    setTooltip(null);
  };

  return (
    <div className="space-y-5 min-w-0">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-white">
            Coding Tracker
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Track LeetCode &amp; Codeforces solves, daily streaks, and practice history (IST).
          </p>
        </div>

        {/* Quick Status Chips */}
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800/80 flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-amber-500/12 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Flame className="w-3.5 h-3.5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-500 leading-none">
                Streak
              </p>
              <p className="text-sm font-bold text-white mt-0.5 tabular-nums">
                {stats.currentStreak}d
              </p>
            </div>
          </div>

          <div className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800/80 flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-slate-800 border border-slate-700/80 flex items-center justify-center text-slate-300">
              <Award className="w-3.5 h-3.5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-500 leading-none">
                Best ({range}d)
              </p>
              <p className="text-sm font-bold text-white mt-0.5 tabular-nums">
                {stats.longestStreak}d
              </p>
            </div>
          </div>

          <Link
            to="/settings"
            title="Edit daily goal & reminder in Settings"
            className="group px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800/80 hover:border-emerald-500/35 flex items-center gap-2.5 transition"
          >
            <div
              className={`w-7 h-7 rounded-lg border flex items-center justify-center ${
                todayCount >= target
                  ? 'bg-emerald-500/12 border-emerald-500/25 text-emerald-400'
                  : 'bg-amber-500/12 border-amber-500/20 text-amber-400'
              }`}
            >
              <Target className="w-3.5 h-3.5" />
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-wider text-slate-500 leading-none flex items-center gap-1">
                Today
                <SettingsIcon className="w-2.5 h-2.5 opacity-60 group-hover:text-emerald-400 transition" />
              </p>
              <p className="text-sm font-bold text-white mt-0.5 tabular-nums">
                {todayCount} / {target}
              </p>
            </div>
          </Link>
        </div>
      </div>

      {/* Connected Coding Platforms (LeetCode & Codeforces Auto-Sync) */}
      <PlatformSyncCard onSynced={loadAll} />

      {/* Heatmap Card (Full 180d / 90d toggle, month-separated blocks, custom tooltip) */}
      <div
        ref={heatmapCardRef}
        className="relative p-4 sm:p-5 rounded-2xl bg-slate-900 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] min-w-0"
      >
        {/* Custom Instant Edge-Clamped Tooltip */}
        {tooltip && (
          <div
            role="tooltip"
            style={{
              top: `${tooltip.top}px`,
              left: `${tooltip.left}px`,
              width: `${TOOLTIP_WIDTH}px`,
            }}
            className={`absolute z-30 pointer-events-none rounded-xl bg-slate-950 border border-slate-700 shadow-xl shadow-black/70 px-3 py-2 -translate-x-1/2 ${
              tooltip.placeBelow ? '' : '-translate-y-full'
            }`}
          >
            <p className="text-xs font-semibold text-white leading-tight">
              {tooltip.formattedDate}
            </p>
            <p className="text-[11px] text-slate-300 mt-0.5 tabular-nums">
              {tooltip.count} {tooltip.count === 1 ? 'problem' : 'problems'} solved
            </p>
            <div className="flex items-center gap-1.5 mt-1 pt-1 border-t border-slate-800/80">
              <span className={`w-2 h-2 rounded-full shrink-0 ${tooltip.dotClass}`} />
              <span className={`text-[10px] font-medium ${tooltip.statusTextClass}`}>
                {tooltip.statusLabel}
              </span>
            </div>
            <span
              aria-hidden="true"
              style={{ transform: `translateX(calc(-50% + ${tooltip.arrowOffset}px)) rotate(45deg)` }}
              className={`absolute left-1/2 w-2 h-2 bg-slate-950 border-slate-700 ${
                tooltip.placeBelow
                  ? '-top-[5px] border-l border-t'
                  : '-bottom-[5px] border-r border-b'
              }`}
            />
          </div>
        )}

        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5 flex-wrap">
            <CalendarDays className="w-4 h-4 text-emerald-400 shrink-0" />
            <h3 className="text-sm font-semibold text-white">Activity Heatmap</h3>

            {/* 90d / 180d Toggle */}
            <div
              role="group"
              aria-label="Heatmap date range"
              className="inline-flex items-center rounded-lg bg-slate-950/90 border border-slate-800 p-0.5"
            >
              {[90, 180].map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => handleRangeChange(val)}
                  aria-pressed={range === val}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition cursor-pointer tabular-nums ${
                    range === val
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {val}d
                </button>
              ))}
            </div>
          </div>

          {/* 3-State Legend */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[3px] bg-slate-800/70 border border-slate-700/40" /> 0
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[3px] bg-amber-400 border border-amber-300/80" /> Streak (&lt; target)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-[3px] bg-emerald-500 border border-emerald-400/80" /> Target hit
            </span>
          </div>
        </div>

        {/* Scrollable Month-Separated Heatmap (LeetCode-style) */}
        <div
          ref={scrollWrapRef}
          onScroll={() => {
            if (tooltip) setTooltip(null);
          }}
          className="overflow-x-auto thin-scrollbar pb-2"
        >
          <div
            className="flex gap-3.5 w-max mx-auto"
            onMouseLeave={() => setTooltip(null)}
          >
            {monthBlocks.map((block) => (
              <div key={block.key} className="flex flex-col shrink-0">
                <div className="grid grid-rows-7 grid-flow-col gap-1">
                  {Array.from({ length: block.leadingSpacers }).map((_, idx) => (
                    <div
                      key={`spacer-${block.key}-${idx}`}
                      aria-hidden="true"
                      className="w-4 h-4 md:w-[18px] md:h-[18px] lg:w-5 lg:h-5 xl:w-[22px] xl:h-[22px]"
                    />
                  ))}
                  {block.days.map((day) => {
                    const count = Number(day.count || 0);
                    const isToday = day.date === todayKey;
                    const isActive = tooltip?.dateKey === day.date;
                    let color =
                      'bg-slate-800/70 border-slate-700/40 hover:ring-1 hover:ring-white/40';
                    if (count >= target) {
                      color =
                        'bg-emerald-500 border-emerald-400/70 hover:bg-emerald-400 hover:ring-1 hover:ring-white/40';
                    } else if (count >= 1) {
                      color =
                        'bg-amber-400 border-amber-300/70 hover:bg-amber-300 hover:ring-1 hover:ring-white/40';
                    }

                    return (
                      <button
                        key={day.date}
                        type="button"
                        aria-label={`${formatTooltipDate(day.date)}: ${count} ${count === 1 ? 'problem' : 'problems'} solved`}
                        onMouseEnter={(e) => showCellTooltip(e, day)}
                        onFocus={(e) => showCellTooltip(e, day)}
                        onBlur={() => setTooltip(null)}
                        onClick={(e) => handleCellClick(e, day)}
                        className={`block w-4 h-4 md:w-[18px] md:h-[18px] lg:w-5 lg:h-5 xl:w-[22px] xl:h-[22px] rounded-[3px] border transition-colors duration-100 cursor-pointer focus:outline-none focus:ring-2 focus:ring-emerald-400/70 ${color} ${
                          isToday ? 'ring-1 ring-white/70 ring-offset-1 ring-offset-slate-900' : ''
                        } ${isActive ? 'ring-1 ring-white/75 z-10' : ''}`}
                      />
                    );
                  })}
                </div>
                <p className="text-xs text-slate-400 mt-2 text-center select-none">
                  {block.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* Crisp Aligned Range Summary Footer */}
        <div className="mt-4 pt-3.5 border-t border-slate-800/75 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-slate-400 tabular-nums">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
              <strong className="text-white font-semibold">{rangeSummary.solved}</strong> solved in {range}d
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
              <strong className="text-amber-300 font-semibold">{rangeSummary.activeDays}</strong> active days
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <strong className="text-emerald-300 font-semibold">{rangeSummary.targetHitDays}</strong> target hit
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium tabular-nums">
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              Easy {byDifficulty.EASY}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-400">
              Med {byDifficulty.MEDIUM}
            </span>
            <span className="px-2 py-0.5 rounded-md bg-rose-500/10 border border-rose-500/20 text-rose-400">
              Hard {byDifficulty.HARD}
            </span>
          </div>
        </div>
      </div>

      {/* Collapsible Log Solved Problem Card (Collapsed by Default) */}
      <div className="rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] overflow-hidden min-w-0">
        {/* Always-visible Header Bar */}
        <div className="px-4 py-3.5 sm:px-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
              <Plus className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex flex-col sm:flex-row sm:items-center sm:gap-2.5">
              <h3 className="text-sm font-semibold text-white whitespace-nowrap">
                Log Solved Problem
              </h3>
              <span className="hidden sm:inline text-slate-700">•</span>
              <span className="text-xs text-slate-400 truncate">
                Manual entry for platforms outside auto-sync
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setShowLogForm((prev) => !prev);
              if (showLogForm && feedback?.type === 'success') setFeedback(null);
            }}
            aria-expanded={showLogForm}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer shrink-0 ${
              showLogForm
                ? 'bg-slate-800/90 hover:bg-slate-700/90 border border-slate-700/80 text-slate-200'
                : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-sm shadow-emerald-500/20'
            }`}
          >
            {showLogForm ? (
              <>
                <X className="w-3.5 h-3.5" /> Close
              </>
            ) : (
              <>
                <Plus className="w-3.5 h-3.5" /> Log Problem
              </>
            )}
          </button>
        </div>

        {/* Expandable Form */}
        {showLogForm && (
          <div className="animate-modal-in px-4 pb-5 pt-3 sm:px-5 border-t border-slate-800/75 space-y-4">
            {feedback && (
              <div
                role="status"
                className={`p-3 rounded-xl text-xs sm:text-sm flex items-center justify-between gap-3 border ${
                  feedback.type === 'success'
                    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                    : 'bg-red-500/10 border-red-500/25 text-red-300'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {feedback.type === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  )}
                  <span className="truncate">{feedback.text}</span>
                </div>
                {feedback.type === 'success' && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowLogForm(false);
                      setFeedback(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-[11px] font-medium text-emerald-200 transition cursor-pointer shrink-0"
                  >
                    Collapse
                  </button>
                )}
              </div>
            )}

            <form
              onSubmit={handleAddProblem}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3.5"
            >
              <div className="lg:col-span-2">
                <label htmlFor="prob-title" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Problem Title *
                </label>
                <input
                  id="prob-title"
                  type="text"
                  required
                  placeholder="e.g. Two Sum"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/20 transition"
                />
              </div>

              <div className="lg:col-span-3">
                <label htmlFor="prob-url" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Problem URL *
                </label>
                <input
                  id="prob-url"
                  type="url"
                  required
                  placeholder="https://leetcode.com/problems/two-sum/"
                  value={form.url}
                  onChange={(e) => setForm({ ...form, url: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/20 transition"
                />
              </div>

              <div className="lg:col-span-1">
                <label htmlFor="prob-diff" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Difficulty
                </label>
                <select
                  id="prob-diff"
                  value={form.difficulty}
                  onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/20 transition"
                >
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
              </div>

              <div className="lg:col-span-2">
                <label htmlFor="prob-topics" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Topics <span className="text-slate-600">(comma-separated)</span>
                </label>
                <input
                  id="prob-topics"
                  type="text"
                  placeholder="Arrays, Hash Table, Two Pointers"
                  value={form.topics}
                  onChange={(e) => setForm({ ...form, topics: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/20 transition"
                />
              </div>

              <div className="lg:col-span-3">
                <label htmlFor="prob-notes" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                  Notes <span className="text-slate-600">(optional)</span>
                </label>
                <input
                  id="prob-notes"
                  type="text"
                  placeholder="Time/space complexity or key intuition"
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/20 transition"
                />
              </div>

              <div className="sm:col-span-2 lg:col-span-1 flex items-end">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full h-[42px] px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-1.5 shadow-sm shadow-emerald-500/20 transition cursor-pointer"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  {submitting ? 'Saving...' : 'Log'}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Full-Width Recent Problems Card */}
      <div className="p-5 rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] min-w-0">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-sm font-semibold text-white">Recent Problems</h3>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-800 text-slate-400 tabular-nums">
              {problems.length}
            </span>
          </div>
          <Link
            to="/"
            className="text-xs font-medium text-slate-400 hover:text-emerald-400 inline-flex items-center gap-1 transition self-start sm:self-auto"
          >
            View Leaderboard
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm text-slate-500">Loading problems...</div>
        ) : problems.length === 0 ? (
          <div className="py-10 text-center rounded-xl border border-dashed border-slate-800 bg-slate-950/30">
            <p className="text-sm text-slate-400">No problems logged yet.</p>
            <p className="text-xs text-slate-600 mt-1">
              Click <span className="text-emerald-400 font-medium">+ Log Problem</span> above or sync your connected accounts.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70">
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
                <div
                  key={p.id}
                  className="py-3.5 px-2 -mx-2 rounded-xl hover:bg-slate-800/30 transition flex items-start justify-between gap-3 min-w-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <a
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sm font-medium text-white hover:text-emerald-400 inline-flex items-center gap-1.5 min-w-0 max-w-full transition"
                      >
                        <span className="truncate">{p.title}</span>
                        <ExternalLink className="w-3 h-3 opacity-55 shrink-0" />
                      </a>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-semibold tracking-wide rounded-md border shrink-0 ${
                          DIFF_STYLES[p.difficulty] || 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {p.difficulty}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-1.5 flex-wrap text-[11px] text-slate-400">
                      <span className="tabular-nums text-slate-500">
                        {String(p.solved_at || '').slice(0, 10)}
                      </span>
                      {parsedTopics.length > 0 && <span className="text-slate-700">•</span>}
                      {parsedTopics.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded-md bg-slate-800/80 border border-slate-700/60 text-slate-300 text-[10px] font-medium"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                    {p.notes && (
                      <p className="text-xs text-slate-400 mt-1.5 leading-relaxed break-words">
                        {p.notes}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(p.id)}
                    className="p-2 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 transition cursor-pointer shrink-0"
                    title="Delete problem"
                    aria-label={`Delete ${p.title}`}
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
