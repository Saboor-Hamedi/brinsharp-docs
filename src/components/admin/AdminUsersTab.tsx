import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search, Shield, Trash2, User } from 'lucide-react';
import { authClient, getInitials } from '../../lib/auth';
import { formatDateShort } from '../../lib/exporters';
import { SafeUser, UserAccessRole } from '../../types/docs';
import { ConfirmDialog } from '../ConfirmDialog';
import { LuminaDropdown } from '../LuminaDropdown';

interface AdminUsersTabProps {
  currentUserId: string;
  onNotify: (message: string) => void;
}

export function AdminUsersTab({ currentUserId, onNotify }: AdminUsersTabProps) {
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<SafeUser | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError('');
    const res = await authClient.listAdminUsers();
    if (!res.ok || !res.data) {
      setError(res.error ?? 'Failed to load accounts.');
      setLoading(false);
      return;
    }
    setUsers(res.data.users);
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const handleRoleChange = async (target: SafeUser, nextRole: UserAccessRole) => {
    if (target.accessRole === nextRole) return;
    const res = await authClient.setUserRole(target.id, nextRole);
    if (!res.ok || !res.data) {
      onNotify(res.error ?? 'Could not update role.');
      return;
    }
    setUsers((prev) => prev.map((u) => (u.id === target.id ? res.data!.user : u)));
    onNotify(`Updated ${target.name} to ${nextRole === 'admin' ? 'Admin' : 'Member'}.`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const res = await authClient.deleteUser(deleteTarget.id);
    if (!res.ok) {
      onNotify(res.error ?? 'Could not remove account.');
      setDeleteTarget(null);
      return;
    }
    setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
    onNotify(`Removed account for ${deleteTarget.name}.`);
    setDeleteTarget(null);
  };

  const adminCount = useMemo(
    () => users.filter((u) => u.accessRole === 'admin').length,
    [users]
  );

  const visibleUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [users, search]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[var(--line)] pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-base font-semibold text-[var(--text)]">
            Users &amp; Access Control
          </h2>
          <p className="mt-0.5 text-xs text-[var(--muted)]">
            {users.length} {users.length === 1 ? 'account' : 'accounts'} · {adminCount}{' '}
            {adminCount === 1 ? 'administrator' : 'administrators'}. Role changes apply immediately via Firestore rules.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--subtle)] sm:h-3.5 sm:w-3.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter name or email..."
              className="lumina-focus-ring min-h-[42px] w-full rounded-lg border border-[var(--line)] bg-[var(--surface)] py-2 pl-9 pr-3 text-base text-[var(--text)] placeholder:text-[var(--subtle)] focus:border-[var(--signal)] sm:min-h-0 sm:w-48 sm:py-1.5 sm:pl-8 sm:text-xs"
            />
          </div>
          <button
            type="button"
            onClick={() => void fetchUsers()}
            disabled={loading}
            aria-label="Refresh accounts"
            className="lumina-focus-ring inline-flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--muted)] transition-colors hover:border-[var(--line-strong)] hover:bg-[var(--soft)] hover:text-[var(--text)] disabled:opacity-50 sm:min-h-0 sm:min-w-0 sm:py-1.5"
          >
            <RefreshCw className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-600 dark:text-rose-300">
          {error}
        </p>
      )}

      {/* Mobile card list */}
      <div className="space-y-3 md:hidden">
        {loading ? (
          <div className="soothing-card rounded-xl px-4 py-10 text-center text-xs text-[var(--subtle)]">
            Loading accounts…
          </div>
        ) : visibleUsers.length === 0 ? (
          <div className="soothing-card rounded-xl px-4 py-10 text-center text-xs text-[var(--subtle)]">
            {search.trim() ? 'No matching accounts.' : 'No registered accounts yet.'}
          </div>
        ) : (
          visibleUsers.map((acct) => {
            const isSelf = acct.id === currentUserId;
            return (
              <div key={acct.id} className="soothing-card space-y-3 rounded-xl p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-3">
                    <span
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full font-mono text-[11px] font-bold text-[#10141c]"
                      style={{ backgroundColor: acct.accentColor }}
                    >
                      {getInitials(acct.name)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[var(--text)]">
                        {acct.name}{' '}
                        {isSelf && <span className="font-mono text-[10px] text-[var(--signal)]">(you)</span>}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[var(--subtle)]">{acct.email}</p>
                    </div>
                  </div>
                  {!isSelf && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(acct)}
                      aria-label={`Remove ${acct.name}`}
                      className="grid min-h-[42px] min-w-[42px] shrink-0 place-items-center rounded-lg text-[var(--muted)] hover:bg-rose-500/10 hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line)] pt-2.5 text-xs">
                  <span className="tabular-nums text-[var(--subtle)]">
                    Last sign-in {formatDateShort(acct.lastLoginAt)}
                  </span>
                  {isSelf ? (
                    <span className="inline-flex items-center gap-1 font-medium text-[var(--signal)]">
                      <Shield className="h-3.5 w-3.5" />
                      <span>Admin</span>
                    </span>
                  ) : (
                    <LuminaDropdown<UserAccessRole>
                      ariaLabel={`Access role for ${acct.name}`}
                      value={acct.accessRole}
                      onChange={(next) => void handleRoleChange(acct, next)}
                      variant="inline"
                      size="xs"
                      searchable={false}
                      menuWidth={150}
                      options={[
                        { value: 'admin', label: 'Admin', swatch: '#47c99f' },
                        { value: 'member', label: 'Member', swatch: '#6e7d96' },
                      ]}
                    />
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="hidden overflow-x-auto rounded-xl border border-[var(--line)] bg-[var(--surface)] md:block">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[var(--line)] bg-[var(--soft)]/70 text-xs font-semibold text-[var(--muted)]">
              <th className="px-4 py-2.5">Account</th>
              <th className="px-4 py-2.5">Access Role</th>
              <th className="px-4 py-2.5">Joined</th>
              <th className="px-4 py-2.5">Last Sign-In</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--line)]">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-xs text-[var(--subtle)]">
                  Loading accounts…
                </td>
              </tr>
            ) : visibleUsers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-10 text-center text-xs text-[var(--subtle)]">
                  {search.trim() ? 'No matching accounts.' : 'No registered accounts yet.'}
                </td>
              </tr>
            ) : (
              visibleUsers.map((acct) => {
                const isSelf = acct.id === currentUserId;
                return (
                  <tr key={acct.id} className="transition-colors hover:bg-[var(--soft)]/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span
                          className="grid h-8 w-8 shrink-0 place-items-center rounded-full font-mono text-[10px] font-bold text-[#10141c]"
                          style={{ backgroundColor: acct.accentColor }}
                        >
                          {getInitials(acct.name)}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-medium text-[var(--text)]">
                              {acct.name}
                            </span>
                            {isSelf && (
                              <span className="font-mono text-[10px] text-[var(--signal)]">
                                (you)
                              </span>
                            )}
                          </div>
                          <p className="truncate font-mono text-[11px] text-[var(--subtle)]">
                            {acct.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {isSelf ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--signal)]">
                          <Shield className="h-3.5 w-3.5" />
                          <span>Admin</span>
                        </span>
                      ) : (
                        <LuminaDropdown<UserAccessRole>
                          ariaLabel={`Access role for ${acct.name}`}
                          value={acct.accessRole}
                          onChange={(next) => void handleRoleChange(acct, next)}
                          variant="inline"
                          size="xs"
                          searchable={false}
                          menuWidth={160}
                          options={[
                            { value: 'admin', label: 'Admin', swatch: '#47c99f' },
                            { value: 'member', label: 'Member', swatch: '#6e7d96' },
                          ]}
                        />
                      )}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-4 py-3 text-xs text-[var(--muted)]">
                      {formatDateShort(acct.createdAt)}
                    </td>
                    <td className="tabular-nums whitespace-nowrap px-4 py-3 text-xs text-[var(--subtle)]">
                      {formatDateShort(acct.lastLoginAt)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {isSelf ? (
                        <span className="inline-flex items-center gap-1 text-[11px] text-[var(--subtle)]">
                          <User className="h-3 w-3" />
                          <span>Active</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(acct)}
                          title="Remove account"
                          aria-label={`Remove ${acct.name}`}
                          className="rounded p-1.5 text-[var(--muted)] transition-colors hover:bg-red-500/10 hover:text-red-500 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove user account?"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.name}" (${deleteTarget.email}) and revoke their workspace access?`
            : ''
        }
        confirmLabel="Remove Account"
        destructive
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
