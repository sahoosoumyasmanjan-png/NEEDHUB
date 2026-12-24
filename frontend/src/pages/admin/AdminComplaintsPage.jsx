import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CheckCircle2, Eye, Mail, MessageSquareWarning, RefreshCw, Search, Star, XCircle } from 'lucide-react';
import api from '../../api';
import {
  AdminConfirmDialog,
  AdminEmptyState,
  AdminErrorState,
  AdminLoadingState,
  AdminModal,
  AdminPageHeader,
  AdminStatusBadge,
  formatDate,
} from '../../components/admin/AdminUI';

const complaintStatuses = ['Open', 'In Review', 'Resolved', 'Rejected'];
const contactStatuses = ['New', 'Reviewed', 'Resolved'];

export default function AdminComplaintsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = ['complaints', 'feedback', 'contact'].includes(searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'complaints';

  const [complaints, setComplaints] = useState([]);
  const [feedback, setFeedback] = useState([]);
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [editingComplaint, setEditingComplaint] = useState(null);
  const [complaintForm, setComplaintForm] = useState({ status: 'Open', adminNotes: '' });
  const [savingComplaint, setSavingComplaint] = useState(false);

  const [feedbackAction, setFeedbackAction] = useState(null); // { item, status }
  const [actingFeedback, setActingFeedback] = useState(false);

  const [selectedMessage, setSelectedMessage] = useState(null);

  const loadAll = useCallback(async () => {
    try {
      const [compRes, fbRes, msgRes] = await Promise.all([
        api.get('/admin/complaints'),
        api.get('/feedback/admin/pending'),
        api.get('/contact/admin'),
      ]);
      setComplaints(compRes.data.data || []);
      setFeedback(fbRes.data.data || []);
      setMessages(msgRes.data.data || []);
      setError('');
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Unable to load support queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const switchTab = (tab) => {
    setSearch('');
    setStatusFilter('');
    setSearchParams(tab === 'complaints' ? {} : { tab });
  };

  const openComplaintModal = (item) => {
    setEditingComplaint(item);
    setComplaintForm({ status: item.status || 'Open', adminNotes: item.adminNotes || '' });
  };

  const saveComplaint = async (event) => {
    event.preventDefault();
    if (!editingComplaint) return;
    setSavingComplaint(true);
    try {
      const { data } = await api.patch(`/admin/complaints/${editingComplaint._id}`, {
        status: complaintForm.status,
        adminNotes: complaintForm.adminNotes,
      });
      setComplaints((items) => items.map((c) => (c._id === editingComplaint._id ? { ...c, status: data.data.status, adminNotes: data.data.adminNotes } : c)));
      toast.success('Complaint updated');
      setEditingComplaint(null);
      window.dispatchEvent(new Event('needhub:admin-counts-refresh'));
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to update complaint');
    } finally {
      setSavingComplaint(false);
    }
  };

  const handleFeedbackDecision = async () => {
    if (!feedbackAction) return;
    setActingFeedback(true);
    try {
      await api.patch(`/feedback/admin/${feedbackAction.item._id}/status`, { status: feedbackAction.status });
      setFeedback((items) => items.filter((f) => f._id !== feedbackAction.item._id));
      toast.success(`Feedback ${feedbackAction.status.toLowerCase()}`);
      setFeedbackAction(null);
      window.dispatchEvent(new Event('needhub:admin-counts-refresh'));
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to update feedback status');
    } finally {
      setActingFeedback(false);
    }
  };

  const updateMessageStatus = async (item, nextStatus) => {
    try {
      await api.patch(`/admin/contact/${item._id}/status`, { status: nextStatus });
      setMessages((items) => items.map((m) => (m._id === item._id ? { ...m, status: nextStatus } : m)));
      if (selectedMessage?._id === item._id) setSelectedMessage({ ...item, status: nextStatus });
      toast.success(`Enquiry marked as ${nextStatus}`);
      window.dispatchEvent(new Event('needhub:admin-counts-refresh'));
    } catch (requestError) {
      toast.error(requestError.response?.data?.message || 'Unable to update enquiry status');
    }
  };

  const filteredComplaints = complaints.filter((item) => {
    const matchesStatus = !statusFilter || item.status === statusFilter;
    const matchesSearch = !search.trim()
      || `${item.subject} ${item.description} ${item.customerId?.name || ''}`.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const filteredMessages = messages.filter((item) => {
    const matchesStatus = !statusFilter || item.status === statusFilter;
    const matchesSearch = !search.trim()
      || `${item.name} ${item.email} ${item.subject} ${item.message}`.toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <div>
      <AdminPageHeader
        kicker="Support & Moderation"
        title="Complaints & Support"
        subtitle="Resolve customer complaints, moderate platform feedback, and respond to visitor enquiries."
        actions={(
          <button
            type="button"
            className="adm-btn adm-btn-soft"
            onClick={() => { setLoading(true); loadAll(); window.dispatchEvent(new Event('needhub:admin-counts-refresh')); }}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        )}
      />

      <div className="adm-tabs" role="tablist" aria-label="Support queues">
        <button type="button" role="tab" aria-selected={activeTab === 'complaints'} className={`adm-tab${activeTab === 'complaints' ? ' is-active' : ''}`} onClick={() => switchTab('complaints')}>
          <MessageSquareWarning size={15} /> Complaints <span className="adm-tab-count">{complaints.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={activeTab === 'feedback'} className={`adm-tab${activeTab === 'feedback' ? ' is-active' : ''}`} onClick={() => switchTab('feedback')}>
          <Star size={15} /> Feedback Moderation <span className="adm-tab-count">{feedback.length}</span>
        </button>
        <button type="button" role="tab" aria-selected={activeTab === 'contact'} className={`adm-tab${activeTab === 'contact' ? ' is-active' : ''}`} onClick={() => switchTab('contact')}>
          <Mail size={15} /> Contact Enquiries <span className="adm-tab-count">{messages.length}</span>
        </button>
      </div>

      {loading ? (
        <section className="adm-card"><AdminLoadingState message="Loading support queues…" /></section>
      ) : error ? (
        <section className="adm-card"><AdminErrorState message={error} onRetry={() => { setLoading(true); loadAll(); }} /></section>
      ) : activeTab === 'complaints' ? (
        <section className="adm-card">
          <div className="adm-toolbar">
            <div className="adm-search-box">
              <Search size={16} aria-hidden="true" />
              <input type="search" placeholder="Search complaints…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="adm-select" aria-label="Filter complaint status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              {complaintStatuses.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>
          {!filteredComplaints.length ? (
            <AdminEmptyState icon={MessageSquareWarning} title="No complaints found" message="No customer complaints match your current filter." />
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Subject</th>
                    <th>Customer</th>
                    <th>Notes</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th className="is-right">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredComplaints.map((item) => (
                    <tr key={item._id}>
                      <td style={{ maxWidth: 320 }}>
                        <strong>{item.subject}</strong>
                        <small style={{ display: 'block', color: '#6b7893', marginTop: 2 }}>{item.description}</small>
                      </td>
                      <td>
                        <strong>{item.customerId?.name || 'Customer'}</strong>
                        <small style={{ display: 'block', color: '#6b7893' }}>{item.customerId?.email || ''}</small>
                      </td>
                      <td style={{ maxWidth: 200, color: '#5c6a87', fontSize: 12.5 }}>{item.adminNotes || '—'}</td>
                      <td>{formatDate(item.createdAt)}</td>
                      <td><AdminStatusBadge status={item.status} /></td>
                      <td className="is-right">
                        <button type="button" className="adm-btn adm-btn-soft" onClick={() => openComplaintModal(item)}>
                          Manage
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : activeTab === 'feedback' ? (
        <section className="adm-card">
          <div className="adm-card-header">
            <div>
              <h2>Pending Feedback Moderation</h2>
              <span>Approve to publish on the public feedback page, or reject</span>
            </div>
          </div>
          {!feedback.length ? (
            <AdminEmptyState icon={Star} title="No pending feedback" message="All submitted user feedback has been reviewed." />
          ) : (
            <div>
              {feedback.map((item) => (
                <div className="adm-list-row" key={item._id}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <strong>
                      {item.userId?.name || 'Member'} · <span style={{ color: '#d98218' }}>{'★'.repeat(item.rating)}</span>
                      <span style={{ marginLeft: 8 }}><AdminStatusBadge status="requested" label={item.category} /></span>
                    </strong>
                    <small style={{ marginTop: 5, fontSize: 13, color: '#334263' }}>{item.message}</small>
                    <small>{item.userId?.email || ''} · {formatDate(item.createdAt)}</small>
                  </div>
                  <div className="adm-cell-actions">
                    <button type="button" className="adm-btn adm-btn-danger" onClick={() => setFeedbackAction({ item, status: 'Rejected' })}>
                      <XCircle size={14} /> Reject
                    </button>
                    <button type="button" className="adm-btn adm-btn-success" onClick={() => setFeedbackAction({ item, status: 'Published' })}>
                      <CheckCircle2 size={14} /> Publish
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : (
        <section className="adm-card">
          <div className="adm-toolbar">
            <div className="adm-search-box">
              <Search size={16} aria-hidden="true" />
              <input type="search" placeholder="Search enquiries by name, email, or subject…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <select className="adm-select" aria-label="Filter enquiry status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All statuses</option>
              {contactStatuses.map((st) => <option key={st} value={st}>{st}</option>)}
            </select>
          </div>
          {!filteredMessages.length ? (
            <AdminEmptyState icon={Mail} title="No enquiries found" message="Visitor contact form submissions will appear here." />
          ) : (
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>Sender</th>
                    <th>Subject</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th className="is-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMessages.map((msg) => (
                    <tr key={msg._id}>
                      <td>
                        <strong>{msg.name}</strong>
                        <small style={{ display: 'block', color: '#6b7893' }}>{msg.email}</small>
                      </td>
                      <td style={{ maxWidth: 320 }}><strong>{msg.subject}</strong></td>
                      <td>{formatDate(msg.createdAt)}</td>
                      <td><AdminStatusBadge status={msg.status || 'New'} /></td>
                      <td className="is-right">
                        <div className="adm-cell-actions">
                          <select
                            className="adm-select"
                            style={{ height: 34, fontSize: 12 }}
                            aria-label={`Update status for ${msg.subject}`}
                            value={msg.status || 'New'}
                            onChange={(e) => updateMessageStatus(msg, e.target.value)}
                          >
                            {contactStatuses.map((st) => <option key={st} value={st}>{st}</option>)}
                          </select>
                          <button type="button" className="adm-btn adm-btn-soft" onClick={() => setSelectedMessage(msg)}>
                            <Eye size={14} /> Read
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <AdminModal
        open={Boolean(editingComplaint)}
        title={editingComplaint ? `Manage Complaint: ${editingComplaint.subject}` : 'Manage Complaint'}
        onClose={() => setEditingComplaint(null)}
        footer={(
          <>
            <button type="button" className="adm-btn adm-btn-soft" onClick={() => setEditingComplaint(null)} disabled={savingComplaint}>Cancel</button>
            <button type="submit" form="adm-complaint-form" className="adm-btn adm-btn-primary" disabled={savingComplaint}>
              {savingComplaint ? 'Saving…' : 'Save Update'}
            </button>
          </>
        )}
      >
        {editingComplaint && (
          <form id="adm-complaint-form" style={{ display: 'grid', gap: 14 }} onSubmit={saveComplaint}>
            <div className="adm-detail-item">
              <small>Reported by {editingComplaint.customerId?.name || 'Customer'}</small>
              <span style={{ whiteSpace: 'pre-wrap' }}>{editingComplaint.description}</span>
            </div>
            <label className="adm-field">
              <span>Status</span>
              <select
                className="adm-select"
                value={complaintForm.status}
                onChange={(e) => setComplaintForm((f) => ({ ...f, status: e.target.value }))}
              >
                {complaintStatuses.map((st) => <option key={st} value={st}>{st}</option>)}
              </select>
            </label>
            <label className="adm-field">
              <span>Admin Resolution Notes</span>
              <textarea
                className="adm-textarea"
                maxLength={2000}
                value={complaintForm.adminNotes}
                onChange={(e) => setComplaintForm((f) => ({ ...f, adminNotes: e.target.value }))}
                placeholder="Add internal notes or resolution summary…"
              />
            </label>
          </form>
        )}
      </AdminModal>

      <AdminModal
        open={Boolean(selectedMessage)}
        title={selectedMessage?.subject || 'Contact Enquiry'}
        onClose={() => setSelectedMessage(null)}
        footer={<button type="button" className="adm-btn adm-btn-primary" onClick={() => setSelectedMessage(null)}>Close</button>}
      >
        {selectedMessage && (
          <>
            <div className="adm-detail-grid">
              <div className="adm-detail-item"><small>From</small><strong>{selectedMessage.name}</strong><span>{selectedMessage.email}</span></div>
              <div className="adm-detail-item"><small>Received</small><span>{formatDate(selectedMessage.createdAt)}</span><div style={{ marginTop: 6 }}><AdminStatusBadge status={selectedMessage.status || 'New'} /></div></div>
            </div>
            <div className="adm-detail-item">
              <small>Message</small>
              <span style={{ whiteSpace: 'pre-wrap' }}>{selectedMessage.message}</span>
            </div>
          </>
        )}
      </AdminModal>

      <AdminConfirmDialog
        open={Boolean(feedbackAction)}
        title={feedbackAction?.status === 'Published' ? 'Publish user feedback?' : 'Reject user feedback?'}
        message={feedbackAction?.status === 'Published'
          ? 'Publishing this feedback makes it publicly visible on the NEEDHUB Feedback page.'
          : 'Rejecting this feedback hides it permanently from the public moderation queue.'}
        confirmLabel={feedbackAction?.status === 'Published' ? 'Publish Feedback' : 'Reject Feedback'}
        variant={feedbackAction?.status === 'Published' ? 'primary' : 'danger'}
        loading={actingFeedback}
        onConfirm={handleFeedbackDecision}
        onCancel={() => setFeedbackAction(null)}
      />
    </div>
  );
}
