import { useEffect, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock3, MapPin, UserRound } from 'lucide-react';
import { ProviderBookingActions } from './ChatTrackingSection';
import { PurchaseRequestCard, purchaseStatusFlow } from './PurchaseRequestCard';

const customerGroups = [
  { title: 'Upcoming Bookings', statuses: ['Requested', 'Pending', 'Quoted', 'Accepted', 'Confirmed'], type: 'booking' },
  { title: 'Active Bookings', statuses: ['Provider On The Way', 'Arrived', 'Service Started', 'In Progress'], type: 'booking' },
  { title: 'Completed Bookings', statuses: ['Completed'], type: 'booking' },
  { title: 'Cancelled Bookings', statuses: ['Cancelled', 'Rejected'], type: 'booking' },
  { title: 'Pending Requests', statuses: ['Requested'], type: 'purchase' },
  { title: 'Active Requests', statuses: ['Accepted'], type: 'purchase' },
  { title: 'Ready for Pickup/Delivery', statuses: ['Ready for Pickup', 'Ready for Delivery'], type: 'purchase' },
  { title: 'Completed Requests', statuses: ['Completed'], type: 'purchase' },
  { title: 'Cancelled Requests', statuses: ['Cancelled', 'Rejected'], type: 'purchase' },
];

const providerGroups = [
  { title: 'New Requests', statuses: ['Requested', 'Pending', 'Quoted'], type: 'booking' },
  { title: 'Accepted Jobs', statuses: ['Accepted', 'Confirmed'], type: 'booking' },
  { title: 'Active Jobs', statuses: ['Provider On The Way', 'Arrived', 'Service Started', 'In Progress'], type: 'booking' },
  { title: 'Completed Jobs', statuses: ['Completed'], type: 'booking' },
  { title: 'Cancelled Jobs', statuses: ['Cancelled', 'Rejected'], type: 'booking' },
  { title: 'New Purchase Requests', statuses: ['Requested'], type: 'purchase' },
  { title: 'Accepted Purchase Requests', statuses: ['Accepted'], type: 'purchase' },
  { title: 'Ready for Pickup/Delivery', statuses: ['Ready for Pickup', 'Ready for Delivery'], type: 'purchase' },
  { title: 'Completed Sales', statuses: ['Completed'], type: 'purchase' },
  { title: 'Cancelled Sales', statuses: ['Cancelled', 'Rejected'], type: 'purchase' },
];

const stageNames = ['Requested', 'Accepted', 'Provider On The Way', 'Arrived', 'Service Started', 'Completed'];
const stageIndexes = {
  Requested: 0,
  Pending: 0,
  Quoted: 0,
  Accepted: 1,
  Confirmed: 1,
  'Provider On The Way': 2,
  Arrived: 3,
  'Service Started': 4,
  'In Progress': 4,
  Completed: 5,
};

const customerCancellableStatuses = ['Requested', 'Pending', 'Quoted', 'Accepted', 'Confirmed'];

function CancellationDeadline({ booking, cancelable }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!cancelable || !booking.createdAt) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [booking.createdAt, cancelable]);
  if (!booking.createdAt) return null;
  const deadline = new Date(new Date(booking.createdAt).getTime() + (60 * 60 * 1000));
  if (Number.isNaN(deadline.getTime())) return null;
  const remaining = deadline.getTime() - now;
  if (!cancelable || remaining <= 0) {
    return <span className="cancellation-deadline"><Clock3 size={15} />Cancellation window ended at {deadline.toLocaleString()}</span>;
  }
  const minutes = Math.floor(remaining / 60000);
  const seconds = Math.floor((remaining % 60000) / 1000);
  return <span className="cancellation-deadline"><Clock3 size={15} />Cancel within {minutes}m {seconds}s · deadline {deadline.toLocaleString()}</span>;
}

function sameId(left, right) {
  return String(left?._id || left || '') === String(right?._id || right || '');
}

