'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Shield, ShieldOff, Gift } from 'lucide-react';

interface UserRecord {
  id: string;
  email: string;
  name: string;
  isPaid: boolean;
  role: 'user' | 'admin';
  credits: number;
  creditSource: 'gifted' | 'paid' | null;
  createdAt: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [giftingId, setGiftingId] = useState<string | null>(null);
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

  const giftCredits = async (user: UserRecord) => {
    const input = prompt(`Gift credits to ${user.email}\n\nEnter number of credits to gift:`);
    if (!input) return;
    const credits = parseInt(input.trim(), 10);
    if (!Number.isInteger(credits) || credits <= 0) {
      setError('Please enter a valid positive integer for credits.');
      return;
    }

    setGiftingId(user.id);
    try {
      const r = await fetch(`/api/admin/users/${user.id}/credits`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credits }),
      });
      if (r.ok) fetchUsers(page);
      else setError('Failed to gift credits');
    } finally {
      setGiftingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-foreground">Users</h1>
        <p className="mt-1 text-muted-foreground">
          View all users and manage their access, subscriptions, and credits.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-800 dark:bg-red-950 dark:text-red-400">
          {error}
        </div>
      )}

      <div className="mb-2 flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          {loading ? 'Loading…' : `${totalCount} user${totalCount !== 1 ? 's' : ''}`}
        </p>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
            className="rounded p-1 hover:bg-accent disabled:opacity-40"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
            className="rounded p-1 hover:bg-accent disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {loading ? (
        <p className="text-muted-foreground">Loading…</p>
      ) : users.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-12 text-center">
          <p className="text-muted-foreground">No users found.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-muted/40 text-left">
                <th className="px-4 py-3 font-medium text-muted-foreground">User</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Email</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Plan</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Credits</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Role</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Joined</th>
                <th className="px-4 py-3 font-medium text-muted-foreground">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u, i) => (
                <tr
                  key={u.id}
                  className={`border-b border-border last:border-0 ${
                    i % 2 === 0 ? '' : 'bg-muted/20'
                  }`}
                >
                  <td className="px-4 py-3 font-medium text-foreground">{u.name || '—'}</td>
                  <td className="px-4 py-3 text-muted-foreground">{u.email}</td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        u.isPaid
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {u.isPaid ? 'Paid' : 'Free'}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {u.credits > 0 ? (
                      <span
                        title={u.creditSource ? `Source: ${u.creditSource}` : undefined}
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          u.creditSource === 'gifted'
                            ? 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300'
                            : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                        }`}
                      >
                        {u.credits} <span aria-hidden="true">{u.creditSource === 'gifted' ? '🎁' : ''}</span>
                      </span>
                    ) : (
                      <span className="text-xs text-muted-foreground">0</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        u.role === 'admin'
                          ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-muted-foreground">
                    {new Date(u.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3 flex gap-2">
                    <button
                      onClick={() => giftCredits(u)}
                      disabled={giftingId === u.id || updatingId === u.id}
                      title="Gift credits"
                      className="rounded-lg p-1.5 text-xs font-semibold transition-colors disabled:opacity-50 bg-purple-100 text-purple-700 hover:bg-purple-200 dark:bg-purple-950 dark:text-purple-300 dark:hover:bg-purple-900"
                    >
                      <Gift className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => toggleSubscription(u)}
                      disabled={updatingId === u.id}
                      title={u.isPaid ? 'Revoke paid subscription' : 'Grant paid subscription'}
                      className={`rounded-lg p-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                        u.isPaid
                          ? 'bg-emerald-100 text-emerald-700 hover:bg-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:hover:bg-emerald-900'
                          : 'bg-muted text-muted-foreground hover:bg-accent hover:text-foreground'
                      }`}
                    >
                      {u.isPaid ? '- Sub' : '+ Sub'}
                    </button>
                    <button
                      onClick={() => toggleRole(u)}
                      disabled={updatingId === u.id}
                      title={u.role === 'admin' ? 'Remove admin' : 'Make admin'}
                      className={`rounded-lg p-1.5 transition-colors disabled:opacity-50 ${
                        u.role === 'admin'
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

