import { useEffect, useState } from 'react';
import { AlertCircle, Inbox, X } from 'lucide-react';

export function AdminPageHeader({ kicker = 'Admin Console', title, subtitle, actions }) {
  return (
    <header className="adm-page-header">
      <div>
        <span className="kicker">{kicker}</span>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {actions && <div className="adm-page-actions">{actions}</div>}
    </header>
  );
}

export function AdminStatCard({ label, value, hint, icon: Icon, accent = 'blue' }) {
  return (
    <article className={`adm-stat-card accent-${accent}`}>
      <div>
        <span className="adm-stat-label">{label}</span>
        <strong className="adm-stat-value">{value}</strong>
        {hint && <small className="adm-stat-hint">{hint}</small>}
      </div>
      {Icon && (
        <span className="adm-stat-icon" aria-hidden="true">
          <Icon size={21} />
        </span>
      )}
    </article>
  );
}

const statusToneMap = {
  active: 'green',
  verified: 'green',
  approved: 'green',
  paid: 'green',
  completed: 'green',
  published: 'green',
  resolved: 'green',
  available: 'green',
  complete: 'green',

  pending: 'amber',
  'in review': 'amber',
  open: 'amber',
  quoted: 'amber',
  requested: 'blue',
  accepted: 'blue',
  confirmed: 'blue',
  'provider on the way': 'blue',
  arrived: 'blue',
  'service started': 'blue',
  'in progress': 'blue',
  new: 'blue',
  reviewed: 'purple',
  'schedule on request': 'blue',
  unconfirmed: 'amber',

  suspended: 'red',
  rejected: 'red',
  cancelled: 'red',
  failed: 'red',
  inactive: 'red',
  paused: 'amber',
  unavailable: 'red',

  refunded: 'purple',
  not_submitted: 'gray',
  incomplete: 'gray',
  admin: 'purple',
  provider: 'blue',
  serviceprovider: 'blue',
  customer: 'cyan',
};

export function AdminStatusBadge({ status, label }) {
  const key = String(status || '').toLowerCase();
  const mapped = statusToneMap[key] || 'gray';
  const tone = mapped === 'cyan' ? 'blue' : mapped;
  const display = label || String(status || 'Unknown').replace(/_/g, ' ');
  return <span className={`adm-badge adm-badge-${tone}`}>{display}</span>;
}

export function AdminLoadingState({ message = 'Loading data…' }) {
  return (
    <div className="adm-state" role="status" aria-live="polite">
      <div className="adm-spinner" aria-hidden="true" />
      <p>{message}</p>
    </div>
  );
}

export function AdminEmptyState({ icon: Icon = Inbox, title = 'No records found', message = 'Try adjusting your search or filter criteria.', action }) {
  return (
    <div className="adm-state">
      <Icon size={34} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{message}</p>
      {action}
    </div>
  );
}

export function AdminErrorState({ message = 'Something went wrong while loading this data.', onRetry }) {
  return (
    <div className="adm-state is-error" role="alert">
      <AlertCircle size={34} aria-hidden="true" />
      <h3>Unable to load data</h3>
      <p>{message}</p>
      {onRetry && (
        <button type="button" className="adm-btn adm-btn-soft" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  );
}

export function AdminPagination({ page, totalPages, total, limit, onPageChange }) {
  if (!total || totalPages <= 1) return null;
  const start = (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);
  const pages = [];
  const windowStart = Math.max(1, page - 2);
  const windowEnd = Math.min(totalPages, windowStart + 4);
  for (let i = Math.max(1, windowEnd - 4); i <= windowEnd; i += 1) {
    pages.push(i);
  }

  return (
    <div className="adm-pagination">
      <span>
        Showing <strong>{start}–{end}</strong> of <strong>{total}</strong>
      </span>
      <div className="adm-pagination-controls" role="navigation" aria-label="Pagination">
        <button
          type="button"
          className="adm-page-btn"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          Prev
        </button>
        {pages.map((num) => (
          <button
            key={num}
            type="button"
            className={`adm-page-btn${num === page ? ' is-active' : ''}`}
            aria-current={num === page ? 'page' : undefined}
            onClick={() => onPageChange(num)}
          >
            {num}
          </button>
        ))}
        <button
          type="button"
          className="adm-page-btn"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function AdminModal({ open, title, wide = false, onClose, children, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="adm-modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={`adm-modal${wide ? ' is-wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="adm-modal-head">
          <h2>{title}</h2>
          <button type="button" className="adm-modal-close" onClick={onClose} aria-label="Close dialog">
            <X size={18} />
          </button>
        </div>
        <div className="adm-modal-body">{children}</div>
        {footer && <div className="adm-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function AdminConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  variant = 'danger',
  loading = false,
  inputLabel,
  inputPlaceholder,
  inputRequired = false,
  minInputLength = 0,
  onConfirm,
  onCancel,
}) {
  const [inputValue, setInputValue] = useState('');

  if (!open) return null;

  const trimmed = inputValue.trim();
  const invalidInput = Boolean(inputLabel) && (
    (inputRequired && !trimmed) || (minInputLength > 0 && trimmed.length < minInputLength)
  );

  const handleClose = () => {
    setInputValue('');
    onCancel();
  };

  const handleConfirm = () => {
    const val = trimmed;
    setInputValue('');
    onConfirm(val);
  };

  return (
    <AdminModal
      open={open}
      title={title}
      onClose={loading ? () => {} : handleClose}
      footer={(
        <>
          <button type="button" className="adm-btn adm-btn-soft" onClick={handleClose} disabled={loading}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`adm-btn ${variant === 'danger' ? 'adm-btn-danger-solid' : 'adm-btn-primary'}`}
            disabled={loading || invalidInput}
            onClick={handleConfirm}
          >
            {loading ? 'Processing…' : confirmLabel}
          </button>
        </>
      )}
    >
      <p style={{ margin: 0 }}>{message}</p>
      {inputLabel && (
        <label className="adm-field">
          <span>{inputLabel}</span>
          <textarea
            className="adm-textarea"
            value={inputValue}
            placeholder={inputPlaceholder}
            onChange={(event) => setInputValue(event.target.value)}
            maxLength={1000}
            required={inputRequired}
          />
          {minInputLength > 0 && trimmed.length > 0 && trimmed.length < minInputLength && (
            <small style={{ color: '#be123c', fontWeight: 600 }}>
              Please enter at least {minInputLength} characters.
            </small>
          )}
        </label>
      )}
    </AdminModal>
  );
}

export function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
