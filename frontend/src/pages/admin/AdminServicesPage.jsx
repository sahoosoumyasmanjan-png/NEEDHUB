import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Eye, Power, RefreshCw, Search, Wrench } from 'lucide-react';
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

export default function AdminServicesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const appliedSearch = searchParams.get('search') || '';

  const [searchInput, setSearchInput] = useState(appliedSearch);
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [categories, setCategories] = useState([]);
  const [page, setPage] = useState(1);

  const [services, setServices] = useState([]);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [detail, setDetail] = useState(null);
  const [confirmTarget, setConfirmTarget] = useState(null);
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    api.get('/categories/admin/all')
      .then(({ data }) => setCategories(data.data || []))
      .catch(() => {});
  }, []);

  const fetchServices = useCallback(async (params) => {
    try {
      const { data } = await api.get('/admin/services', {
        params: {
          page: params.page,
          limit: PAGE_SIZE,
          ...(params.search ? { search: params.search } : {}),
          ...(params.category ? { category: params.category } : {}),
          ...(params.status ? { status: params.status } : {}),
        },
      });
      setServices(data.data?.items || []);
      setMeta({ total: data.data?.total || 0, totalPages: data.data?.totalPages || 1 });
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load services.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchServices({ page, search: appliedSearch, category, status });
  }, [fetchServices, page, appliedSearch, category, status]);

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
    setStatus('');
    setPage(1);
    setSearchParams({});
  };

  const handleToggle = async () => {
    if (!confirmTarget) return;
    const nextActive = !confirmTarget.isActive;
    setUpdating(true);
    try {
      await api.patch(`/admin/services/${confirmTarget._id}/status`, { isActive: nextActive });
      setServices((items) => items.map((s) => (s._id === confirmTarget._id ? { ...s, isActive: nextActive } : s)));
      toast.success(`Service ${nextActive ? 'published' : 'paused'}`);
      setConfirmTarget(null);
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to update service status');
    } finally {
      setUpdating(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        kicker="Service Moderation"
        title="Services"
        subtitle="Oversee provider-listed services, availability, and marketplace visibility."
        actions={(
          <button
            type="button"
            className="adm-btn adm-btn-soft"
            onClick={() => { setLoading(true); fetchServices({ page, search: appliedSearch, category, status }); }}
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
              placeholder="Search service title, category, or city…"
              aria-label="Search services"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>
          <select className="adm-select" aria-label="Filter by category" value={category} onChange={(e) => { setLoading(true); setCategory(e.target.value); setPage(1); }}>
            <option value="">All categories</option>
            {categories.map((cat) => <option key={cat._id} value={cat.name}>{cat.name}</option>)}
          </select>
          <select className="adm-select" aria-label="Filter by status" value={status} onChange={(e) => { setLoading(true); setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="active">Published</option>
            <option value="inactive">Paused</option>
          </select>
          <button type="submit" className="adm-btn adm-btn-primary">Search</button>
          {(appliedSearch || category || status) && (
            <button type="button" className="adm-btn adm-btn-soft" onClick={resetFilters}>Reset</button>
          )}
        </form>

        {loading ? (
          <AdminLoadingState message="Loading services…" />
        ) : error ? (
          <AdminErrorState message={error} onRetry={() => { setLoading(true); fetchServices({ page, search: appliedSearch, category, status }); }} />
        ) : !services.length ? (
          <AdminEmptyState icon={Wrench} title="No services found" message="No provider services match your current filters." />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Service</th>
                    <th>Provider</th>
                    <th>Location</th>
                    <th>Price</th>
                    <th>Availability</th>
                    <th>Status</th>
                    <th className="is-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((item) => (
                    <tr key={item._id}>
                      <td>
                        <div className="adm-cell-primary">
                          <div>
                            <strong>{item.title}</strong>
                            <small>{item.category}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>{item.providerId?.userId?.name || 'Provider'}</strong>
                        <small style={{ display: 'block', color: '#6b7893' }}>
                          {item.providerId?.verificationStatus || 'Unknown'}
                        </small>
                      </td>
                      <td>{item.location || '—'}</td>
                      <td>
                        <strong>{formatINR(item.price)}</strong>
                        <small style={{ display: 'block', color: '#6b7893' }}>/ {item.priceType}</small>
                      </td>
                      <td><AdminStatusBadge status={item.availability || 'Unconfirmed'} /></td>
                      <td><AdminStatusBadge status={item.isActive ? 'published' : 'paused'} /></td>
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
                            <Power size={14} /> {item.isActive ? 'Pause' : 'Publish'}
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
        title={detail?.title || 'Service details'}
        wide
        onClose={() => setDetail(null)}
        footer={<button type="button" className="adm-btn adm-btn-primary" onClick={() => setDetail(null)}>Close</button>}
      >
        {detail && (
          <>
            <div className="adm-detail-grid">
              <div className="adm-detail-item"><small>Category</small><span>{detail.category}</span></div>
              <div className="adm-detail-item"><small>Price</small><strong>{formatINR(detail.price)} ({detail.priceType})</strong></div>
              <div className="adm-detail-item"><small>Location</small><span>{detail.location || '—'}</span></div>
              <div className="adm-detail-item"><small>Availability</small><AdminStatusBadge status={detail.availability || 'Unconfirmed'} /></div>
              <div className="adm-detail-item"><small>Provider</small><span>{detail.providerId?.userId?.name || 'Provider'} ({detail.providerId?.userId?.email || '—'})</span></div>
              <div className="adm-detail-item"><small>Provider Verification</small><AdminStatusBadge status={detail.providerId?.verificationStatus || 'not_submitted'} /></div>
              <div className="adm-detail-item"><small>Status</small><AdminStatusBadge status={detail.isActive ? 'published' : 'paused'} /></div>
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
        title={confirmTarget?.isActive ? 'Pause this service?' : 'Publish this service?'}
        message={confirmTarget?.isActive
          ? `Pausing "${confirmTarget.title}" will hide it from customers searching services.`
          : `Publishing "${confirmTarget?.title}" will make it eligible for discovery if its provider is verified.`}
        confirmLabel={confirmTarget?.isActive ? 'Pause Service' : 'Publish Service'}
        variant={confirmTarget?.isActive ? 'danger' : 'primary'}
        loading={updating}
        onConfirm={handleToggle}
        onCancel={() => setConfirmTarget(null)}
      />
    </div>
  );
}