function BookingTimeline({ booking }) {
  const currentIndex = stageIndexes[booking.status] ?? -1;
  const history = booking.statusHistory || [];
  const eventForStage = (stage) => history.find((item) => (
    item.status === stage
    || (stage === 'Cancelled' && item.status === 'Rejected')
    || (stage === 'Requested' && ['Pending', 'Quoted'].includes(item.status))
    || (stage === 'Accepted' && item.status === 'Confirmed')
    || (stage === 'Service Started' && item.status === 'In Progress')
  ));
  const recordedStages = new Set(history.map((item) => item.status));
  const isCancelled = ['Cancelled', 'Rejected'].includes(booking.status);
  return (
    <ol className="booking-timeline" aria-label="Booking status timeline">
      {stageNames.map((stage, index) => {
        const complete = recordedStages.has(stage) || (!isCancelled && index < currentIndex);
        const current = !isCancelled && index === currentIndex;
        const event = eventForStage(stage);
        const timestamp = event?.changedAt ? new Date(event.changedAt) : null;
        return (
          <li className={`${complete ? 'is-complete' : ''}${current ? ' is-current' : ''}`} key={stage}>
            <span>{complete ? <CheckCircle2 size={15} /> : index + 1}</span>
            <small>{stage}</small>
            {timestamp && !Number.isNaN(timestamp.getTime()) && <time dateTime={timestamp.toISOString()}>{timestamp.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time>}
          </li>
        );
      })}
      {isCancelled && (
        <li className="is-current is-cancelled">
          <span>×</span><small>{booking.status}</small>
          {eventForStage('Cancelled')?.changedAt && <time>{new Date(eventForStage('Cancelled').changedAt).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</time>}
        </li>
      )}
    </ol>
  );
}

function BookingCard({
  role, booking, quotation, onUpdateStatus, onCancel, onTrack, onRespond, onStatusChange,
}) {
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const service = booking.serviceId || {};
  const providerName = booking.providerId?.userId?.name || 'Service provider';
  const customerName = booking.customerId?.name || 'Customer';
  const providerProfile = booking.providerId || {};
  const amount = quotation?.amount ?? service.price;
  const date = booking.preferredDate ? new Date(booking.preferredDate) : null;
  const createdAt = booking.createdAt ? new Date(booking.createdAt) : null;
  const request = ['Requested', 'Pending'].includes(booking.status);
  const cancellationDeadline = booking.createdAt
    ? new Date(new Date(booking.createdAt).getTime() + (60 * 60 * 1000)).getTime()
    : NaN;
  useEffect(() => {
    if (!customerCancellableStatuses.includes(booking.status) || !booking.createdAt) return undefined;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [booking.createdAt, booking.status]);
  const cancelable = customerCancellableStatuses.includes(booking.status)
    && Number.isFinite(cancellationDeadline)
    && now < cancellationDeadline;
  const trackable = ['Accepted', 'Confirmed', 'Provider On The Way', 'Arrived', 'Service Started', 'In Progress'].includes(booking.status);
  const runAction = async (action, ...args) => {
    setBusy(true);
    try {
      await action(...args);
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="managed-booking-card">
      <div className="managed-booking-heading">
        <div>
          <span className={`status ${booking.status.toLowerCase().replaceAll(' ', '-')}`}>{booking.status}</span>
          <h3>{service.title || 'Service booking'}</h3>
          <p>{booking.description}</p>
          {service.description && <small>{service.description}</small>}
        </div>
        <strong className="managed-booking-price">
          {amount !== undefined ? `₹${Number(amount).toLocaleString('en-IN')}` : 'Price on request'}
          <small>{quotation ? 'Quoted price' : service.priceType ? `${service.priceType} price` : 'Service price'}</small>
        </strong>
      </div>
      <div className="managed-booking-meta">
        <span><UserRound size={15} />{role === 'customer' ? providerName : customerName}</span>
        {role === 'customer' && (providerProfile.city || providerProfile.experience !== undefined) && (
          <span>{providerProfile.city || 'Local area'} · {providerProfile.experience ?? 0} years' experience</span>
        )}
        <span><CalendarDays size={15} />{date && !Number.isNaN(date.getTime()) ? date.toLocaleDateString(undefined, { dateStyle: 'medium' }) : 'Date not set'}{booking.preferredTime ? ` · ${booking.preferredTime}` : ''}</span>
        <span><MapPin size={15} />{booking.location}</span>
        {createdAt && !Number.isNaN(createdAt.getTime()) && (
          <span><Clock3 size={15} />Requested {createdAt.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
        )}
        {service.category && <span>{service.category}</span>}
      </div>
      {role === 'customer' && customerCancellableStatuses.includes(booking.status) && (
        <CancellationDeadline booking={booking} cancelable={cancelable} />
      )}
      {booking.cancellationReason && (
        <p className="booking-cancellation-note">
          Cancellation reason: {booking.cancellationReason}
          {booking.cancelledAt && ` · ${new Date(booking.cancelledAt).toLocaleString()}`}
        </p>
      )}
      <BookingTimeline booking={booking} />
      <div className="managed-booking-actions">
        {role === 'provider' && request && (
          <>
            <button type="button" className="btn btn-soft" disabled={busy} onClick={() => runAction(onUpdateStatus, booking._id, 'Rejected')}>Reject request</button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => runAction(onUpdateStatus, booking._id, 'Accepted')}>{busy ? 'Updating…' : 'Accept request'}</button>
          </>
        )}
        {role === 'provider' && ['Accepted', 'Confirmed'].includes(booking.status) && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => runAction(onUpdateStatus, booking._id, 'Provider On The Way')}>{busy ? 'Updating…' : 'Start journey'}</button>
        )}
        {role === 'provider' && ['Provider On The Way', 'Arrived', 'Service Started', 'In Progress'].includes(booking.status) && (
          <ProviderBookingActions booking={booking} onStatusChange={onStatusChange} />
        )}
        {role === 'provider' && booking.status === 'Arrived' && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => runAction(onUpdateStatus, booking._id, 'Service Started')}>{busy ? 'Updating…' : 'Start service'}</button>
        )}
        {role === 'provider' && ['Service Started', 'In Progress'].includes(booking.status) && (
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => runAction(onUpdateStatus, booking._id, 'Completed')}>{busy ? 'Updating…' : 'Complete service'}</button>
        )}
        {role === 'customer' && trackable && (
          <button type="button" className="btn btn-soft" onClick={() => onTrack(booking._id)}>Track booking</button>
        )}
        {role === 'customer' && cancelable && (
          <button type="button" className="btn btn-soft" disabled={busy} onClick={() => {
            const reason = window.prompt('Why are you cancelling this booking?');
            if (!reason?.trim() || reason.trim().length < 3) {
              if (reason !== null) window.alert('Enter a cancellation reason of at least 3 characters.');
              return;
            }
            runAction(onCancel, booking._id, reason.trim());
          }}>{busy ? 'Updating…' : 'Cancel booking'}</button>
        )}
        {role === 'customer' && quotation?.status === 'Pending' && (
          <div className="quote-actions">
            <button type="button" className="btn btn-soft" disabled={busy} onClick={() => runAction(onRespond, quotation._id, 'Rejected')}>Decline quote</button>
            <button type="button" className="btn btn-primary" disabled={busy} onClick={() => runAction(onRespond, quotation._id, 'Accepted')}>{busy ? 'Updating…' : 'Accept quote'}</button>
          </div>
        )}
      </div>
    </article>
  );
}

