import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { RefreshCw, Search, Star, Trash2 } from 'lucide-react';
import api from '../../api';
import {
  AdminConfirmDialog,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminPageHeader,
  AdminPagination,
  AdminStatCard,
  formatDate,
} from '../../components/admin/AdminUI';

const PAGE_SIZE = 15;

export default function AdminReviewsPage() {
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [ratingFilter, setRatingFilter] = useState('');
  const [page, setPage] = useState(1);

  const [reviews, setReviews] = useState([]);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchReviews = useCallback(async (params) => {
    try {
      const { data } = await api.get('/admin/reviews', {
        params: {
          paginate: 'true',
          page: params.page,
          limit: PAGE_SIZE,
          ...(params.search ? { search: params.search } : {}),
          ...(params.rating ? { rating: params.rating } : {}),
        },
      });
      setReviews(data.data?.items || []);
      setMeta({ total: data.data?.total || 0, totalPages: data.data?.totalPages || 1 });
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load reviews.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchReviews({ page, search: appliedSearch, rating: ratingFilter });
  }, [fetchReviews, page, appliedSearch, ratingFilter]);

  const applySearch = (event) => {
    event.preventDefault();
    setLoading(true);
    setAppliedSearch(searchInput.trim());
    setPage(1);
  };

  const resetFilters = () => {
    setLoading(true);
    setSearchInput('');
    setAppliedSearch('');
    setRatingFilter('');
    setPage(1);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/admin/reviews/${deleteTarget._id}`);
      toast.success('Review removed and provider rating recalculated');
      setDeleteTarget(null);
      setLoading(true);
      await fetchReviews({ page, search: appliedSearch, rating: ratingFilter });
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to remove review');
    } finally {
      setDeleting(false);
    }
  };

  const avgOnPage = reviews.length
    ? (reviews.reduce((sum, r) => sum + (Number(r.rating) || 0), 0) / reviews.length).toFixed(1)
    : '0.0';

  return (
    <div>
      <AdminPageHeader
        kicker="Reputation & Quality"
        title="Reviews"
        subtitle="Inspect customer reviews on completed bookings and remove abusive content."
        actions={(
          <button
            type="button"
            className="adm-btn adm-btn-soft"
            onClick={() => { setLoading(true); fetchReviews({ page, search: appliedSearch, rating: ratingFilter }); }}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        )}
      />

      <section className="adm-stats-grid">
        <AdminStatCard label="Matching Reviews" value={meta.total} hint="Filtered MongoDB records" icon={Star} accent="amber" />
        <AdminStatCard label="Page Average Rating" value={`${avgOnPage} / 5`} hint={`Based on ${reviews.length} visible review${reviews.length !== 1 ? 's' : ''}`} icon={Star} accent="green" />
      </section>

      <section className="adm-card">
        <form className="adm-toolbar" onSubmit={applySearch}>
          <div className="adm-search-box">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search comment, customer, or provider…"
              aria-label="Search reviews"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>
          <select
            className="adm-select"
            aria-label="Filter by rating"
            value={ratingFilter}
            onChange={(event) => { setLoading(true); setRatingFilter(event.target.value); setPage(1); }}
          >
            <option value="">All ratings</option>
            <option value="5">5 stars</option>
            <option value="4">4 stars</option>
            <option value="3">3 stars</option>
            <option value="2">2 stars</option>
            <option value="1">1 star</option>
          </select>
          <button type="submit" className="adm-btn adm-btn-primary">Search</button>
          {(appliedSearch || ratingFilter) && (
            <button type="button" className="adm-btn adm-btn-soft" onClick={resetFilters}>Reset</button>
          )}
        </form>

        {loading ? (
          <AdminLoadingState message="Loading reviews…" />
        ) : error ? (
          <AdminErrorState message={error} onRetry={() => { setLoading(true); fetchReviews({ page, search: appliedSearch, rating: ratingFilter }); }} />
        ) : !reviews.length ? (
          <AdminEmptyState icon={Star} title="No reviews found" message="No customer reviews match your current filters." />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Customer</th>
                    <th>Provider</th>
                    <th>Rating</th>
                    <th>Comment</th>
                    <th>Date</th>
                    <th className="is-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reviews.map((review) => (
                    <tr key={review._id}>
                      <td>
                        <strong>{review.customerId?.name || 'Customer'}</strong>
                        <small style={{ display: 'block', color: '#6b7893' }}>{review.customerId?.email || ''}</small>
                      </td>
                      <td>
                        <strong>{review.providerId?.userId?.name || 'Provider'}</strong>
                        <small style={{ display: 'block', color: '#6b7893' }}>{review.providerId?.city || ''}</small>
                      </td>
                      <td>
                        <span style={{ color: '#d98218', fontWeight: 800, whiteSpace: 'nowrap' }} aria-label={`${review.rating} out of 5 stars`}>
                          {'★'.repeat(review.rating)}
                          <span style={{ color: '#d7dfef' }}>{'★'.repeat(Math.max(0, 5 - review.rating))}</span>
                        </span>
                      </td>
                      <td style={{ maxWidth: 360 }}>{review.comment}</td>
                      <td>{formatDate(review.createdAt)}</td>
                      <td className="is-right">
                        <button type="button" className="adm-btn adm-btn-danger" onClick={() => setDeleteTarget(review)}>
                          <Trash2 size={14} /> Remove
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

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove customer review?"
        message={`This permanently removes the review from ${deleteTarget?.customerId?.name || 'this customer'} and automatically recalculates the provider's rating.`}
        confirmLabel="Remove Review"
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
