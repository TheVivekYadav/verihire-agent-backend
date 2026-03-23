'use client';

import { ChevronLeft, ChevronRight, Shield, ShieldOff } from 'lucide-react';
import { useEffect, useState } from 'react';

interface UserRecord {
  id: string;
  email: string;
  name: string;
  /** Manually managed via Clerk public metadata; toggled by admin below. */
  isPaid: boolean;
  credits: number;
  role: 'user' | 'admin';
  createdAt: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const limit = 20;

  const fetchUsers = (p: number) => {
    setLoading(true);
    fetch(`/api/admin/users?page=${p}&limit=${limit}`)
      .then((r) => r.json())
      .then((data) => {
        setUsers(data.users ?? []);
        setTotalCount(data.totalCount ?? 0);
      })
      .catch(() => setError('Failed to load users'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchUsers(page);
  }, [page]);

  const toggleRole = async (user: UserRecord) => {
    const newRole = user.role === 'admin' ? 'user' : 'admin';
    if (
      !confirm(
        `${newRole === 'admin' ? 'Grant admin access to' : 'Remove admin access from'} ${user.email}?`
      )
    )
      return;

    setUpdatingId(user.id);
    try {
      const r = await fetch(`/api/admin/users/${user.id}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole }),
      });
      if (r.ok) fetchUsers(page);
      else setError('Role update failed');
    } finally {
      setUpdatingId(null);
    }
  };

  const toggleSubscription = async (user: UserRecord) => {
    const newStatus = !user.isPaid;
    if (
      !confirm(
        `${newStatus ? 'Grant paid subscription to' : 'Revoke paid subscription from'} ${user.email}?`
      )
    )
      return;

    setUpdatingId(user.id);
    try {
      const r = await fetch(`/api/admin/users/${user.id}/subscription`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPaid: newStatus }),
      });
      if (r.ok) fetchUsers(page);
      else setError('Subscription update failed');
    } finally {
      setUpdatingId(null);
    }
  };

  const adjustCredits = async (user: UserRecord, delta: number) => {
    const nextCredits = Math.max(0, (user.credits ?? 0) + delta);
    setUpdatingId(user.id);
    try {
      const r = await fetch(`/api/admin/users/${user.id}/credits`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credits: nextCredits }),
      });
      if (r.ok) fetchUsers(page);
      else setError('Credits update failed');
    } finally {
      setUpdatingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  return (
    <div className="mx-auto max-w-5xl px-6 py-10">
      <div className="mb-6">
        <h1 className="text-foreground text-3xl font-bold">Users</h1>
        <p className="text-muted-foreground mt-1">View all users and manage their admin access.</p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="mb-2 flex items-center justify-between">
        <p className="text-muted-foreground text-sm">
          {loading ? 'Loading…' : `${totalCount} user${totalCount !== 1 ? 's' : ''}`}
        </p>
        <div className="text-muted-foreground flex items-center gap-2 text-sm">
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="hover:bg-accent rounded p-1 disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="hover:bg-accent rounded p-1 disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : users.length === 0 ? (
        <div className="border-border bg-card rounded-xl border border-dashed p-12 text-center">
          <p className="text-muted-foreground">No users found.</p>
        </div>
      ) : (
        <div className="border-border bg-card overflow-hidden rounded-xl border">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-border bg-muted/40 border-b text-left">
                <th className="text-muted-foreground px-4 py-3 font-medium">User</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Email</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Plan</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Credits</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Role</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Joined</th>
                <th className="text-muted-foreground px-4 py-3 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u, i) => (
                <tr
                  key={u.id}
                  className={`border-border border-b last:border-0 ${i % 2 === 0 ? '' : 'bg-muted/20'
                    }`}
                >
                  <td className="text-foreground px-4 py-3 font-medium">{u.name || '—'}</td>
                  <td className="text-muted-foreground px-4 py-3">{u.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${u.isPaid
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-muted text-muted-foreground'
                        }`}
                    >
                      {u.isPaid ? 'Paid' : 'Free'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="bg-muted text-foreground rounded-full px-2 py-0.5 text-xs font-medium">
                      {u.credits ?? 0}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${u.role === 'admin'
                          ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                          : 'bg-muted text-muted-foreground'
                        }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="text-muted-foreground px-4 py-3">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="flex gap-2 px-4 py-3">
                    <button
                      onClick={() => toggleSubscription(u)}
                      disabled={updatingId === u.id}
                      title={u.isPaid ? 'Revoke paid subscription' : 'Grant paid subscription'}
                      className={`rounded-lg p-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${u.isPaid
                          ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:hover:bg-emerald-900'
                          : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
                        }`}
                    >
                      {u.isPaid ? '- Sub' : '+ Sub'}
                    </button>
                    <button
                      onClick={() => adjustCredits(u, 5)}
                      disabled={updatingId === u.id}
                      title="Add 5 credits"
                      className="bg-muted text-muted-foreground hover:bg-accent hover:text-foreground rounded-lg p-1.5 text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      +5 C
                    </button>
                    <button
                      onClick={() => adjustCredits(u, -5)}
                      disabled={updatingId === u.id}
                      title="Remove 5 credits"
                      className="bg-muted text-muted-foreground hover:bg-accent hover:text-foreground rounded-lg p-1.5 text-xs font-semibold transition-colors disabled:opacity-50"
                    >
                      -5 C
                    </button>
                    <button
                      onClick={() => toggleRole(u)}
                      disabled={updatingId === u.id}
                      title={u.role === 'admin' ? 'Remove admin' : 'Make admin'}
                      className={`rounded-lg p-1.5 transition-colors disabled:opacity-50 ${u.role === 'admin'
                          ? 'text-red-500 hover:bg-red-50 dark:hover:bg-red-950'
                          : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                        }`}
                    >
                      {u.role === 'admin' ? (
                        <ShieldOff className="h-4 w-4" />
                      ) : (
                        <Shield className="h-4 w-4" />
                      )}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