export default function BookingManagement({
  role, selectedPage, bookings, quotations, purchaseRequests = [], onUpdateStatus, onCancel, onTrack, onRespond, onStatusChange, onUpdatePurchaseRequest, onCancelPurchaseRequest,
}) {
  const groups = role === 'customer' ? customerGroups : providerGroups;
  let visibleGroups = groups;
  if (role === 'provider' && selectedPage === 'Active Bookings') {
    visibleGroups = groups.filter((group) => ['Accepted Jobs', 'Active Jobs'].includes(group.title));
  }
  if (role === 'provider' && selectedPage === 'Completed Jobs') {
    visibleGroups = groups.filter((group) => ['Completed Jobs', 'Cancelled Jobs'].includes(group.title));
  }
  
  return (
    <div className="booking-management">
      {visibleGroups.map((group) => {
        // For bookings
        const bookingItems = group.type === 'booking' 
          ? bookings.filter((booking) => group.statuses.includes(booking.status))
          : [];
        
        // For purchase requests
        const purchaseItems = group.type === 'purchase'
          ? purchaseRequests.filter((request) => group.statuses.includes(request.status))
          : [];
        
        const totalItems = bookingItems.length + purchaseItems.length;
        
        return (
          <section className="dashboard-section booking-group" key={group.title}>
            <div className="section-title"><h2>{group.title}</h2><span>{totalItems} {totalItems === 1 ? 'item' : 'items'}</span></div>
            {totalItems ? (
              <div className="managed-booking-list">
                {bookingItems.map((booking) => {
                  const quotation = quotations.find((item) => sameId(item.bookingId, booking._id));
                  return (
                    <BookingCard
                      key={booking._id}
                      role={role}
                      booking={booking}
                      quotation={quotation}
                      onUpdateStatus={onUpdateStatus}
                      onCancel={onCancel}
                      onTrack={onTrack}
                      onRespond={onRespond}
                      onStatusChange={onStatusChange}
                    />
                  );
                })}
                {purchaseItems.map((request) => (
                  <PurchaseRequestCard
                    key={request._id}
                    role={role}
                    request={request}
                    onUpdateStatus={onUpdatePurchaseRequest}
                    onCancel={onCancelPurchaseRequest}
                  />
                ))}
              </div>
            ) : <div className="empty-inline">No {group.title.toLowerCase()} right now.</div>}
          </section>
        );
      })}
    </div>
  );
}
