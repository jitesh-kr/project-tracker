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
} from 'lucide-react';
import { api } from '../api/client';

const STATUSES = [
  { key: 'INTERESTED', label: 'Interested', badge: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
  { key: 'APPLIED', label: 'Applied', badge: 'bg-blue-500/15 text-blue-400 border-blue-500/30' },
  { key: 'ONLINE_ASSESSMENT', label: 'OA', badge: 'bg-purple-500/15 text-purple-400 border-purple-500/30' },
  { key: 'INTERVIEW', label: 'Interview', badge: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  { key: 'OFFER', label: 'Offer', badge: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  { key: 'REJECTED', label: 'Rejected', badge: 'bg-red-500/15 text-red-400 border-red-500/30' },
  { key: 'WITHDRAWN', label: 'Withdrawn', badge: 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30' },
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
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white">Job Tracker</h2>
          <p className="text-sm text-slate-400 mt-0.5">
            Track applications, interviews, and automated Telegram follow-ups (IST).
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* View Toggle */}
          <div className="flex items-center bg-slate-900 border border-slate-800 rounded-lg p-1">
            <button
              onClick={() => setView('kanban')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                view === 'kanban'
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" /> Kanban
            </button>
            <button
              onClick={() => setView('table')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium flex items-center gap-1.5 transition cursor-pointer ${
                view === 'table'
                  ? 'bg-emerald-500/20 text-emerald-400'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" /> Table
            </button>
          </div>

          <button
            onClick={() => setShowAddForm((v) => !v)}
            className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Add Job
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Add Application Drawer */}
      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="p-5 rounded-2xl bg-slate-900 border border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5"
        >
          <input
            required
            placeholder="Company (e.g. Atlassian)"
            value={form.company}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            className="px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
          <input
            required
            placeholder="Position (e.g. SDE Intern)"
            value={form.position}
            onChange={(e) => setForm({ ...form, position: e.target.value })}
            className="px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className="px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
          >
            {STATUSES.map((s) => (
              <option key={s.key} value={s.key}>{s.label}</option>
            ))}
          </select>
          <input
            type="url"
            placeholder="Job URL (optional)"
            value={form.job_url}
            onChange={(e) => setForm({ ...form, job_url: e.target.value })}
            className="px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
          <input
            placeholder="Location (e.g. Remote, Bengaluru)"
            value={form.location}
            onChange={(e) => setForm({ ...form, location: e.target.value })}
            className="px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
          <input
            placeholder="Expected CTC (e.g. 12 LPA, 40k/mo)"
            value={form.expected_ctc}
            onChange={(e) => setForm({ ...form, expected_ctc: e.target.value })}
            className="px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
          <input
            type="date"
            value={form.applied_at}
            onChange={(e) => setForm({ ...form, applied_at: e.target.value })}
            className="px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-500"
          />
          <input
            placeholder="Notes (optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="sm:col-span-2 px-3.5 py-2.5 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500"
          />
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-sm text-slate-300 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-sm cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Application'}
            </button>
          </div>
        </form>
      )}

      {/* Status Filter Pills (Table View) */}
      {view === 'table' && (
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFilterStatus('ALL')}
            className={`px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
              filterStatus === 'ALL'
                ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40'
                : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
            }`}
          >
            All ({jobs.length})
          </button>
          {STATUSES.map((s) => {
            const count = jobs.filter((j) => j.status === s.key).length;
            return (
              <button
                key={s.key}
                onClick={() => setFilterStatus(s.key)}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition cursor-pointer ${
                  filterStatus === s.key
                    ? s.badge
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                {s.label} ({count})
              </button>
            );
          })}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-400">Loading applications...</p>
      ) : view === 'kanban' ? (
        /* KANBAN VIEW */
        <div className="flex gap-4 overflow-x-auto pb-4">
          {STATUSES.map((col) => {
            const colJobs = jobs.filter((j) => j.status === col.key);
            return (
              <div
                key={col.key}
                className="w-72 shrink-0 rounded-2xl bg-slate-900/70 border border-slate-800 flex flex-col max-h-[70vh]"
              >
                <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                  <span className="text-xs font-semibold text-white">{col.label}</span>
                  <span className="text-[11px] text-slate-400 bg-slate-800 px-2 py-0.5 rounded-full">
                    {colJobs.length}
                  </span>
                </div>
                <div className="p-3 space-y-3 overflow-y-auto flex-1">
                  {colJobs.length === 0 ? (
                    <p className="text-xs text-slate-600 text-center py-6">No applications</p>
                  ) : (
                    colJobs.map((job) => (
                      <div
                        key={job.id}
                        className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-white truncate">{job.company}</p>
                            <p className="text-xs text-slate-400 truncate">{job.position}</p>
                          </div>
                          {job.job_url && (
                            <a
                              href={job.job_url}
                              target="_blank"
                              rel="noreferrer"
                              className="text-slate-500 hover:text-emerald-400 shrink-0"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </div>

                        {(job.location || job.expected_ctc) && (
                          <div className="flex flex-wrap gap-2 text-[11px] text-slate-400">
                            {job.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin className="w-3 h-3" /> {job.location}
                              </span>
                            )}
                            {job.expected_ctc && (
                              <span className="inline-flex items-center gap-0.5">
                                <IndianRupee className="w-3 h-3" /> {job.expected_ctc}
                              </span>
                            )}
                          </div>
                        )}

                        <select
                          value={job.status}
                          onChange={(e) => handleStatusChange(job.id, e.target.value)}
                          className="w-full px-2 py-1 rounded-md bg-slate-900 border border-slate-700 text-[11px] text-slate-200 focus:outline-none focus:border-emerald-500"
                        >
                          {STATUSES.map((s) => (
                            <option key={s.key} value={s.key}>{s.label}</option>
                          ))}
                        </select>

                        <div className="flex items-center justify-between pt-1 border-t border-slate-800/80">
                          <button
                            onClick={() => {
                              setSelectedJob(job);
                              setModalMsg('');
                            }}
                            className="text-[11px] text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Calendar className="w-3 h-3" /> Rounds / Alerts
                          </button>
                          <button
                            onClick={() => handleDelete(job.id)}
                            className="text-slate-500 hover:text-red-400 cursor-pointer"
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
      ) : (
        /* TABLE VIEW */
        <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-800 text-xs text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Company</th>
                <th className="px-4 py-3 font-medium">Position</th>
                <th className="px-4 py-3 font-medium">Location</th>
                <th className="px-4 py-3 font-medium">CTC</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800">
              {filteredJobs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500 text-sm">
                    No applications found.
                  </td>
                </tr>
              ) : (
                filteredJobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3 font-medium text-white">
                      {job.job_url ? (
                        <a
                          href={job.job_url}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-emerald-400 inline-flex items-center gap-1"
                        >
                          {job.company}
                          <ExternalLink className="w-3 h-3 opacity-60" />
                        </a>
                      ) : (
                        job.company
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-300">{job.position}</td>
                    <td className="px-4 py-3 text-slate-400">{job.location || '—'}</td>
                    <td className="px-4 py-3 text-slate-400">{job.expected_ctc || '—'}</td>
                    <td className="px-4 py-3">
                      <select
                        value={job.status}
                        onChange={(e) => handleStatusChange(job.id, e.target.value)}
                        className={`px-2 py-1 rounded-md border text-xs font-medium bg-transparent focus:outline-none ${STATUS_MAP[job.status]?.badge || ''}`}
                      >
                        {STATUSES.map((s) => (
                          <option key={s.key} value={s.key} className="bg-slate-900 text-white">
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        onClick={() => {
                          setSelectedJob(job);
                          setModalMsg('');
                        }}
                        className="text-xs text-emerald-400 hover:underline cursor-pointer"
                      >
                        Rounds
                      </button>
                      <button
                        onClick={() => handleDelete(job.id)}
                        className="text-slate-500 hover:text-red-400 cursor-pointer align-middle"
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal: Schedule Interview Round / Follow-up Reminder */}
      {selectedJob && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">
                  {selectedJob.company} — {selectedJob.position}
                </h3>
                <p className="text-xs text-slate-400">
                  Add interview rounds or follow-up reminders (IST).
                </p>
              </div>
              <button
                onClick={() => setSelectedJob(null)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalMsg && (
              <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-400">
                {modalMsg}
              </div>
            )}

            <form onSubmit={handleAddInterview} className="space-y-3 border-t border-slate-800 pt-4">
              <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-amber-400" /> Schedule Interview Round
              </h4>
              <input
                required
                placeholder="Round name (e.g. Technical Round 1)"
                value={interviewForm.round_name}
                onChange={(e) => setInterviewForm({ ...interviewForm, round_name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
              />
              <input
                required
                type="datetime-local"
                value={interviewForm.scheduled_at}
                onChange={(e) => setInterviewForm({ ...interviewForm, scheduled_at: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
              />
              <input
                placeholder="Notes (optional)"
                value={interviewForm.notes}
                onChange={(e) => setInterviewForm({ ...interviewForm, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs cursor-pointer"
              >
                Add Interview
              </button>
            </form>

            <form onSubmit={handleAddReminder} className="space-y-3 border-t border-slate-800 pt-4">
              <h4 className="text-xs font-semibold text-white flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-emerald-400" /> Schedule Follow-up Reminder
              </h4>
              <input
                required
                type="datetime-local"
                value={reminderForm.remind_at}
                onChange={(e) => setReminderForm({ ...reminderForm, remind_at: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
              />
              <input
                required
                placeholder="Message (e.g. Follow up with recruiter)"
                value={reminderForm.message}
                onChange={(e) => setReminderForm({ ...reminderForm, message: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs cursor-pointer"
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