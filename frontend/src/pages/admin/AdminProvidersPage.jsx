import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CheckCircle2, Eye, FileText, RefreshCw, Search, ShieldCheck, XCircle } from 'lucide-react';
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
} from '../../components/admin/AdminUI';

const PAGE_SIZE = 15;
const statusTabs = ['Pending', 'Verified', 'Rejected', 'not_submitted', 'All'];

export default function AdminProvidersPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const rawStatus = searchParams.get('status') || 'Pending';
  const statusFilter = statusTabs.includes(rawStatus) ? rawStatus : 'Pending';
  const appliedSearch = searchParams.get('search') || '';

  const [searchInput, setSearchInput] = useState(appliedSearch);
  const [page, setPage] = useState(1);

  const [providers, setProviders] = useState([]);
  const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [detailProvider, setDetailProvider] = useState(null);
  const [docLinks, setDocLinks] = useState({});
  const [docLoadingId, setDocLoadingId] = useState('');
  const [actionModal, setActionModal] = useState(null); // { type: 'approve' | 'reject', provider }
  const [acting, setActing] = useState(false);

  const fetchProviders = useCallback(async (params) => {
    try {
      const { data } = await api.get('/admin/providers', {
        params: {
          page: params.page,
          limit: PAGE_SIZE,
          status: params.status,
          ...(params.search ? { search: params.search } : {}),
        },
      });
      setProviders(data.data?.items || []);
      setMeta({ total: data.data?.total || 0, totalPages: data.data?.totalPages || 1 });
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load providers.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProviders({ page, status: statusFilter, search: appliedSearch });
  }, [fetchProviders, page, statusFilter, appliedSearch]);

  const selectTab = (tab) => {
    setLoading(true);
    setPage(1);
    const next = { status: tab };
    if (appliedSearch) next.search = appliedSearch;
    setSearchParams(next);
  };

  const applySearch = (event) => {
    event.preventDefault();
    const term = searchInput.trim();
    setLoading(true);
    setPage(1);
    const next = { status: statusFilter };
    if (term) next.search = term;
    setSearchParams(next);
  };

  const loadDocuments = async (providerId) => {
    setDocLoadingId(providerId);
    try {
      const { data } = await api.get(`/admin/providers/${providerId}/documents`);
      const docs = data.data || [];
      setDocLinks((current) => ({ ...current, [providerId]: docs }));
      if (!docs.length) toast.error('No private verification documents uploaded yet.');
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to load verification documents');
    } finally {
      setDocLoadingId('');
    }
  };

  const handleAction = async (reason) => {
    if (!actionModal) return;
    const { type, provider } = actionModal;
    setActing(true);
    try {
      const endpoint = `/admin/providers/${provider._id}/${type === 'approve' ? 'verify' : 'reject'}`;
      await api.patch(endpoint, type === 'approve' ? {} : { reason });
      toast.success(type === 'approve' ? 'Provider verified and approved' : 'Provider verification rejected');
      setActionModal(null);
      setDetailProvider(null);
      setLoading(true);
      await fetchProviders({ page, status: statusFilter, search: appliedSearch });
      window.dispatchEvent(new Event('needhub:admin-counts-refresh'));
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Action failed');
    } finally {
      setActing(false);
    }
  };

  return (
    <div>
      <AdminPageHeader
        kicker="Provider Verification"
        title="Providers"
        subtitle="Inspect profile completion, review private verification documents, and approve or reject providers."
        actions={(
          <button
            type="button"
            className="adm-btn adm-btn-soft"
            onClick={() => { setLoading(true); fetchProviders({ page, status: statusFilter, search: appliedSearch }); }}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        )}
      />

      <div className="adm-tabs" role="tablist" aria-label="Filter providers by verification status">
        {statusTabs.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            aria-selected={statusFilter === tab}
            className={`adm-tab${statusFilter === tab ? ' is-active' : ''}`}
            onClick={() => selectTab(tab)}
          >
            {tab === 'not_submitted' ? 'Not Submitted' : tab}
          </button>
        ))}
      </div>

      <section className="adm-card">
        <form className="adm-toolbar" onSubmit={applySearch}>
          <div className="adm-search-box">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search provider name, email, city, or category…"
              aria-label="Search providers"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
            />
          </div>
          <button type="submit" className="adm-btn adm-btn-primary">Search</button>
          {appliedSearch && (
            <button
              type="button"
              className="adm-btn adm-btn-soft"
              onClick={() => {
                setLoading(true);
                setSearchInput('');
                setPage(1);
                setSearchParams({ status: statusFilter });
              }}
            >
              Reset
            </button>
          )}
        </form>

        {loading ? (
          <AdminLoadingState message="Loading providers…" />
        ) : error ? (
          <AdminErrorState message={error} onRetry={() => { setLoading(true); fetchProviders({ page, status: statusFilter, search: appliedSearch }); }} />
        ) : !providers.length ? (
          <AdminEmptyState
            icon={ShieldCheck}
            title="No providers found"
            message={statusFilter === 'Pending'
              ? 'There are no providers currently waiting for verification review.'
              : 'No providers match your current tab and search criteria.'}
          />
        ) : (
          <>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th>City / District</th>
                    <th>Categories</th>
                    <th>Profile</th>
                    <th>Documents</th>
                    <th>Status</th>
                    <th className="is-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {providers.map((item) => (
                    <tr key={item._id}>
                      <td>
                        <div className="adm-cell-primary">
                          <span className="adm-avatar">
                            {item.userId?.profileImage ? <img src={item.userId.profileImage} alt="" /> : (item.userId?.name?.[0] || 'P').toUpperCase()}
                          </span>
                          <div>
                            <strong>{item.userId?.name || 'Unnamed provider'}</strong>
                            <small>{item.userId?.email || 'No email'}</small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong>{item.city || '—'}</strong>
                        <small style={{ display: 'block', color: '#6b7893' }}>{item.district || ''}</small>
                      </td>
                      <td>{(item.categories || []).join(', ') || '—'}</td>
                      <td>
                        <div className="adm-progress">
                          <div className="adm-progress-bar">
                            <span style={{ width: `${item.completionPercentage || 0}%` }} />
                          </div>
                          <span>{item.completionPercentage || 0}%</span>
                        </div>
                      </td>
                      <td>
                        <small style={{ display: 'block', color: '#465576', fontWeight: 600 }}>
                          Aadhaar: {item.verificationChecks?.aadhaar || 'Not submitted'}
                        </small>
                        <small style={{ display: 'block', color: '#6b7893' }}>
                          PAN: {item.verificationChecks?.pan || 'Not submitted'}
                        </small>
                      </td>
                      <td>
                        <AdminStatusBadge status={item.verificationStatus} />
                        {item.userId && !item.userId.isActive && (
                          <div style={{ marginTop: 4 }}><AdminStatusBadge status="suspended" label="User suspended" /></div>
                        )}
                      </td>
                      <td className="is-right">
                        <div className="adm-cell-actions">
                          <button type="button" className="adm-btn adm-btn-soft" onClick={() => setDetailProvider(item)}>
                            <Eye size={14} /> Inspect
                          </button>
                          {item.verificationStatus === 'Pending' && (
                            <>
                              <button
                                type="button"
                                className="adm-btn adm-btn-success"
                                onClick={() => setActionModal({ type: 'approve', provider: item })}
                              >
                                <CheckCircle2 size={14} /> Approve
                              </button>
                              <button
                                type="button"
                                className="adm-btn adm-btn-danger"
                                onClick={() => setActionModal({ type: 'reject', provider: item })}
                              >
                                <XCircle size={14} /> Reject
                              </button>
                            </>
                          )}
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
        open={Boolean(detailProvider)}
        title={detailProvider ? `Provider: ${detailProvider.userId?.name || 'Details'}` : 'Provider Details'}
        wide
        onClose={() => setDetailProvider(null)}
        footer={detailProvider?.verificationStatus === 'Pending' ? (
          <>
            <button type="button" className="adm-btn adm-btn-danger" onClick={() => setActionModal({ type: 'reject', provider: detailProvider })}>
              <XCircle size={14} /> Reject
            </button>
            <button type="button" className="adm-btn adm-btn-success" onClick={() => setActionModal({ type: 'approve', provider: detailProvider })}>
              <CheckCircle2 size={14} /> Approve Provider
            </button>
          </>
        ) : (
          <button type="button" className="adm-btn adm-btn-soft" onClick={() => setDetailProvider(null)}>Close</button>
        )}
      >
        {detailProvider && (
          <>
            <div className="adm-detail-grid">
              <div className="adm-detail-item"><small>Email</small><span>{detailProvider.userId?.email || '—'}</span></div>
              <div className="adm-detail-item"><small>Verification Status</small><AdminStatusBadge status={detailProvider.verificationStatus} /></div>
              <div className="adm-detail-item"><small>Location</small><span>{detailProvider.city || '—'}{detailProvider.district ? `, ${detailProvider.district}` : ''}</span></div>
              <div className="adm-detail-item"><small>Availability</small><span>{detailProvider.availability || 'Unconfirmed'}</span></div>
              <div className="adm-detail-item"><small>Categories</small><span>{(detailProvider.categories || []).join(', ') || '—'}</span></div>
              <div className="adm-detail-item"><small>Subcategory</small><span>{detailProvider.subcategory || '—'}</span></div>
              <div className="adm-detail-item"><small>Experience</small><span>{detailProvider.experience !== null && detailProvider.experience !== undefined ? `${detailProvider.experience} yrs` : '—'}</span></div>
              <div className="adm-detail-item"><small>Service Radius</small><span>{detailProvider.serviceRadius ? `${detailProvider.serviceRadius} km` : '—'}</span></div>
              <div className="adm-detail-item"><small>Rating</small><span>{detailProvider.rating || 0} / 5 ({detailProvider.totalReviews || 0} reviews)</span></div>
              <div className="adm-detail-item"><small>Profile Completion</small><strong>{detailProvider.completionPercentage || 0}%</strong></div>
              <div className="adm-detail-item"><small>Joined</small><span>{formatDate(detailProvider.createdAt)}</span></div>
              <div className="adm-detail-item"><small>Discoverable</small><span>{detailProvider.isDiscoverable ? 'Yes (Public)' : 'No (Hidden)'}</span></div>
            </div>

            {detailProvider.missingSections?.length > 0 && (
              <div className="adm-detail-item" style={{ background: '#fff7ed', borderColor: '#fed7aa' }}>
                <small style={{ color: '#c2410c' }}>Missing Profile Sections</small>
                <span style={{ color: '#9a3412' }}>{detailProvider.missingSections.join(', ')}</span>
              </div>
            )}

            {detailProvider.verificationRejectionReason && (
              <div className="adm-detail-item" style={{ background: '#fff1f2', borderColor: '#fecdd3' }}>
                <small style={{ color: '#be123c' }}>Rejection Reason</small>
                <span style={{ color: '#9f1239' }}>{detailProvider.verificationRejectionReason}</span>
              </div>
            )}

            <div className="adm-detail-item">
              <small>Private Verification Documents (Signed Time-Limited Links)</small>
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="adm-btn adm-btn-soft"
                  disabled={docLoadingId === detailProvider._id}
                  onClick={() => loadDocuments(detailProvider._id)}
                >
                  <FileText size={14} />
                  {docLoadingId === detailProvider._id ? 'Generating signed links…' : 'Load Private Documents'}
                </button>
              </div>
              {docLinks[detailProvider._id] && (
                <div className="adm-doc-links">
                  {docLinks[detailProvider._id].length ? docLinks[detailProvider._id].map((doc, idx) => (
                    <a
                      key={`${doc.verificationType}-${idx}`}
                      href={doc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="adm-doc-link"
                    >
                      <FileText size={13} /> Open {doc.verificationType.toUpperCase()} ({idx + 1})
                    </a>
                  )) : (
                    <small style={{ color: '#6b7893' }}>No documents uploaded by this provider.</small>
                  )}
                </div>
              )}
            </div>
          </>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(actionModal)}
        title={actionModal?.type === 'approve' ? 'Approve provider verification?' : 'Reject provider verification?'}
        message={actionModal?.type === 'approve'
          ? `Approving ${actionModal?.provider?.userId?.name || 'this provider'} will mark their profile as Verified and allow them to publish services publicly.`
          : `Provide a clear reason for rejecting ${actionModal?.provider?.userId?.name || 'this provider'}. The provider will see this message so they can resubmit.`}
        confirmLabel={actionModal?.type === 'approve' ? 'Approve Provider' : 'Reject Provider'}
        variant={actionModal?.type === 'approve' ? 'primary' : 'danger'}
        inputLabel={actionModal?.type === 'reject' ? 'Rejection reason (required)' : undefined}
        inputPlaceholder="e.g., Aadhaar image is blurry. Please upload a clearer scan."
        inputRequired={actionModal?.type === 'reject'}
        minInputLength={actionModal?.type === 'reject' ? 3 : 0}
        loading={acting}
        onConfirm={handleAction}
        onCancel={() => setActionModal(null)}
      />
    </div>
  );
}
