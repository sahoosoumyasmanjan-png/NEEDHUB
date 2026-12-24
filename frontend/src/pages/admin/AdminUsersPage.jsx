import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { RefreshCw, Search, ShieldAlert, UserCheck, UserX, Users } from 'lucide-react';
import api from '../../api';
import useAuth from '../../context/useAuth';
import {
  AdminConfirmDialog,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminPageHeader,
  AdminPagination,
  AdminStatusBadge,
  formatDate,
} from '../../components/admin/AdminUI';

const PAGE_SIZE = 15;

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialSearch = searchParams.get('search') || '';
  const initialRole = searchParams.get('role') || '';
  const initialStatus = searchParams.get('status') || '';

  const [searchInput, setSearchInput] = useState(initialSearch);
  const [role, setRole] = useState(initialRole);
  const [status, setStatus] = useState(initialStatus);
  const [page, setPage] = useState(1);

  const [users, setUsers] = useState([]);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [confirmTarget, setConfirmTarget] = useState(null);
  const [updating, setUpdating] = useState(false);

  const appliedSearch = searchParams.get('search') || '';

  const fetchUsers = useCallback(async (params) => {
    try {
      const { data } = await api.get('/admin/users', {
        params: {
          paginate: 'true',
          page: params.page,
          limit: PAGE_SIZE,
          ...(params.search ? { search: params.search } : {}),
          ...(params.role ? { role: params.role } : {}),
          ...(params.status ? { status: params.status } : {}),
        },
      });
      setUsers(data.data?.items || []);
      setMeta({ total: data.data?.total || 0, totalPages: data.data?.totalPages || 1 });
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchUsers({ page, search: appliedSearch, role, status });
  }, [fetchUsers, page, appliedSearch, role, status]);

  const applySearch = (event) => {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    const next = {};
    if (searchInput.trim()) next.search = searchInput.trim();
    if (role) next.role = role;
    if (status) next.status = status;
    setSearchParams(next);
  };

  const resetFilters = () => {
    setLoading(true);
    setSearchInput('');
    setRole('');
    setStatus('');
    setPage(1);
    setSearchParams({});
  };

  const handleToggleStatus = async () => {
    if (!confirmTarget) return;
    const nextActive = !confirmTarget.isActive;
    setUpdating(true);
    try {
      await api.patch(`/admin/users/${confirmTarget._id}/status`, { isActive: nextActive });
      setUsers((items) => items.map((u) => (u._id === confirmTarget._id ? { ...u, isActive: nextActive } : u)));
      toast.success(`Account ${nextActive ? 'activated' : 'suspended'} successfully`);
      setConfirmTarget(null);
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to update account status');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        kicker="User Management"
        title="Users"
        subtitle="Search, filter, and manage customer, provider, and administrator accounts."
        actions={(
          <button
            type="button"
            className="adm-btn adm-btn-soft"
            onClick={() => { setLoading(true); fetchUsers({ page, search: appliedSearch, role, status }); }}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        )}
      />

      <section className="adm-card">
        <form className="adm-toolbar" onSubmit={applySearch}>
          <div className="adm-search-box">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search by name or email…"
              aria-label="Search users"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>
          <select
            className="adm-select"
            aria-label="Filter by role"
            value={role}
            onChange={(event) => { setLoading(true); setRole(event.target.value); setPage(1); }}
          >
            <option value="">All roles</option>
            <option value="customer">Customer</option>
            <option value="provider">Provider</option>
            <option value="admin">Admin</option>
          </select>
          <select
            className="adm-select"
            aria-label="Filter by status"
            value={status}
            onChange={(event) => { setLoading(true); setStatus(event.target.value); setPage(1); }}
          >
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <button type="submit" className="adm-btn adm-btn-primary">Search</button>
          {(appliedSearch || role || status) && (
            <button type="button" className="adm-btn adm-btn-soft" onClick={resetFilters}>Reset</button>
          )}
        </form>

        {loading ? (
          <AdminLoadingState message="Loading users…" />
        ) : error ? (
          <AdminErrorState message={error} onRetry={() => { setLoading(true); fetchUsers({ page, search: appliedSearch, role, status }); }} />
        ) : !users.length ? (
          <AdminEmptyState icon={Users} title="No matching users" message="No user accounts match your current filters." />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Account</th>
                    <th>Role</th>
                    <th>Auth</th>
                    <th>City</th>
                    <th>Joined</th>
                    <th>Status</th>
                    <th className="is-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((item) => {
                    const isSelf = String(item._id) === String(currentUser?.id);
                    const isAdmin = item.role === 'admin';
                    const roleLabel = item.role === 'serviceProvider' ? 'Provider' : item.role;
                    return (
                      <tr key={item._id}>
                        <td>
                          <div className="adm-cell-primary">
                            <span className="adm-avatar">
                              {item.profileImage ? <img src={item.profileImage} alt="" /> : (item.name?.[0] || 'U').toUpperCase()}
                            </span>
                            <div>
                              <strong>
                                {item.name}
                                {isSelf && <small style={{ display: 'inline', marginLeft: 6, color: '#3158d7' }}>(You)</small>}
                              </strong>
                              <small>{item.email}</small>
                            </div>
                          </div>
                        </td>
                        <td><AdminStatusBadge status={item.role} label={roleLabel} /></td>
                        <td style={{ textTransform: 'capitalize', color: '#64718d' }}>{item.authProvider || 'password'}</td>
                        <td>{item.address?.city || '—'}</td>
                        <td>{formatDate(item.createdAt)}</td>
                        <td><AdminStatusBadge status={item.isActive ? 'active' : 'suspended'} /></td>
                        <td className="is-right">
                          <div className="adm-cell-actions">
                            {isAdmin ? (
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#6b7893' }}>
                                <ShieldAlert size={14} /> Protected
                              </span>
                            ) : (
                              <button
                                type="button"
                                className={`adm-btn ${item.isActive ? 'adm-btn-danger' : 'adm-btn-success'}`}
                                onClick={() => setConfirmTarget(item)}
                              >
                                {item.isActive ? <><UserX size={14} /> Suspend</> : <><UserCheck size={14} /> Activate</>}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <AdminPagination
              page={page}
              totalPages={meta.totalPages}
              total={meta.total}
              limit={PAGE_SIZE}
              onPageChange={(nextPage) => { setLoading(true); setPage(nextPage); }}
            />
          </>
        )}
      </section>

      <AdminConfirmDialog
        open={Boolean(confirmTarget)}
        title={confirmTarget?.isActive ? 'Suspend user account?' : 'Activate user account?'}
        message={confirmTarget?.isActive
          ? `Suspending ${confirmTarget.name} (${confirmTarget.email}) will immediately prevent them from signing in and hide any provider services.`
          : `Activating ${confirmTarget?.name} (${confirmTarget?.email}) will restore their access to NEEDHUB.`}
        confirmLabel={confirmTarget?.isActive ? 'Suspend Account' : 'Activate Account'}
        variant={confirmTarget?.isActive ? 'danger' : 'primary'}
        loading={updating}
        onConfirm={handleToggleStatus}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
