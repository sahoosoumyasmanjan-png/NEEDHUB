import { useState, useEffect } from 'react';
import { CalendarDays, Clock3, MapPin, UserRound, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const purchaseStatusFlow = {
  customer: [
    { title: 'Pending', statuses: ['Requested'] },
    { title: 'Active', statuses: ['Accepted'] },
    { title: 'Completed', statuses: ['Ready for Pickup', 'Ready for Delivery', 'Completed'] },
    { title: 'Cancelled', statuses: ['Cancelled', 'Rejected'] },
  ],
  seller: [
    { title: 'New Requests', statuses: ['Requested'] },
    { title: 'Accepted', statuses: ['Accepted'] },
    { title: 'Ready for Pickup/Delivery', statuses: ['Ready for Pickup', 'Ready for Delivery'] },
    { title: 'Completed', statuses: ['Completed'] },
    { title: 'Cancelled', statuses: ['Cancelled', 'Rejected'] },
  ],
};

function CancellationDeadline({ request, cancelable }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!cancelable || !request.createdAt) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [request.createdAt, cancelable]);

  if (!request.createdAt) return null;
  const deadline = new Date(new Date(request.createdAt).getTime() + (60 * 60 * 1000));
  if (Number.isNaN(deadline.getTime())) return null;
  const remaining = deadline.getTime() - now;
  if (!cancelable || remaining <= 0) {
    return (
      <span className="cancellation-deadline">
        <Clock3 size={15} />
        Cancellation window ended at {deadline.toLocaleString()}
      </span>
    );
  }
  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  return (
    <span className="cancellation-deadline">
      <Clock3 size={15} />
      Cancel within {minutes}m {seconds}s · deadline {deadline.toLocaleString()}
    </span>
  );
}

function PurchaseRequestTimeline({ request }) {
  const statusFlow = ['Requested', 'Accepted', 'Ready for Pickup', 'Completed'];
  const statusForStage = (stage) => {
    if (stage === 'Ready for Pickup') {
      return request.requestType === 'Buy' && request.deliveryPreference === 'pickup' ? 'Ready for Pickup' : null;
    }
    if (stage === 'Ready for Delivery') {
      return request.requestType === 'Buy' && request.deliveryPreference === 'delivery' ? 'Ready for Delivery' : null;
    }
    return stage;
  };

  const history = request.statusHistory || [];
  const recordedStages = new Set(history.map((item) => item.status));
  const isCancelled = ['Cancelled', 'Rejected'].includes(request.status);
  const currentStatus = request.status;

  return (
    <ol className="booking-timeline" aria-label="Request status timeline">
      <li className={`${recordedStages.has('Requested') ? 'is-complete' : ''}${currentStatus === 'Requested' ? ' is-current' : ''}`}>
        <span>1</span>
        <small>Requested</small>
      </li>
      <li className={`${recordedStages.has('Accepted') ? 'is-complete' : ''}${currentStatus === 'Accepted' ? ' is-current' : ''}`}>
        <span>2</span>
        <small>Accepted</small>
      </li>
      {request.requestType === 'Buy' && request.deliveryPreference === 'pickup' && (
        <li className={`${recordedStages.has('Ready for Pickup') ? 'is-complete' : ''}${currentStatus === 'Ready for Pickup' ? ' is-current' : ''}`}>
          <span>3</span>
          <small>Ready for Pickup</small>
        </li>
      )}
      {request.requestType === 'Buy' && request.deliveryPreference === 'delivery' && (
        <li className={`${recordedStages.has('Ready for Delivery') ? 'is-complete' : ''}${currentStatus === 'Ready for Delivery' ? ' is-current' : ''}`}>
          <span>3</span>
          <small>Ready for Delivery</small>
        </li>
      )}
      {request.requestType === 'Rent' && (
        <li className={`${recordedStages.has('Ready for Pickup') ? 'is-complete' : ''}${currentStatus === 'Ready for Pickup' ? ' is-current' : ''}`}>
          <span>3</span>
          <small>Ready for Pickup</small>
        </li>
      )}
      <li className={`${recordedStages.has('Completed') ? 'is-complete' : ''}${currentStatus === 'Completed' ? ' is-current' : ''}`}>
        <span>4</span>
        <small>Completed</small>
      </li>
      {isCancelled && (
        <li className="is-current is-cancelled">
          <span>×</span>
          <small>{request.status}</small>
        </li>
      )}
    </ol>
  );
}

