import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Eye,
  X,
  KeyRound,
  AlertCircle,
  Users,
  Send,
} from 'lucide-react';
import { api } from '../api/client';

const INPUT_CLASS =
  'w-full px-3.5 py-2.5 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/80 focus:ring-2 focus:ring-emerald-500/20 transition';

export default function Admin() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ display_name: '', email: '', password: '', role: 'MEMBER' });
  const [creating, setCreating] = useState(false);

  // Inspection modal state
  const [overview, setOverview] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [newPassword, setNewPassword] = useState('');

  const loadUsers = async () => {
    try {
      const res = await api.get('/admin/users');
      setUsers(res.data.users || []);
    } catch {
      setError('Failed to load users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    if (!overview && !resetTarget) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setOverview(null);
        setResetTarget(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [overview, resetTarget]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError('');
    setCreating(true);
    try {
      await api.post('/admin/users', form);
      setForm({ display_name: '', email: '', password: '', role: 'MEMBER' });
      await loadUsers();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not create user.');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (u) => {
    try {
      await api.patch(`/admin/users/${u.id}/status`, { is_active: !u.is_active });
      await loadUsers();
    } catch (err) {
      setError(err.response?.data?.error || 'Could not update status.');
    }
  };

  const handleInspect = async (userId) => {
    try {
      const res = await api.get(`/admin/users/${userId}/overview`);
      setOverview(res.data);
    } catch {
      setError('Failed to inspect user data.');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetTarget) return;
    try {
      await api.post(`/admin/users/${resetTarget.id}/reset-password`, { new_password: newPassword });
      setResetTarget(null);
      setNewPassword('');
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to reset password.');
    }
  };

  const activeCount = users.filter((u) => u.is_active).length;
  const linkedCount = users.filter((u) => u.telegram_linked).length;

  return (
    <div className="space-y-6 min-w-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-2xl sm:text-[26px] font-bold tracking-tight text-white flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </span>
            Admin Panel
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Manage team accounts and explicitly inspect member coding &amp; job records.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0f1623]/80 border border-slate-800/80 text-xs text-slate-300 tabular-nums">
            <Users className="w-3.5 h-3.5 text-emerald-400" />
            {activeCount} / {users.length} active
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#0f1623]/80 border border-slate-800/80 text-xs text-slate-300 tabular-nums">
            <Send className="w-3.5 h-3.5 text-blue-400" />
            {linkedCount} linked
          </span>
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

      {/* Create User Form */}
      <form
        onSubmit={handleCreateUser}
        className="p-5 rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] space-y-4"
      >
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <span className="w-6 h-6 rounded-md bg-emerald-500/12 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
            <UserPlus className="w-3.5 h-3.5" />
          </span>
          Add Team Member
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label htmlFor="admin-name" className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Display Name *
            </label>
            <input
              id="admin-name"
              required
              placeholder="Jane Doe"
              value={form.display_name}
              onChange={(e) => setForm({ ...form, display_name: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="admin-email" className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Email *
            </label>
            <input
              id="admin-email"
              required
              type="email"
              placeholder="jane@example.com"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="admin-pw" className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Initial Password *
            </label>
            <input
              id="admin-pw"
              required
              type="password"
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label htmlFor="admin-role" className="block text-[11px] font-medium text-slate-400 mb-1.5">
              Role
            </label>
            <select
              id="admin-role"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className={INPUT_CLASS}
            >
              <option value="MEMBER">MEMBER</option>
              <option value="ADMIN">ADMIN</option>
            </select>
          </div>
        </div>
        <button
          type="submit"
          disabled={creating}
          className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs shadow-sm shadow-emerald-500/20 inline-flex items-center gap-1.5 transition cursor-pointer"
        >
          <UserPlus className="w-3.5 h-3.5" />
          {creating ? 'Creating...' : 'Create Account'}
        </button>
      </form>

      {/* Users Table */}
      <div className="rounded-2xl bg-[#0f1623]/80 border border-slate-800/80 shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] overflow-hidden">
        <div className="overflow-x-auto thin-scrollbar">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-slate-950/60 border-b border-slate-800/80 text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3.5 font-semibold">Name</th>
                <th className="px-4 py-3.5 font-semibold">Email</th>
                <th className="px-4 py-3.5 font-semibold">Role</th>
                <th className="px-4 py-3.5 font-semibold">Telegram</th>
                <th className="px-4 py-3.5 font-semibold">Status</th>
                <th className="px-4 py-3.5 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Loading users...
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-800/30 transition">
                    <td className="px-4 py-3.5 font-medium text-white whitespace-nowrap">
                      {u.display_name}
                    </td>
                    <td className="px-4 py-3.5 text-slate-400 whitespace-nowrap">{u.email}</td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 text-[10px] font-semibold tracking-wide rounded-md border ${
                          u.role === 'ADMIN'
                            ? 'bg-emerald-500/12 text-emerald-300 border-emerald-500/25'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                      <span className={u.telegram_linked ? 'text-emerald-400' : 'text-slate-500'}>
                        {u.telegram_linked ? 'Linked' : 'No'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(u)}
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer transition ${
                          u.is_active
                            ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/25'
                            : 'bg-red-500/15 text-red-400 border-red-500/30 hover:bg-red-500/25'
                        }`}
                      >
                        {u.is_active ? 'Active' : 'Disabled'}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleInspect(u.id)}
                          className="px-2.5 py-1 rounded-lg text-xs font-medium text-emerald-400 hover:bg-emerald-500/10 inline-flex items-center gap-1 transition cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() => setResetTarget(u)}
                          className="px-2.5 py-1 rounded-lg text-xs font-medium text-amber-400 hover:bg-amber-500/10 inline-flex items-center gap-1 transition cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" /> Reset PW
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

      {/* Inspect User Modal */}
      {overview && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOverview(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="inspect-modal-title"
            className="animate-modal-in w-full max-w-2xl max-h-[85vh] overflow-y-auto thin-scrollbar rounded-2xl bg-[#0f1623] border border-slate-800 shadow-2xl shadow-black/60 p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-800/80">
              <div className="min-w-0">
                <h3 id="inspect-modal-title" className="text-lg font-bold text-white truncate">
                  {overview.user.display_name}
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 truncate">
                  {overview.user.email} • {overview.user.role}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOverview(null)}
                aria-label="Close inspection modal"
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-emerald-400 mb-2.5 tabular-nums">
                Recent Coding Problems ({overview.codingProblems.length})
              </h4>
              {overview.codingProblems.length === 0 ? (
                <p className="text-xs text-slate-500 py-3 px-3.5 rounded-xl border border-dashed border-slate-800">
                  No problems logged.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs text-slate-300">
                  {overview.codingProblems.slice(0, 10).map((p) => (
                    <li
                      key={p.id}
                      className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800/90 flex items-center justify-between gap-3"
                    >
                      <span className="truncate font-medium text-slate-200">
                        {p.title}{' '}
                        <span className="text-slate-500 font-normal">({p.difficulty})</span>
                      </span>
                      <span className="text-slate-500 tabular-nums shrink-0">
                        {String(p.solved_at).slice(0, 10)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-amber-400 mb-2.5 tabular-nums">
                Job Applications ({overview.jobApplications.length})
              </h4>
              {overview.jobApplications.length === 0 ? (
                <p className="text-xs text-slate-500 py-3 px-3.5 rounded-xl border border-dashed border-slate-800">
                  No job applications logged.
                </p>
              ) : (
                <ul className="space-y-1.5 text-xs text-slate-300">
                  {overview.jobApplications.map((j) => (
                    <li
                      key={j.id}
                      className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800/90 flex items-center justify-between gap-3"
                    >
                      <span className="truncate font-medium text-slate-200">
                        {j.company} <span className="text-slate-500 font-normal">— {j.position}</span>
                      </span>
                      <span className="text-slate-400 shrink-0 text-[11px] px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800">
                        {j.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetTarget && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setResetTarget(null);
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="reset-pw-title"
            onSubmit={handleResetPassword}
            className="animate-modal-in w-full max-w-sm rounded-2xl bg-[#0f1623] border border-slate-800 shadow-2xl shadow-black/60 p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 id="reset-pw-title" className="text-base font-bold text-white truncate">
                  Reset password
                </h3>
                <p className="text-xs text-slate-400 mt-0.5 truncate">
                  For {resetTarget.display_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                aria-label="Close modal"
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label htmlFor="reset-pw-input" className="block text-[11px] font-medium text-slate-400 mb-1.5">
                New Password (min 6 chars)
              </label>
              <input
                id="reset-pw-input"
                required
                type="password"
                minLength={6}
                placeholder="Enter new password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={INPUT_CLASS}
              />
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-3.5 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700/80 text-xs font-medium text-slate-300 transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-slate-950 transition cursor-pointer"
              >
                Update
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
