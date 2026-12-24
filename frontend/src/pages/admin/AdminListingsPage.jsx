import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Eye, ExternalLink, Package, Power, RefreshCw, Search } from 'lucide-react';
import api from '../../api';
import {
  AdminConfirmDialog,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminModal,
  AdminPageHeader,
  AdminPagination,
  AdminStatusBadge,
  formatDate,
  formatINR,
} from '../../components/admin/AdminUI';

const PAGE_SIZE = 15;
const listingCategories = [
  'Electronics', 'Furniture', 'Home Appliances', 'Vehicles', 'Books',
  'Fashion', 'Sports Equipment', 'Tools & Equipment', 'Other Items',
];

export default function AdminListingsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const appliedSearch = searchParams.get('search') || '';

  const [searchInput, setSearchInput] = useState(appliedSearch);
  const [category, setCategory] = useState('');
  const [transactionType, setTransactionType] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);

  const [listings, setListings] = useState([]);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [detail, setDetail] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [updating, setUpdating] = useState(false);

  const fetchListings = useCallback(async (params) => {
    try {
      const { data } = await api.get('/admin/listings', {
        params: {
          page: params.page,
          limit: PAGE_SIZE,
          ...(params.search ? { search: params.search } : {}),
          ...(params.category ? { category: params.category } : {}),
          ...(params.transactionType ? { transactionType: params.transactionType } : {}),
          ...(params.status ? { status: params.status } : {}),
        },
      });
      setListings(data.data?.items || []);
      setMeta({ total: data.data?.total || 0, totalPages: data.data?.totalPages || 1 });
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load marketplace listings.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchListings({ page, search: appliedSearch, category, transactionType, status });
  }, [fetchListings, page, appliedSearch, category, transactionType, status]);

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
    setCategory('');
    setTransactionType('');
    setStatus('');
    setPage(1);
    setSearchParams({});
  };

  const handleToggle = async () => {
    if (!confirmTarget) return;
    const nextActive = !confirmTarget.isActive;
    setUpdating(true);
    try {
      await api.patch(`/admin/listings/${confirmTarget._id}/status`, { isActive: nextActive });
      setListings((items) => items.map((item) => (item._id === confirmTarget._id ? { ...item, isActive: nextActive } : item)));
      toast.success(`Listing ${nextActive ? 'activated' : 'deactivated'}`);
      setConfirmTarget(null);
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to update listing status');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        kicker="Marketplace Moderation"
        title="Listings"
        subtitle="Review, filter, and moderate product listings across Odisha."
        actions={(
          <button
            type="button"
            className="adm-btn adm-btn-soft"
            onClick={() => { setLoading(true); fetchListings({ page, search: appliedSearch, category, transactionType, status }); }}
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
              placeholder="Search title, category, or city…"
              aria-label="Search listings"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>
          <select className="adm-select" aria-label="Filter by category" value={category} onChange={(e) => { setLoading(true); setCategory(e.target.value); setPage(1); }}>
            <option value="">All categories</option>
            {listingCategories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
          </select>
          <select className="adm-select" aria-label="Filter by type" value={transactionType} onChange={(e) => { setLoading(true); setTransactionType(e.target.value); setPage(1); }}>
            <option value="">Sell &amp; Rent</option>
            <option value="Sell">Sell</option>
            <option value="Rent">Rent</option>
          </select>
          <select className="adm-select" aria-label="Filter by status" value={status} onChange={(e) => { setLoading(true); setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <button type="submit" className="adm-btn adm-btn-primary">Search</button>
          {(appliedSearch || category || transactionType || status) && (
            <button type="button" className="adm-btn adm-btn-soft" onClick={resetFilters}>Reset</button>
          )}
        </form>

        {loading ? (
          <AdminLoadingState message="Loading listings…" />
        ) : error ? (
          <AdminErrorState message={error} onRetry={() => { setLoading(true); fetchListings({ page, search: appliedSearch, category, transactionType, status }); }} />
        ) : !listings.length ? (
          <AdminEmptyState icon={Package} title="No listings found" message="No marketplace listings match your current filters." />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Listing</th>
                    <th>Owner</th>
                    <th>Type</th>
                    <th>Location</th>
                    <th>Price</th>
                    <th>Status</th>
                    <th className="is-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {listings.map((item) => (
                    <tr key={item._id}>
                      <td>
                        <div className="adm-cell-primary">
                          <div>
                            <strong>{item.title}</strong>
                            <small>{item.category} · {item.condition}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>{item.ownerId?.name || 'User'}</strong>
                        <small style={{ display: 'block', color: '#6b7893' }}>{item.ownerId?.email || ''}</small>
                      </td>
                      <td><AdminStatusBadge status="requested" label={item.transactionType} /></td>
                      <td>{item.location?.city}, {item.location?.district}</td>
                      <td><strong>{formatINR(item.price)}</strong></td>
                      <td>
                        <AdminStatusBadge status={item.isActive ? 'active' : 'inactive'} />
                      </td>
                      <td className="is-right">
                        <div className="adm-cell-actions">
                          <button type="button" className="adm-btn adm-btn-soft" onClick={() => setDetail(item)}>
                            <Eye size={14} /> View
                          </button>
                          <button
                            type="button"
                            className={`adm-btn ${item.isActive ? 'adm-btn-danger' : 'adm-btn-success'}`}
                            onClick={() => setConfirmTarget(item)}
                          >
                            <Power size={14} /> {item.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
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
        title={detail?.title || 'Listing details'}
        wide
        onClose={() => setDetail(null)}
        footer={(
          <>
            {detail?.isActive && (
              <Link to={`/listings/${detail._id}`} className="adm-btn adm-btn-soft">
                <ExternalLink size={14} /> Open Public Page
              </Link>
            )}
            <button type="button" className="adm-btn adm-btn-primary" onClick={() => setDetail(null)}>Close</button>
          </>
        )}
      >
        {detail && (
          <>
            <div className="adm-detail-grid">
              <div className="adm-detail-item"><small>Category</small><span>{detail.category}</span></div>
              <div className="adm-detail-item"><small>Transaction Type</small><span>{detail.transactionType}</span></div>
              <div className="adm-detail-item"><small>Price</small><strong>{formatINR(detail.price)}</strong></div>
              <div className="adm-detail-item"><small>Condition</small><span>{detail.condition}</span></div>
              <div className="adm-detail-item"><small>Location</small><span>{detail.location?.locality ? `${detail.location.locality}, ` : ''}{detail.location?.city}, {detail.location?.district}, Odisha</span></div>
              <div className="adm-detail-item"><small>Status</small><AdminStatusBadge status={detail.isActive ? 'active' : 'inactive'} /></div>
              <div className="adm-detail-item"><small>Owner</small><span>{detail.ownerId?.name || 'User'} ({detail.ownerId?.email || '—'})</span></div>
              <div className="adm-detail-item"><small>Created</small><span>{formatDate(detail.createdAt)}</span></div>
            </div>
            <div className="adm-detail-item">
              <small>Description</small>
              <span style={{ whiteSpace: 'pre-wrap' }}>{detail.description}</span>
            </div>
          </>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(confirmTarget)}
        title={confirmTarget?.isActive ? 'Deactivate listing?' : 'Activate listing?'}
        message={confirmTarget?.isActive
          ? `Deactivating "${confirmTarget.title}" will hide it from the public marketplace until reactivated.`
          : `Activating "${confirmTarget?.title}" will make it visible again on the public marketplace.`}
        confirmLabel={confirmTarget?.isActive ? 'Deactivate' : 'Activate'}
        variant={confirmTarget?.isActive ? 'danger' : 'primary'}
        loading={updating}
        onConfirm={handleToggle}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
