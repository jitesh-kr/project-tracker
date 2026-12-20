import { useEffect, useState } from 'react';
import { ShieldCheck, UserPlus, Eye, X, KeyRound } from 'lucide-react';
import { api } from '../api/client';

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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-white flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-emerald-400" /> Admin Panel
        </h2>
        <p className="text-sm text-slate-400 mt-0.5">
          Manage team accounts and explicitly inspect member coding & job records.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-400">
          {error}
        </div>
      )}

      {/* Create User Form */}
      <form
        onSubmit={handleCreateUser}
        className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-4"
      >
        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-emerald-400" /> Add Team Member
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            required
            placeholder="Display Name"
            value={form.display_name}
            onChange={(e) => setForm({ ...form, display_name: e.target.value })}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
          />
          <input
            required
            type="email"
            placeholder="Email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
          />
          <input
            required
            type="password"
            placeholder="Initial Password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
          >
            <option value="MEMBER">MEMBER</option>
            <option value="ADMIN">ADMIN</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={creating}
          className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs cursor-pointer"
        >
          {creating ? 'Creating...' : 'Create Account'}
        </button>
      </form>

      {/* Users Table */}
      <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-800 text-xs text-slate-400">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Email</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Telegram</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-4 py-6 text-center text-slate-400">Loading...</td>
              </tr>
            ) : (
              users.map((u) => (
                <tr key={u.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-medium text-white">{u.display_name}</td>
                  <td className="px-4 py-3 text-slate-400">{u.email}</td>
                  <td className="px-4 py-3">
                    <span className="px-2 py-0.5 text-[10px] font-semibold rounded bg-slate-800 text-slate-300 border border-slate-700">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {u.telegram_linked ? 'Linked' : 'No'}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleToggleActive(u)}
                      className={`px-2 py-0.5 rounded-full text-[11px] font-medium border cursor-pointer ${
                        u.is_active
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                          : 'bg-red-500/15 text-red-400 border-red-500/30'
                      }`}
                    >
                      {u.is_active ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right space-x-3">
                    <button
                      onClick={() => handleInspect(u.id)}
                      className="text-xs text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" /> Inspect
                    </button>
                    <button
                      onClick={() => setResetTarget(u)}
                      className="text-xs text-amber-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" /> Reset PW
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Inspect User Modal */}
      {overview && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[80vh] overflow-y-auto rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-5">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-lg font-bold text-white">{overview.user.display_name}</h3>
                <p className="text-xs text-slate-400">{overview.user.email} • {overview.user.role}</p>
              </div>
              <button onClick={() => setOverview(null)} className="text-slate-400 hover:text-white cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-emerald-400 mb-2">
                Recent Coding Problems ({overview.codingProblems.length})
              </h4>
              {overview.codingProblems.length === 0 ? (
                <p className="text-xs text-slate-500">No problems logged.</p>
              ) : (
                <ul className="space-y-1.5 text-xs text-slate-300">
                  {overview.codingProblems.slice(0, 10).map((p) => (
                    <li key={p.id} className="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between">
                      <span>{p.title} ({p.difficulty})</span>
                      <span className="text-slate-500">{String(p.solved_at).slice(0, 10)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="text-xs font-semibold text-amber-400 mb-2">
                Job Applications ({overview.jobApplications.length})
              </h4>
              {overview.jobApplications.length === 0 ? (
                <p className="text-xs text-slate-500">No job applications logged.</p>
              ) : (
                <ul className="space-y-1.5 text-xs text-slate-300">
                  {overview.jobApplications.map((j) => (
                    <li key={j.id} className="p-2 rounded bg-slate-950 border border-slate-800 flex justify-between">
                      <span>{j.company} — {j.position}</span>
                      <span className="text-slate-400">{j.status}</span>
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
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-sm rounded-2xl bg-slate-900 border border-slate-800 p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-white">
              Reset password for {resetTarget.display_name}
            </h3>
            <input
              required
              type="password"
              minLength={6}
              placeholder="New password (min 6 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-sm text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-xs font-semibold text-slate-950 cursor-pointer"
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