import { useEffect, useState } from 'react';
import {
  Plus,
  LayoutGrid,
  Table2,
  ExternalLink,
  Trash2,
  Calendar,
  Bell,
  X,
  MapPin,
  IndianRupee,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { api } from '../api/client';

const STATUSES = [
  { key: 'INTERESTED', label: 'Interested', dot: 'bg-slate-400', badge: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
  { key: 'APPLIED', label: 'Applied', dot: 'bg-blue-400', badge: 'bg-blue-500/15 text-blue-400 border-blue-500/30' },
  { key: 'ONLINE_ASSESSMENT', label: 'OA', dot: 'bg-purple-400', badge: 'bg-purple-500/15 text-purple-400 border-purple-500/30' },
  { key: 'INTERVIEW', label: 'Interview', dot: 'bg-amber-400', badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  { key: 'OFFER', label: 'Offer', dot: 'bg-emerald-400', badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  { key: 'REJECTED', label: 'Rejected', dot: 'bg-rose-400', badge: 'bg-red-500/15 text-red-400 border-red-500/30' },
  { key: 'WITHDRAWN', label: 'Withdrawn', dot: 'bg-zinc-400', badge: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30' },
];

const STATUS_MAP = Object.fromEntries(STATUSES.map((s) => [s.key, s]));

const EMPTY_FORM = {
  company: '',
  position: '',
  job_url: '',
  location: '',
  expected_ctc: '',
  status: 'INTERESTED',
  applied_at: '',
  notes: '',
};

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/20 transition';

export default function Jobs() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState('kanban'); // 'kanban' | 'table'
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [showAddForm, setShowAddForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Modal state for Interviews & Follow-ups on a selected job
  const [selectedJob, setSelectedJob] = useState(null);
  const [interviewForm, setInterviewForm] = useState({ round_name: '', scheduled_at: '', notes: '' });
  const [reminderForm, setReminderForm] = useState({ remind_at: '', message: '' });
  const [modalMsg, setModalMsg] = useState('');

  const loadJobs = async () => {
    try {
      const res = await api.get('/jobs');
      const list = res.data.applications || res.data.jobs || res.data || [];
      setJobs(Array.isArray(list) ? list : []);
    } catch {
      setError('Failed to load job applications.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
  }, []);

  useEffect(() => {
    if (!selectedJob) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setSelectedJob(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedJob]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await api.post('/jobs', {
        ...form,
        company: form.company.trim(),
        position: form.position.trim(),
        job_url: form.job_url.trim() || null,
        location: form.location.trim() || null,
        expected_ctc: form.expected_ctc.trim() || null,
        applied_at: form.applied_at || null,
        notes: form.notes.trim() || null,
      });
      setForm(EMPTY_FORM);
      setShowAddForm(false);
      await loadJobs();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not add application.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (jobId, newStatus) => {
    try {
      await api.patch(`/jobs/${jobId}`, { status: newStatus });
      setJobs((prev) =>
        prev.map((j) => (j.id === jobId ? { ...j, status: newStatus } : j))
      );
    } catch {
      setError('Failed to update status.');
    }
  };

  const handleDelete = async (jobId) => {
    try {
      await api.delete(`/jobs/${jobId}`);
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      if (selectedJob?.id === jobId) setSelectedJob(null);
    } catch {
      setError('Failed to delete application.');
    }
  };

  const handleAddInterview = async (e) => {
    e.preventDefault();
    if (!selectedJob) return;
    setModalMsg('');
    try {
      await api.post(`/jobs/${selectedJob.id}/interviews`, {
        round_name: interviewForm.round_name.trim(),
        scheduled_at: interviewForm.scheduled_at,
        notes: interviewForm.notes.trim() || null,
      });
      setInterviewForm({ round_name: '', scheduled_at: '', notes: '' });
      setModalMsg('Interview round scheduled (24h & 1h Telegram alerts active).');
    } catch (err) {
      setModalMsg(err.response?.data?.error || 'Failed to add interview.');
    }
  };

  const handleAddReminder = async (e) => {
    e.preventDefault();
    if (!selectedJob) return;
    setModalMsg('');
    try {
      await api.post(`/jobs/${selectedJob.id}/reminders`, {
        remind_at: reminderForm.remind_at,
        message: reminderForm.message.trim(),
      });
      setReminderForm({ remind_at: '', message: '' });
      setModalMsg('Follow-up reminder scheduled.');
    } catch (err) {
      setModalMsg(err.response?.data?.error || 'Failed to add reminder.');
    }
  };

  const filteredJobs =
    filterStatus === 'ALL' ? jobs : jobs.filter((j) => j.status === filterStatus);

  return (
    <div className="space-y-6 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-white">
              Job Tracker
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-800/90 border border-slate-700/70 text-slate-300 tabular-nums">
              {jobs.length} total
            </span>
          </div>
          <p className="text-sm text-slate-400 mt-1">
            Track applications, interviews, and automated Telegram follow-ups (IST).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Table ↔ Kanban View Toggle */}
          <div className="inline-flex items-center bg-[#0f1623]/90 border border-slate-800/80 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setView('kanban')}
              aria-pressed={view === 'kanban'}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                view === 'kanban'
                  ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-500/25'
                  : 'text-slate-400 border border-transparent hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Kanban
            </button>
            <button
              type="button"
              onClick={() => setView('table')}
              aria-pressed={view === 'table'}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                view === 'table'
                  ? 'bg-emerald-500/18 text-emerald-300 border border-emerald-500/25'
                  : 'text-slate-400 border border-transparent hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" /> Table
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 shadow-sm shadow-emerald-500/20 transition cursor-pointer"
          >
            {showAddForm ? <X className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {showAddForm ? 'Close' : 'Add Job'}
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/25 text-xs sm:text-sm text-red-300 flex items-center gap-2.5"
        >
          <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Add Application Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="animate-modal-in p-5 rounded-2xl bg-[#0f1623]/90 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] space-y-4"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800/70">
            <h3 className="text-sm font-semibold text-white">New Job Application</h3>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="Close add job form"
              className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            <div>
              <label htmlFor="job-company" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Company *
              </label>
              <input
                id="job-company"
                required
                placeholder="e.g. Atlassian"
                value={form.company}
                onChange={(e) => setForm({ ...form, company: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="job-position" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Position *
              </label>
              <input
                id="job-position"
                required
                placeholder="e.g. SDE Intern"
                value={form.position}
                onChange={(e) => setForm({ ...form, position: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="job-status" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Status
              </label>
              <select
                id="job-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className={INPUT_CLASS}
              >
                {STATUSES.map((s) => (
                  <option key={s.key} value={s.key}>{s.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="job-url" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Job URL <span className="text-slate-600">(optional)</span>
              </label>
              <input
                id="job-url"
                type="url"
                placeholder="https://careers.company.com/..."
                value={form.job_url}
                onChange={(e) => setForm({ ...form, job_url: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="job-location" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Location
              </label>
              <input
                id="job-location"
                placeholder="Remote, Bengaluru"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="job-ctc" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Expected CTC
              </label>
              <input
                id="job-ctc"
                placeholder="12 LPA, 40k/mo"
                value={form.expected_ctc}
                onChange={(e) => setForm({ ...form, expected_ctc: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label htmlFor="job-date" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Applied Date
              </label>
              <input
                id="job-date"
                type="date"
                value={form.applied_at}
                onChange={(e) => setForm({ ...form, applied_at: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="job-notes" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                Notes <span className="text-slate-600">(optional)</span>
              </label>
              <input
                id="job-notes"
                placeholder="Referral contact, JD highlights, deadline..."
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-800/70">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs font-medium text-slate-300 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs shadow-sm shadow-emerald-500/20 transition cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Application'}
            </button>
          </div>
        </form>
      )}

      {/* Status Filter Pills (Table View) */}
      {view === 'table' && (
        <div className="overflow-x-auto thin-scrollbar pb-1">
          <div className="flex items-center gap-2 w-max min-w-full sm:flex-wrap sm:w-auto">
            <button
              type="button"
              onClick={() => setFilterStatus('ALL')}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer shrink-0 tabular-nums ${
                filterStatus === 'ALL'
                  ? 'bg-emerald-500/18 text-emerald-300 border-emerald-500/35'
                  : 'bg-[#0f1623]/80 text-slate-400 border-slate-800/80 hover:text-white hover:border-slate-700'
              }`}
            >
              All ({jobs.length})
            </button>
            {STATUSES.map((s) => {
              const count = jobs.filter((j) => j.status === s.key).length;
              return (
                <button
                  type="button"
                  key={s.key}
                  onClick={() => setFilterStatus(s.key)}
                  className={`px-3 py-1.5 rounded-full text-xs font-medium border transition cursor-pointer shrink-0 inline-flex items-center gap-1.5 tabular-nums ${
                    filterStatus === s.key
                      ? s.badge
                      : 'bg-[#0f1623]/80 text-slate-400 border-slate-800/80 hover:text-white hover:border-slate-700'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${s.dot}`} />
                  {s.label} ({count})
                </button>
              );
            })}
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">
          Loading applications...
        </div>
      ) : view === 'kanban' ? (
        /* KANBAN VIEW */
        <div className="overflow-x-auto thin-scrollbar pb-4">
          <div className="flex gap-3.5 w-max min-w-full">
            {STATUSES.map((col) => {
              const colJobs = jobs.filter((j) => j.status === col.key);
              return (
                <div
                  key={col.key}
                  className="w-[272px] shrink-0 rounded-2xl bg-[#0f1623]/70 border border-slate-800/80 flex flex-col max-h-[70vh]"
                >
                  <div className="px-3.5 py-3 border-b border-slate-800/80 flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2 h-2 rounded-full shrink-0 ${col.dot}`} />
                      <span className="text-xs font-semibold text-white truncate">
                        {col.label}
                      </span>
                    </div>
                    <span className="text-[11px] font-medium text-slate-400 bg-slate-800/90 border border-slate-700/60 px-2 py-0.5 rounded-full tabular-nums shrink-0">
                      {colJobs.length}
                    </span>
                  </div>

                  <div className="p-2.5 space-y-2.5 overflow-y-auto thin-scrollbar flex-1">
                    {colJobs.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-800/80 py-8 px-3 text-center">
                        <p className="text-xs text-slate-600">No applications</p>
                      </div>
                    ) : (
                      colJobs.map((job) => (
                        <div
                          key={job.id}
                          className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/90 hover:border-slate-700/90 transition space-y-3"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-white truncate">
                                {job.company}
                              </p>
                              <p className="text-xs text-slate-400 truncate mt-0.5">
                                {job.position}
                              </p>
                            </div>
                            {job.job_url && (
                              <a
                                href={job.job_url}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={`Open ${job.company} link`}
                                className="p-1 rounded-md text-slate-500 hover:text-emerald-400 hover:bg-emerald-500/10 transition shrink-0"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>

                          {(job.location || job.expected_ctc) && (
                            <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-400">
                              {job.location && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 max-w-full">
                                  <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
                                  <span className="truncate">{job.location}</span>
                                </span>
                              )}
                              {job.expected_ctc && (
                                <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 tabular-nums">
                                  <IndianRupee className="w-3 h-3 text-slate-500 shrink-0" />
                                  {job.expected_ctc}
                                </span>
                              )}
                            </div>
                          )}

                          <select
                            value={job.status}
                            aria-label={`Change status for ${job.company}`}
                            onChange={(e) => handleStatusChange(job.id, e.target.value)}
                            className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-[11px] font-medium text-slate-200 focus:outline-none focus:border-emerald-500/80 transition"
                          >
                            {STATUSES.map((s) => (
                              <option key={s.key} value={s.key}>{s.label}</option>
                            ))}
                          </select>

                          <div className="flex items-center justify-between pt-2 border-t border-slate-800/70">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedJob(job);
                                setModalMsg('');
                              }}
                              className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1.5 cursor-pointer transition"
                            >
                              <Calendar className="w-3.5 h-3.5" /> Rounds / Alerts
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(job.id)}
                              aria-label={`Delete ${job.company}`}
                              className="p-1 rounded-md text-slate-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer transition"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] overflow-hidden">
          <div className="overflow-x-auto thin-scrollbar">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="bg-slate-950/60 border-b border-slate-800/80 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3.5 font-semibold">Company</th>
                  <th className="px-4 py-3.5 font-semibold">Position</th>
                  <th className="px-4 py-3.5 font-semibold">Location</th>
                  <th className="px-4 py-3.5 font-semibold">CTC</th>
                  <th className="px-4 py-3.5 font-semibold">Status</th>
                  <th className="px-4 py-3.5 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {filteredJobs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-500 text-sm">
                      No applications found.
                    </td>
                  </tr>
                ) : (
                  filteredJobs.map((job) => (
                    <tr key={job.id} className="hover:bg-slate-800/30 transition">
                      <td className="px-4 py-3.5 font-medium text-white whitespace-nowrap">
                        {job.job_url ? (
                          <a
                            href={job.job_url}
                            target="_blank"
                            rel="noreferrer"
                            className="hover:text-emerald-400 inline-flex items-center gap-1.5 transition"
                          >
                            {job.company}
                            <ExternalLink className="w-3 h-3 opacity-55" />
                          </a>
                        ) : (
                          job.company
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-slate-300">{job.position}</td>
                      <td className="px-4 py-3.5 text-slate-400">{job.location || '—'}</td>
                      <td className="px-4 py-3.5 text-slate-400 tabular-nums whitespace-nowrap">
                        {job.expected_ctc || '—'}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <select
                          value={job.status}
                          aria-label={`Change status for ${job.company}`}
                          onChange={(e) => handleStatusChange(job.id, e.target.value)}
                          className={`px-2.5 py-1 rounded-lg border text-xs font-medium bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500/20 cursor-pointer ${
                            STATUS_MAP[job.status]?.badge || ''
                          }`}
                        >
                          {STATUSES.map((s) => (
                            <option key={s.key} value={s.key} className="bg-slate-900 text-white">
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedJob(job);
                              setModalMsg('');
                            }}
                            className="px-2.5 py-1 rounded-lg text-xs font-medium text-emerald-400 hover:bg-emerald-500/10 transition cursor-pointer"
                          >
                            Rounds
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(job.id)}
                            aria-label={`Delete ${job.company}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-400 hover:bg-red-500/10 cursor-pointer transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal: Schedule Interview Round / Follow-up Reminder */}
      {selectedJob && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedJob(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="job-modal-title"
            className="animate-modal-in w-full max-w-lg max-h-[90vh] overflow-y-auto thin-scrollbar rounded-2xl bg-[#0f1623] border border-slate-800 shadow-2xl shadow-black/60 p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 id="job-modal-title" className="text-lg font-bold text-white leading-snug">
                  {selectedJob.company}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 truncate">
                  {selectedJob.position} • IST alerts
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                aria-label="Close modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalMsg && (
              <div
                role="status"
                className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-300 flex items-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{modalMsg}</span>
              </div>
            )}

            <form
              onSubmit={handleAddInterview}
              className="space-y-3 p-4 rounded-xl bg-slate-950/60 border border-slate-800/80"
            >
              <h4 className="text-xs font-semibold text-white flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-amber-500/15 text-amber-400 flex items-center justify-center">
                  <Calendar className="w-3 h-3" />
                </span>
                Schedule Interview Round
              </h4>
              <input
                required
                placeholder="Round name (e.g. Technical Round 1)"
                value={interviewForm.round_name}
                onChange={(e) => setInterviewForm({ ...interviewForm, round_name: e.target.value })}
                className={INPUT_CLASS}
              />
              <input
                required
                type="datetime-local"
                value={interviewForm.scheduled_at}
                onChange={(e) => setInterviewForm({ ...interviewForm, scheduled_at: e.target.value })}
                className={INPUT_CLASS}
              />
              <input
                placeholder="Notes (optional)"
                value={interviewForm.notes}
                onChange={(e) => setInterviewForm({ ...interviewForm, notes: e.target.value })}
                className={INPUT_CLASS}
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition cursor-pointer"
              >
                Add Interview
              </button>
            </form>

            <form
              onSubmit={handleAddReminder}
              className="space-y-3 p-4 rounded-xl bg-slate-950/60 border border-slate-800/80"
            >
              <h4 className="text-xs font-semibold text-white flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                  <Bell className="w-3 h-3" />
                </span>
                Schedule Follow-up Reminder
              </h4>
              <input
                required
                type="datetime-local"
                value={reminderForm.remind_at}
                onChange={(e) => setReminderForm({ ...reminderForm, remind_at: e.target.value })}
                className={INPUT_CLASS}
              />
              <input
                required
                placeholder="Message (e.g. Follow up with recruiter)"
                value={reminderForm.message}
                onChange={(e) => setReminderForm({ ...reminderForm, message: e.target.value })}
                className={INPUT_CLASS}
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition cursor-pointer"
              >
                Add Reminder
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
