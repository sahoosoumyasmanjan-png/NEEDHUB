import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BriefcaseBusiness,
  CalendarCheck,
  CheckCircle2,
  Clock3,
  CreditCard,
  IndianRupee,
  MessageSquareWarning,
  Package,
  RefreshCw,
  ShieldCheck,
  UserRound,
  Users,
  Wrench,
} from 'lucide-react';
import api from '../../api';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatCard,
  AdminStatusBadge,
  formatDate,
  formatINR,
} from '../../components/admin/AdminUI';
import { RevenueBarChart, StatusDonutChart } from '../../components/admin/AdminCharts';

const statusColors = {
  Completed: '#10a372',
  Confirmed: '#0891b2',
  Accepted: '#426cf5',
  Requested: '#6366f1',
  Pending: '#d98218',
  Quoted: '#8058e8',
  'In Progress': '#0ea5e9',
  'Provider On The Way': '#2563eb',
  Arrived: '#14b8a6',
  'Service Started': '#0d9488',
  Cancelled: '#e11d48',
  Rejected: '#be123c',
};

export default function AdminOverviewPage() {
  const [dashboard, setDashboard] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [pendingProviders, setPendingProviders] = useState([]);
  const [recentUsers, setRecentUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    try {
      const [dashRes, analyticsRes, pendingRes, usersRes] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/admin/analytics'),
        api.get('/admin/providers/pending'),
        api.get('/admin/users', { params: { paginate: 'true', limit: 5, page: 1 } }),
      ]);
      setDashboard(dashRes.data.data || {});
      setAnalytics(analyticsRes.data.data || {});
      setPendingProviders((pendingRes.data.data || []).slice(0, 5));
      setRecentUsers(usersRes.data.data?.items || []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setLoading(true);
    loadData();
    window.dispatchEvent(new Event('needhub:admin-counts-refresh'));
  };

  if (loading) return <AdminLoadingState message="Loading platform overview…" />;
  if (error) return <AdminErrorState message={error} onRetry={handleRefresh} />;

  const bookingChartData = (analytics?.bookingsByStatus || []).map((row) => ({
    label: row._id || 'Unknown',
    value: row.count || 0,
    color: statusColors[row._id] || '#64748b',
  }));

  return (
    <div>
      <AdminPageHeader
        kicker="Platform Overview"
        title="Admin Dashboard"
        subtitle="Live marketplace metrics, provider approvals, bookings, and revenue from MongoDB."
        actions={(
          <>
            <button type="button" className="adm-btn adm-btn-soft" onClick={handleRefresh}>
              <RefreshCw size={15} /> Refresh
            </button>
            <Link to="/admin/analytics" className="adm-btn adm-btn-primary">
              Full Analytics <ArrowRight size={15} />
            </Link>
          </>
        )}
      />

      <section className="adm-stats-grid" aria-label="Platform statistics">
        <AdminStatCard label="Total Users" value={dashboard.users ?? 0} hint={`${dashboard.customers ?? 0} customers · ${dashboard.providers ?? 0} providers`} icon={Users} accent="blue" />
        <AdminStatCard label="Total Revenue" value={formatINR(dashboard.totalRevenue)} hint={`${dashboard.paidPayments ?? 0} paid of ${dashboard.totalPayments ?? 0} transactions`} icon={IndianRupee} accent="green" />
        <AdminStatCard label="Total Bookings" value={dashboard.bookings ?? 0} hint={`${dashboard.completedBookings ?? 0} completed · ${dashboard.pendingBookings ?? 0} pending`} icon={CalendarCheck} accent="purple" />
        <AdminStatCard label="Pending Verifications" value={dashboard.pendingProviders ?? 0} hint={`${dashboard.verifiedProviders ?? 0} verified providers`} icon={ShieldCheck} accent="amber" />
        <AdminStatCard label="Active Listings" value={dashboard.activeListings ?? 0} hint="Local marketplace items" icon={Package} accent="cyan" />
        <AdminStatCard label="Active Services" value={dashboard.activeServices ?? 0} hint="Published provider services" icon={Wrench} accent="blue" />
        <AdminStatCard label="Open Complaints" value={dashboard.openComplaints ?? 0} hint={`${dashboard.pendingFeedback ?? 0} feedback · ${dashboard.newContactMessages ?? 0} enquiries`} icon={MessageSquareWarning} accent="rose" />
        <AdminStatCard label="Customer Reviews" value={dashboard.reviews ?? 0} hint="Verified booking feedback" icon={CheckCircle2} accent="green" />
      </section>

      <div className="adm-grid-main-side">
        <section className="adm-card">
          <div className="adm-card-header">
            <div>
              <h2>Monthly Revenue</h2>
              <span>Paid transactions across recent months</span>
            </div>
            <Link to="/admin/payments" className="adm-btn adm-btn-soft">
              View Payments
            </Link>
          </div>
          <div className="adm-card-pad">
            <RevenueBarChart data={analytics?.revenueByMonth || []} />
          </div>
        </section>

        <section className="adm-card">
          <div className="adm-card-header">
            <div>
              <h2>Bookings by Status</h2>
              <span>Live workflow distribution</span>
            </div>
            <Link to="/admin/bookings" className="adm-btn adm-btn-soft">
              Manage
            </Link>
          </div>
          <div className="adm-card-pad">
            <StatusDonutChart data={bookingChartData} emptyText="No bookings recorded yet." />
          </div>
        </section>
      </div>

      <div className="adm-grid-2">
        <section className="adm-card">
          <div className="adm-card-header">
            <div>
              <h2>Pending Provider Verifications</h2>
              <span>{dashboard.pendingProviders ?? 0} awaiting review</span>
            </div>
            <Link to="/admin/providers" className="adm-btn adm-btn-soft">
              Review All <ArrowRight size={14} />
            </Link>
          </div>
          {pendingProviders.length ? (
            <div>
              {pendingProviders.map((provider) => (
                <div className="adm-list-row" key={provider._id}>
                  <div>
                    <strong>{provider.userId?.name || 'Provider'}</strong>
                    <small>{provider.city || 'No city'} · {provider.categories?.join(', ') || 'No category'}</small>
                  </div>
                  <Link to="/admin/providers?status=Pending" className="adm-btn adm-btn-primary">
                    Review
                  </Link>
                </div>
              ))}
            </div>
          ) : (
            <AdminEmptyState icon={ShieldCheck} title="All caught up" message="No providers are currently waiting for verification review." />
          )}
        </section>

        <section className="adm-card">
          <div className="adm-card-header">
            <div>
              <h2>Recent Bookings</h2>
              <span>Latest 5 service requests</span>
            </div>
            <Link to="/admin/bookings" className="adm-btn adm-btn-soft">
              View All <ArrowRight size={14} />
            </Link>
          </div>
          {(dashboard.recentBookings || []).length ? (
            <div>
              {dashboard.recentBookings.map((booking) => (
                <div className="adm-list-row" key={booking._id}>
                  <div>
                    <strong>{booking.serviceId?.title || 'Service booking'}</strong>
                    <small>{booking.customerId?.name || 'Customer'} · {formatDate(booking.createdAt)}</small>
                  </div>
                  <AdminStatusBadge status={booking.status} />
                </div>
              ))}
            </div>
          ) : (
            <AdminEmptyState icon={Clock3} title="No recent bookings" message="New customer bookings will appear here automatically." />
          )}
        </section>
      </div>

      <section className="adm-card">
        <div className="adm-card-header">
          <div>
            <h2>Recently Registered Users</h2>
            <span>Newest accounts across customers and providers</span>
          </div>
          <Link to="/admin/users" className="adm-btn adm-btn-soft">
            Manage Users <ArrowRight size={14} />
          </Link>
        </div>
        {recentUsers.length ? (
          <div className="adm-table-wrap">
            <table className="adm-table">
              <thead>
                <tr>
                  <th>User</th>
                  <th>Role</th>
                  <th>Joined</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {recentUsers.map((account) => (
                  <tr key={account._id}>
                    <td>
                      <div className="adm-cell-primary">
                        <span className="adm-avatar">
                          {account.profileImage ? <img src={account.profileImage} alt="" /> : (account.name?.[0] || 'U').toUpperCase()}
                        </span>
                        <div>
                          <strong>{account.name}</strong>
                          <small>{account.email}</small>
                        </div>
                      </div>
                    </td>
                    <td><AdminStatusBadge status={account.role} label={account.role === 'serviceProvider' ? 'Provider' : account.role} /></td>
                    <td>{formatDate(account.createdAt)}</td>
                    <td><AdminStatusBadge status={account.isActive ? 'active' : 'suspended'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <AdminEmptyState icon={UserRound} title="No users found" message="Registered accounts will be displayed here." />
        )}
      </section>

      <section className="adm-card">
        <div className="adm-card-header">
          <div>
            <h2>Quick Navigation</h2>
            <span>Jump directly to any management module</span>
          </div>
        </div>
        <div className="adm-card-pad" style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <Link to="/admin/users" className="adm-btn adm-btn-soft"><Users size={15} /> Users</Link>
          <Link to="/admin/providers" className="adm-btn adm-btn-soft"><ShieldCheck size={15} /> Providers</Link>
          <Link to="/admin/listings" className="adm-btn adm-btn-soft"><Package size={15} /> Listings</Link>
          <Link to="/admin/services" className="adm-btn adm-btn-soft"><Wrench size={15} /> Services</Link>
          <Link to="/admin/bookings" className="adm-btn adm-btn-soft"><CalendarCheck size={15} /> Bookings</Link>
          <Link to="/admin/payments" className="adm-btn adm-btn-soft"><CreditCard size={15} /> Payments</Link>
          <Link to="/admin/categories" className="adm-btn adm-btn-soft"><BriefcaseBusiness size={15} /> Categories</Link>
          <Link to="/admin/complaints" className="adm-btn adm-btn-soft"><MessageSquareWarning size={15} /> Complaints</Link>
        </div>
      </section>
    </div>
  );
}