function PurchaseRequestCard({
  role,
  request,
  onUpdateStatus,
  onCancel,
}) {
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const customerCancellableStatuses = ['Requested'];
  const createdAt = request.createdAt ? new Date(request.createdAt) : null;
  const cancellationDeadline = request.createdAt
    ? new Date(new Date(request.createdAt).getTime() + (60 * 60 * 1000)).getTime()
    : NaN;

  useEffect(() => {
    if (!customerCancellableStatuses.includes(request.status) || !request.createdAt) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [request.createdAt, request.status]);

  const cancelable = customerCancellableStatuses.includes(request.status)
    && Number.isFinite(cancellationDeadline)
    && now < cancellationDeadline;

  const runAction = async (action, ...args) => {
    setBusy(true);
    try {
      await action(...args);
    } finally {
      setBusy(false);
    }
  };

  const displayPrice = request.productPrice || request.listingId?.price;
  const isBuy = request.requestType === 'Buy';
  const isRent = request.requestType === 'Rent';
  const customerName = request.customerId?.name || 'Customer';
  const sellerName = request.sellerId?.name || 'Seller';

  return (
    <article className="managed-booking-card">
      <div className="managed-booking-heading">
        <div>
          <span className={`status ${request.status.toLowerCase().replaceAll(' ', '-')}`}>{request.status}</span>
          <h3>{request.productName || request.listingId?.title || 'Product'}</h3>
          <p>{isBuy ? 'Purchase request' : 'Rental request'}</p>
          {request.notes && <small>{request.notes}</small>}
        </div>
        <strong className="managed-booking-price">
          {displayPrice !== undefined ? `₹${Number(displayPrice).toLocaleString('en-IN')}` : 'Price not set'}
          <small>{isBuy ? 'Purchase price' : 'Rental price'}</small>
        </strong>
      </div>

      <div className="managed-booking-meta">
        <span>
          <UserRound size={15} />
          {role === 'customer' ? sellerName : customerName}
        </span>
        {request.listingId?.location && (
          <span>
            <MapPin size={15} />
            {request.listingId.location.city}, {request.listingId.location.district}
          </span>
        )}
        {isRent && request.rentalStartDate && (
          <span>
            <CalendarDays size={15} />
            {new Date(request.rentalStartDate).toLocaleDateString()} to{' '}
            {new Date(request.rentalEndDate).toLocaleDateString()}
          </span>
        )}
        {isBuy && (
          <span>
            <AlertCircle size={15} />
            {request.deliveryPreference === 'pickup' ? 'Pickup' : 'Delivery'}
          </span>
        )}
        {createdAt && !Number.isNaN(createdAt.getTime()) && (
          <span>
            <Clock3 size={15} />
            Requested {createdAt.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
          </span>
        )}
      </div>

      {role === 'customer' && customerCancellableStatuses.includes(request.status) && (
        <CancellationDeadline request={request} cancelable={cancelable} />
      )}

      {request.cancellationReason && (
        <p className="booking-cancellation-note">
          Cancellation reason: {request.cancellationReason}
          {request.cancelledAt && ` · ${new Date(request.cancelledAt).toLocaleString()}`}
        </p>
      )}

      <PurchaseRequestTimeline request={request} />

      <div className="managed-booking-actions">
        {/* Seller actions */}
        {role === 'seller' && request.status === 'Requested' && (
          <>
            <button
              type="button"
              className="btn btn-soft"
              disabled={busy}
              onClick={() =>
                runAction(onUpdateStatus, request._id, 'Rejected')
              }
            >
              Reject request
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() =>
                runAction(onUpdateStatus, request._id, 'Accepted')
              }
            >
              {busy ? 'Updating…' : 'Accept request'}
            </button>
          </>
        )}

        {/* Seller actions - ready for pickup/delivery */}
        {role === 'seller' && request.status === 'Accepted' && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => {
              const status = request.requestType === 'Buy' && request.deliveryPreference === 'delivery'
                ? 'Ready for Delivery'
                : 'Ready for Pickup';
              runAction(onUpdateStatus, request._id, status);
            }}
          >
            {busy ? 'Updating…' : 'Mark as ready'}
          </button>
        )}

        {/* Seller actions - mark completed */}
        {role === 'seller'
          && ['Ready for Pickup', 'Ready for Delivery'].includes(request.status) && (
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() =>
              runAction(onUpdateStatus, request._id, 'Completed')
            }
          >
            {busy ? 'Updating…' : 'Mark as completed'}
          </button>
        )}

        {/* Customer - cancel */}
        {role === 'customer' && cancelable && (
          <button
            type="button"
            className="btn btn-soft"
            disabled={busy}
            onClick={() => {
              const reason = window.prompt(
                'Why are you cancelling this request?'
              );
              if (!reason?.trim() || reason.trim().length < 3) {
                if (reason !== null) {
                  window.alert(
                    'Enter a cancellation reason of at least 3 characters.'
                  );
                }
                return;
              }
              runAction(onCancel, request._id, reason.trim());
            }}
          >
            {busy ? 'Updating…' : 'Cancel request'}
          </button>
        )}
      </div>
    </article>
  );
}

export { PurchaseRequestCard, purchaseStatusFlow };
