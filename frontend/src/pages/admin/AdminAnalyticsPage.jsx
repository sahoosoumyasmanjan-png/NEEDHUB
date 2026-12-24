import { useCallback, useEffect, useState } from 'react';
import { BarChart3, CalendarCheck, Download, IndianRupee, RefreshCw, ShieldCheck, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api';
import {
  AdminErrorState,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatCard,
  formatINR,
} from '../../components/admin/AdminUI';
import { HorizontalBarChart, RevenueBarChart, StatusDonutChart } from '../../components/admin/AdminCharts';

const statusColors = {
  Completed: '#10a372',
  Confirmed: '#0891b2',
  Accepted: '#426cf5',
  Requested: '#6366f1',
  Pending: '#d98218',
  Quoted: '#8058e8',
  'In Progress': '#0ea5e9',
  Cancelled: '#e11d48',
  Rejected: '#be123c',
  paid: '#10a372',
  pending: '#d98218',
  failed: '#e11d48',
  refunded: '#8058e8',
  Verified: '#10a372',
  not_submitted: '#94a3b8',
};

export default function AdminAnalyticsPage() {
  const [dashboard, setDashboard] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = useCallback(async () => {
    try {
      const [dashRes, analyticsRes] = await Promise.all([
        api.get('/admin/dashboard'),
        api.get('/admin/analytics'),
      ]);
      setDashboard(dashRes.data.data || {});
      setAnalytics(analyticsRes.data.data || {});
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load analytics reports.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const exportCsv = () => {
    const rows = [
      ['Metric', 'Label', 'Count', 'Amount (INR)'],
      ...(analytics?.revenueByMonth || []).map((r) => [
        'Monthly Revenue',
        `${r._id?.year}-${String(r._id?.month || '').padStart(2, '0')}`,
        r.count,
        r.revenue,
      ]),
      ...(analytics?.bookingsByStatus || []).map((b) => [
        'Bookings by Status',
        b._id || 'Unknown',
        b.count,
        '',
      ]),
      ...(analytics?.topServices || []).map((s) => [
        'Top Service',
        s.serviceTitle || 'Unknown',
        s.count,
        '',
      ]),
    ];
    const csv = rows.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `needhub-analytics-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Analytics report exported');
  };

  if (loading) return <AdminLoadingState message="Computing live MongoDB analytics…" />;
  if (error) return <AdminErrorState message={error} onRetry={() => { setLoading(true); loadAnalytics(); }} />;

  const bookingsData = (analytics?.bookingsByStatus || []).map((b) => ({
    label: b._id || 'Unknown',
    value: b.count || 0,
    color: statusColors[b._id] || '#64748b',
  }));

  const providersData = (analytics?.providersByStatus || []).map((p) => ({
    label: (p._id || 'Unknown').replace(/_/g, ' '),
    value: p.count || 0,
    color: statusColors[p._id] || '#64748b',
  }));

  const paymentsData = (analytics?.paymentSummary || []).map((p) => ({
    label: p._id || 'Unknown',
    value: p.count || 0,
    color: statusColors[p._id] || '#64748b',
  }));

  const userRoleData = (analytics?.usersByRole || []).map((u) => ({
    label: u._id === 'serviceProvider' ? 'Provider (new)' : u._id || 'Unknown',
    value: u.count || 0,
  }));

  const topServicesData = (analytics?.topServices || []).map((s) => ({
    label: s.serviceTitle || 'Deleted/Unknown service',
    sublabel: s.category || '',
    value: s.count || 0,
  }));

  const listingsCatData = (analytics?.listingsByCategory || []).map((l) => ({
    label: l._id || 'Uncategorized',
    value: l.count || 0,
  }));

  const completionRate = dashboard?.bookings
    ? Math.round(((dashboard.completedBookings || 0) / dashboard.bookings) * 100)
    : 0;

  return (
    <div>
      <AdminPageHeader
        kicker="Reports & Insights"
        title="Analytics"
        subtitle="Real-time revenue, booking, user, and marketplace aggregations from MongoDB."
        actions={(
          <>
            <button type="button" className="adm-btn adm-btn-soft" onClick={() => { setLoading(true); loadAnalytics(); }}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button type="button" className="adm-btn adm-btn-primary" onClick={exportCsv}>
              <Download size={15} /> Export CSV
            </button>
          </>
        )}
      />

      <section className="adm-stats-grid">
        <AdminStatCard label="Gross Paid Revenue" value={formatINR(dashboard?.totalRevenue)} hint={`${dashboard?.paidPayments ?? 0} settled transactions`} icon={IndianRupee} accent="green" />
        <AdminStatCard label="Completion Rate" value={`${completionRate}%`} hint={`${dashboard?.completedBookings ?? 0} of ${dashboard?.bookings ?? 0} bookings`} icon={CalendarCheck} accent="blue" />
        <AdminStatCard label="Verified Providers" value={dashboard?.verifiedProviders ?? 0} hint={`${dashboard?.pendingProviders ?? 0} pending review`} icon={ShieldCheck} accent="purple" />
        <AdminStatCard label="Registered Accounts" value={dashboard?.users ?? 0} hint={`${dashboard?.customers ?? 0} customers · ${dashboard?.providers ?? 0} providers`} icon={Users} accent="cyan" />
      </section>

      <section className="adm-card">
        <div className="adm-card-header">
          <div>
            <h2>Revenue Trend by Month</h2>
            <span>Last 12 active months of settled payments</span>
          </div>
          <BarChart3 size={18} color="#426cf5" aria-hidden="true" />
        </div>
        <div className="adm-card-pad">
          <RevenueBarChart data={analytics?.revenueByMonth || []} />
        </div>
      </section>

      <div className="adm-grid-2">
        <section className="adm-card">
          <div className="adm-card-header">
            <h2>Bookings by Status</h2>
          </div>
          <div className="adm-card-pad">
            <StatusDonutChart data={bookingsData} emptyText="No bookings recorded yet." />
          </div>
        </section>

        <section className="adm-card">
          <div className="adm-card-header">
            <h2>Payment Status Distribution</h2>
          </div>
          <div className="adm-card-pad">
            <StatusDonutChart data={paymentsData} emptyText="No payment records yet." />
          </div>
        </section>
      </div>

      <div className="adm-grid-2">
        <section className="adm-card">
          <div className="adm-card-header">
            <div>
              <h2>Top 5 Services by Bookings</h2>
              <span>Highest demand services on NEEDHUB</span>
            </div>
          </div>
          <div className="adm-card-pad">
            <HorizontalBarChart data={topServicesData} emptyText="No booking data available yet." unit=" bookings" />
          </div>
        </section>

        <section className="adm-card">
          <div className="adm-card-header">
            <div>
              <h2>Provider Verification Breakdown</h2>
              <span>Current onboarding pipeline</span>
            </div>
          </div>
          <div className="adm-card-pad">
            <StatusDonutChart data={providersData} emptyText="No provider accounts yet." />
          </div>
        </section>
      </div>

      <div className="adm-grid-2">
        <section className="adm-card">
          <div className="adm-card-header">
            <h2>Users by Role</h2>
          </div>
          <div className="adm-card-pad">
            <HorizontalBarChart data={userRoleData} emptyText="No users recorded." unit=" users" />
          </div>
        </section>

        <section className="adm-card">
          <div className="adm-card-header">
            <h2>Active Listings by Category</h2>
          </div>
          <div className="adm-card-pad">
            <HorizontalBarChart data={listingsCatData} emptyText="No active marketplace listings." unit=" listings" />
          </div>
        </section>
      </div>
    </div>
  );
}
