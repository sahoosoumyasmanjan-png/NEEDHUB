import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CheckCircle2, CreditCard, Eye, IndianRupee, RefreshCw, Search } from 'lucide-react';
import api from '../../api';
import {
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminStatCard,
  AdminStatusBadge,
  formatDate,
  formatDateTime,
  formatINR,
} from '../../components/admin/AdminUI';

const PAGE_SIZE = 20;

export default function AdminPaymentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const appliedSearch = searchParams.get('search') || '';

  const [searchInput, setSearchInput] = useState(appliedSearch);
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);

  const [summary, setSummary] = useState({ totalPayments: 0, paidPayments: 0, totalRevenue: 0 });
  const [payments, setPayments] = useState([]);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchPayments = useCallback(async (params) => {
    try {
      const [payRes, dashRes] = await Promise.all([
        api.get('/admin/payments', {
          params: {
            page: params.page,
            limit: PAGE_SIZE,
            ...(params.search ? { search: params.search } : {}),
            ...(params.status ? { status: params.status } : {}),
            ...(params.from ? { from: params.from } : {}),
            ...(params.to ? { to: params.to } : {}),
          },
        }),
        api.get('/admin/dashboard'),
      ]);
      const pData = payRes.data.data || {};
      const total = pData.total || 0;
      setPayments(pData.payments || []);
      setMeta({ total, totalPages: pData.totalPages || Math.max(1, Math.ceil(total / PAGE_SIZE)) });
      setSummary({
        totalPayments: dashRes.data.data?.totalPayments || 0,
        paidPayments: dashRes.data.data?.paidPayments || 0,
        totalRevenue: dashRes.data.data?.totalRevenue || 0,
      });
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load payment records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchPayments({ page, search: appliedSearch, status, from, to });
  }, [fetchPayments, page, appliedSearch, status, from, to]);

  const applySearch = (event) => {
    event.preventDefault();
    const term = searchInput.trim();
    setLoading(true);
    setPage(1);
    setSearchParams(term ? { search: term } : {});
  };

  const resetFilters = () => {
    setLoading(true);
    setSearchInput('');
    setStatus('');
    setFrom('');
    setTo('');
    setPage(1);
    setSearchParams({});
  };

  const openDetail = async (id) => {
    setDetailLoading(true);
    setDetail({ _id: id });
    try {
      const { data } = await api.get(`/admin/payments/${id}`);
      setDetail(data.data);
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to load payment details');
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        kicker="Financial Management"
        title="Payments"
        subtitle="Monitor transactions, invoices, platform fees, and revenue across NEEDHUB."
        actions={(
          <button
            type="button"
            className="adm-btn adm-btn-soft"
            onClick={() => { setLoading(true); fetchPayments({ page, search: appliedSearch, status, from, to }); }}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        )}
      />

      <section className="adm-stats-grid">
        <AdminStatCard label="Total Revenue" value={formatINR(summary.totalRevenue)} hint="Sum of paid transactions" icon={IndianRupee} accent="green" />
        <AdminStatCard label="Paid Transactions" value={summary.paidPayments} hint="Successfully settled" icon={CheckCircle2} accent="blue" />
        <AdminStatCard label="Total Transactions" value={summary.totalPayments} hint="All payment records" icon={CreditCard} accent="purple" />
      </section>

      <section className="adm-card">
        <form className="adm-toolbar" onSubmit={applySearch}>
          <div className="adm-search-box">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search transaction ID or invoice number…"
              aria-label="Search payments"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>
          <select className="adm-select" aria-label="Filter by payment status" value={status} onChange={(e) => { setLoading(true); setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="paid">Paid</option>
            <option value="pending">Pending</option>
            <option value="failed">Failed</option>
            <option value="refunded">Refunded</option>
          </select>
          <input type="date" className="adm-input" aria-label="From date" value={from} onChange={(e) => { setLoading(true); setFrom(e.target.value); setPage(1); }} />
          <input type="date" className="adm-input" aria-label="To date" value={to} onChange={(e) => { setLoading(true); setTo(e.target.value); setPage(1); }} />
          <button type="submit" className="adm-btn adm-btn-primary">Search</button>
          {(appliedSearch || status || from || to) && (
            <button type="button" className="adm-btn adm-btn-soft" onClick={resetFilters}>Reset</button>
          )}
        </form>

        {loading ? (
          <AdminLoadingState message="Loading payments…" />
        ) : error ? (
          <AdminErrorState message={error} onRetry={() => { setLoading(true); fetchPayments({ page, search: appliedSearch, status, from, to }); }} />
        ) : !payments.length ? (
          <AdminEmptyState icon={CreditCard} title="No payment records" message="No transactions match your current filters." />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Transaction / Invoice</th>
                    <th>Customer</th>
                    <th>Service</th>
                    <th>Method</th>
                    <th>Date</th>
                    <th>Amount</th>
                    <th>Status</th>
                    <th className="is-right">Details</th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map((payment) => (
                    <tr key={payment._id}>
                      <td>
                        <strong style={{ fontFamily: 'monospace', fontSize: 12.5 }}>{payment.transactionId || '—'}</strong>
                        <small style={{ display: 'block', color: '#6b7893' }}>{payment.invoiceNumber || ''}</small>
                      </td>
                      <td>
                        <strong>{payment.customerId?.name || 'Customer'}</strong>
                        <small style={{ display: 'block', color: '#6b7893' }}>{payment.customerId?.email || ''}</small>
                      </td>
                      <td>{payment.serviceId?.title || 'Service'}</td>
                      <td style={{ textTransform: 'uppercase', fontSize: 12, color: '#465576', fontWeight: 600 }}>{payment.method || '—'}</td>
                      <td>{formatDate(payment.paidAt || payment.createdAt)}</td>
                      <td><strong>{formatINR(payment.totalAmount)}</strong></td>
                      <td><AdminStatusBadge status={payment.status} /></td>
                      <td className="is-right">
                        <button type="button" className="adm-btn adm-btn-soft" onClick={() => openDetail(payment._id)}>
                          <Eye size={14} /> View
                        </button>
                      </td>
                    </tr>
                  ))}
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
        title={detail?.invoiceNumber ? `Invoice ${detail.invoiceNumber}` : 'Transaction Details'}
        wide
        onClose={() => setDetail(null)}
        footer={<button type="button" className="adm-btn adm-btn-primary" onClick={() => setDetail(null)}>Close</button>}
      >
        {detailLoading ? (
          <AdminLoadingState message="Fetching transaction details…" />
        ) : detail && (
          <div className="adm-detail-grid">
            <div className="adm-detail-item"><small>Transaction ID</small><span style={{ fontFamily: 'monospace' }}>{detail.transactionId || '—'}</span></div>
            <div className="adm-detail-item"><small>Status</small><AdminStatusBadge status={detail.status} /></div>
            <div className="adm-detail-item"><small>Customer</small><span>{detail.customerId?.name || '—'} ({detail.customerId?.email || '—'})</span></div>
            <div className="adm-detail-item"><small>Provider</small><span>{detail.providerId?.userId?.name || '—'}</span></div>
            <div className="adm-detail-item"><small>Service</small><span>{detail.serviceId?.title || '—'}</span></div>
            <div className="adm-detail-item"><small>Method</small><span style={{ textTransform: 'uppercase' }}>{detail.method || '—'} {detail.methodDetail ? `(${detail.methodDetail})` : ''}</span></div>
            <div className="adm-detail-item"><small>Service Charge</small><strong>{formatINR(detail.serviceCharge)}</strong></div>
            <div className="adm-detail-item"><small>Platform Fee</small><strong>{formatINR(detail.platformFee)}</strong></div>
            <div className="adm-detail-item"><small>Total Amount</small><strong>{formatINR(detail.totalAmount)}</strong></div>
            <div className="adm-detail-item"><small>Paid At</small><span>{formatDateTime(detail.paidAt)}</span></div>
            <div className="adm-detail-item"><small>Razorpay Order ID</small><span style={{ fontFamily: 'monospace', fontSize: 12 }}>{detail.razorpayOrderId || '—'}</span></div>
            <div className="adm-detail-item"><small>Razorpay Payment ID</small><span style={{ fontFamily: 'monospace', fontSize: 12 }}>{detail.razorpayPaymentId || '—'}</span></div>
            {detail.failureReason && (
              <div className="adm-detail-item" style={{ gridColumn: '1 / -1', background: '#fff1f2', borderColor: '#fecdd3' }}>
                <small style={{ color: '#be123c' }}>Failure Reason</small>
                <span style={{ color: '#9f1239' }}>{detail.failureReason}</span>
              </div>
            )}
          </div>
        )}
      </AdminModal>
    </div>
  );
}
