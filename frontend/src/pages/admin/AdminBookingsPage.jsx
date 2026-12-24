import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck, Eye, RefreshCw } from 'lucide-react';
import api from '../../api';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminStatusBadge,
  formatDate,
  formatDateTime,
  formatINR,
} from '../../components/admin/AdminUI';

const PAGE_SIZE = 15;
const bookingStatuses = [
  'Requested', 'Accepted', 'Provider On The Way', 'Arrived', 'Service Started', 'Completed', 'Cancelled',
  'Quoted', 'Pending', 'Confirmed', 'In Progress', 'Rejected',
];

const emptyFilters = (customer = '') => ({
  status: '',
  from: '',
  to: '',
  category: '',
  customer,
  provider: '',
});

export default function AdminBookingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlCustomer = searchParams.get('customer') || '';

  const [filters, setFilters] = useState(() => emptyFilters(urlCustomer));
  const [appliedFilters, setAppliedFilters] = useState(() => emptyFilters(urlCustomer));
  const [categories, setCategories] = useState([]);
  const [page, setPage] = useState(1);

  const [bookings, setBookings] = useState([]);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [detail, setDetail] = useState(null);

  useEffect(() => {
    api.get('/categories/admin/all')
      .then(({ data }) => setCategories(data.data || []))
      .catch(() => {});
  }, []);

  const effectiveFilters = useMemo(() => (
    urlCustomer !== appliedFilters.customer
      ? { ...appliedFilters, customer: urlCustomer }
      : appliedFilters
  ), [urlCustomer, appliedFilters]);

  const fetchBookings = useCallback(async (params, currentPage) => {
    try {
      const clean = Object.fromEntries(Object.entries(params).filter(([, value]) => Boolean(value)));
      const { data } = await api.get('/admin/bookings', {
        params: { ...clean, paginate: 'true', page: currentPage, limit: PAGE_SIZE },
      });
      setBookings(data.data?.items || []);
      setMeta({ total: data.data?.total || 0, totalPages: data.data?.totalPages || 1 });
      setError('');
    } catch (requestError) {
      setBookings([]);
      setError(requestError.response?.data?.message || 'Unable to load bookings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookings(effectiveFilters, page);
  }, [fetchBookings, effectiveFilters, page]);

  const applyFilters = (event) => {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setAppliedFilters({ ...filters });
    setSearchParams(filters.customer ? { customer: filters.customer } : {});
  };

  const resetFilters = () => {
    const empty = emptyFilters('');
    setLoading(true);
    setFilters(empty);
    setAppliedFilters(empty);
    setPage(1);
    setSearchParams({});
  };

  const updateField = (event) => {
    setFilters((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  const hasFilters = Object.values(effectiveFilters).some(Boolean);

  return (
    <div>
      <AdminPageHeader
        kicker="Booking Monitor"
        title="Bookings"
        subtitle="Track service bookings, statuses, dates, customers, and assigned providers."
        actions={(
          <button
            type="button"
            className="adm-btn adm-btn-soft"
            onClick={() => { setLoading(true); fetchBookings(effectiveFilters, page); }}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        )}
      />

      <section className="adm-card">
        <form className="adm-toolbar" onSubmit={applyFilters}>
          <select name="status" className="adm-select" aria-label="Status filter" value={filters.status} onChange={updateField}>
            <option value="">All statuses</option>
            {bookingStatuses.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
          <select name="category" className="adm-select" aria-label="Category filter" value={filters.category} onChange={updateField}>
            <option value="">All categories</option>
            {categories.map((cat) => <option key={cat._id} value={cat.name}>{cat.name}</option>)}
          </select>
          <input type="date" name="from" className="adm-input" aria-label="From date" value={filters.from} onChange={updateField} />
          <input type="date" name="to" className="adm-input" aria-label="To date" value={filters.to} onChange={updateField} />
          <input name="customer" className="adm-input" placeholder="Customer name/email" value={filters.customer} onChange={updateField} maxLength={100} />
          <input name="provider" className="adm-input" placeholder="Provider name/email" value={filters.provider} onChange={updateField} maxLength={100} />
          <button type="submit" className="adm-btn adm-btn-primary">Apply</button>
          {hasFilters && (
            <button type="button" className="adm-btn adm-btn-soft" onClick={resetFilters}>Reset</button>
          )}
        </form>

        {loading ? (
          <AdminLoadingState message="Loading bookings…" />
        ) : error ? (
          <AdminErrorState message={error} onRetry={() => { setLoading(true); fetchBookings(effectiveFilters, page); }} />
        ) : !bookings.length ? (
          <AdminEmptyState icon={CalendarCheck} title="No bookings found" message="No bookings match the selected filters." />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Customer</th>
                    <th>Provider</th>
                    <th>Preferred Date</th>
                    <th>Amount</th>
                    <th>Payment</th>
                    <th>Status</th>
                    <th className="is-right">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map((booking) => {
                    const amount = booking.quotationId?.amount ?? booking.serviceId?.price;
                    return (
                      <tr key={booking._id}>
                        <td>
                          <div className="adm-cell-primary">
                            <div>
                              <strong>{booking.serviceId?.title || 'Service booking'}</strong>
                              <small>{booking.serviceId?.category || 'Uncategorized'} · {booking.location}</small>
                            </div>
                          </div>
                        </td>
                        <td>
                          <strong>{booking.customerId?.name || 'Customer'}</strong>
                          <small style={{ display: 'block', color: '#6b7893' }}>{booking.customerId?.email || ''}</small>
                        </td>
                        <td>{booking.providerId?.userId?.name || 'Provider'}</td>
                        <td>
                          {formatDate(booking.preferredDate)}
                          <small style={{ display: 'block', color: '#6b7893' }}>{booking.preferredTime || ''}</small>
                        </td>
                        <td><strong>{amount !== undefined ? formatINR(amount) : 'On request'}</strong></td>
                        <td><AdminStatusBadge status={booking.paymentStatus === 'paid' ? 'paid' : booking.paymentStatus === 'refunded' ? 'refunded' : 'pending'} label={booking.paymentStatus || 'unpaid'} /></td>
                        <td><AdminStatusBadge status={booking.status} /></td>
                        <td className="is-right">
                          <button type="button" className="adm-btn adm-btn-soft" onClick={() => setDetail(booking)}>
                            <Eye size={14} /> View
                          </button>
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

      <AdminModal
        open={Boolean(detail)}
        title={detail?.serviceId?.title || 'Booking details'}
        wide
        onClose={() => setDetail(null)}
        footer={<button type="button" className="adm-btn adm-btn-primary" onClick={() => setDetail(null)}>Close</button>}
      >
        {detail && (
          <>
            <div className="adm-detail-grid">
              <div className="adm-detail-item"><small>Booking Status</small><AdminStatusBadge status={detail.status} /></div>
              <div className="adm-detail-item"><small>Payment Status</small><AdminStatusBadge status={detail.paymentStatus === 'paid' ? 'paid' : 'pending'} label={detail.paymentStatus || 'unpaid'} /></div>
              <div className="adm-detail-item"><small>Customer</small><span>{detail.customerId?.name || '—'} ({detail.customerId?.email || '—'})</span></div>
              <div className="adm-detail-item"><small>Provider</small><span>{detail.providerId?.userId?.name || '—'}</span></div>
              <div className="adm-detail-item"><small>Location</small><span>{detail.location}</span></div>
              <div className="adm-detail-item"><small>Scheduled</small><span>{formatDate(detail.preferredDate)} · {detail.preferredTime}</span></div>
              <div className="adm-detail-item"><small>Service Price</small><strong>{detail.serviceId?.price !== undefined ? formatINR(detail.serviceId.price) : '—'}</strong></div>
              <div className="adm-detail-item"><small>Quotation</small><strong>{detail.quotationId?.amount !== undefined ? formatINR(detail.quotationId.amount) : 'None'}</strong></div>
            </div>
            <div className="adm-detail-item">
              <small>Description</small>
              <span>{detail.description}</span>
            </div>
            {detail.cancellationReason && (
              <div className="adm-detail-item" style={{ background: '#fff1f2', borderColor: '#fecdd3' }}>
                <small style={{ color: '#be123c' }}>Cancellation Reason</small>
                <span style={{ color: '#9f1239' }}>{detail.cancellationReason}</span>
              </div>
            )}
            {detail.statusHistory?.length > 0 && (
              <div className="adm-detail-item">
                <small>Status History</small>
                <div style={{ display: 'grid', gap: 6, marginTop: 6 }}>
                  {detail.statusHistory.map((entry, idx) => (
                    <div key={`${entry.status}-${idx}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                      <AdminStatusBadge status={entry.status} />
                      <span style={{ color: '#6b7893' }}>{formatDateTime(entry.changedAt)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </AdminModal>
    </div>
  );
}
