import { useState, useEffect } from 'react';
import { X, CheckCircle2, AlertCircle, MapPin, User, Truck, Package } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api';
import useAuth from '../../context/useAuth';

export default function PurchaseRequestForm({ listing, onClose, onSuccess }) {
  const { user } = useAuth();
  const [requestType, setRequestType] = useState(listing.transactionType === 'Sell' ? 'Buy' : 'Rent');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [rentalStartDate, setRentalStartDate] = useState('');
  const [rentalEndDate, setRentalEndDate] = useState('');
  const [deliveryPreference, setDeliveryPreference] = useState('pickup');
  const [notes, setNotes] = useState('');
  const [todayDate] = useState(() => {
    const date = new Date();
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
    return date.toISOString().slice(0, 10);
  });

  const isBuy = requestType === 'Buy';
  const isRent = requestType === 'Rent';

  const validateForm = () => {
    if (isRent) {
      if (!rentalStartDate) {
        toast.error('Select a rental start date');
        return false;
      }
      if (!rentalEndDate) {
        toast.error('Select a rental end date');
        return false;
      }
      const startDate = new Date(`${rentalStartDate}T00:00:00`);
      const endDate = new Date(`${rentalEndDate}T00:00:00`);
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (startDate < today) {
        toast.error('Rental start date must be today or later');
        return false;
      }
      if (endDate <= startDate) {
        toast.error('Rental end date must be after start date');
        return false;
      }
    }
    if (isBuy && !deliveryPreference) {
      toast.error('Select a delivery preference');
      return false;
    }
    return true;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!validateForm()) return;

    setSubmitting(true);
    try {
      const payload = {
        listingId: listing._id,
        requestType: isBuy ? 'Buy' : 'Rent',
        customerName: user?.name || 'Customer',
        customerPhone: user?.phone || user?.address?.phone || '9999999999',
        customerEmail: user?.email || '',
        pickupDeliveryLocation: listing.location?.city || '',
        ...(isBuy && { deliveryPreference: deliveryPreference === 'pickup' ? 'Pickup' : 'Delivery' }),
        ...(isRent && {
          rentalStartDate,
          rentalEndDate,
        }),
        ...(notes && { additionalMessage: notes }),
      };

      const response = await api.post('/purchase-requests', payload);
      toast.success(isBuy ? 'Purchase request submitted' : 'Rental request submitted');
      setSubmitted(true);
      if (onSuccess) {
        setTimeout(() => onSuccess(response.data.data), 2000);
      }
    } catch (error) {
      const message = error.response?.data?.message || error.message || 'Unable to submit request';
      console.error('Submit error:', error);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal purchase-modal" onClick={(e) => e.stopPropagation()}>
        <div className="purchase-modal-header">
          <h2>{isBuy ? 'Purchase this item' : 'Rent this item'}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
            disabled={submitting}
            className="close-btn"
          >
            <X size={24} />
          </button>
        </div>

        {submitted ? (
          <div className="purchase-success">
            <div className="success-icon">
              <CheckCircle2 size={56} color="#6366f1" />
            </div>
            <h3>{isBuy ? 'Purchase request submitted' : 'Rental request submitted'}</h3>
            <p className="success-message">
              {isBuy
                ? 'The seller will review your purchase request shortly.'
                : 'The owner will review your rental request shortly.'}
            </p>
            <p className="success-submessage">You can track this request in your My Bookings dashboard.</p>
          </div>
        ) : (
          <form onSubmit={submit} className="purchase-form">
            {/* Product Summary Card */}
            <div className="product-summary-card">
              <div className="product-image">
                {listing.images?.[0] ? (
                  <img src={listing.images[0]} alt={listing.title} />
                ) : (
                  <Package size={48} color="#999" />
                )}
              </div>
              <div className="product-details">
                <div className="product-header">
                  <h3>{listing.title}</h3>
                  <span className="transaction-type">{isBuy ? 'Purchase' : 'Rental'}</span>
                </div>
                <div className="product-price">₹{Number(listing.price).toLocaleString('en-IN')}</div>
                <div className="product-meta">
                  <span className="availability">
                    <span className={`status-badge ${listing.availability?.toLowerCase()}`}>
                      {listing.availability || 'Available'}
                    </span>
                  </span>
                  {listing.ownerId?.name && (
                    <span className="seller-info">
                      <User size={14} /> {listing.ownerId.name}
                    </span>
                  )}
                </div>
                {listing.location && (
                  <span className="location-info">
                    <MapPin size={14} /> {listing.location.city}, {listing.location.district}
                  </span>
                )}
              </div>
            </div>

            {/* Rental dates - only for rent */}
            {isRent && (
              <div className="form-section">
                <label className="form-label">Rental dates</label>
                <div className="date-inputs">
                  <div className="date-field">
                    <label>Start date</label>
                    <input
                      type="date"
                      required
                      min={todayDate}
                      value={rentalStartDate}
                      onChange={(event) => setRentalStartDate(event.target.value)}
                      className="date-input"
                    />
                  </div>
                  <div className="date-field">
                    <label>End date</label>
                    <input
                      type="date"
                      required
                      min={rentalStartDate || todayDate}
                      value={rentalEndDate}
                      onChange={(event) => setRentalEndDate(event.target.value)}
                      className="date-input"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Delivery preference - only for buy */}
            {isBuy && (
              <div className="form-section">
                <label className="form-label">Delivery preference</label>
                <div className="delivery-cards">
                  <label
                    className={`delivery-card ${deliveryPreference === 'pickup' ? 'selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="delivery"
                      value="pickup"
                      checked={deliveryPreference === 'pickup'}
                      onChange={(event) => setDeliveryPreference(event.target.value)}
                      className="sr-only"
                    />
                    <div className="card-content">
                      <Package size={24} />
                      <div>
                        <div className="card-title">Pickup</div>
                        <div className="card-subtitle">I'll pick it up</div>
                      </div>
                    </div>
                  </label>
                  <label
                    className={`delivery-card ${deliveryPreference === 'delivery' ? 'selected' : ''}`}
                  >
                    <input
                      type="radio"
                      name="delivery"
                      value="delivery"
                      checked={deliveryPreference === 'delivery'}
                      onChange={(event) => setDeliveryPreference(event.target.value)}
                      className="sr-only"
                    />
                    <div className="card-content">
                      <Truck size={24} />
                      <div>
                        <div className="card-title">Delivery</div>
                        <div className="card-subtitle">Request delivery</div>
                      </div>
                    </div>
                  </label>
                </div>
              </div>
            )}

            {/* Seller Notes */}
            <div className="form-section">
              <label className="form-label">Seller notes (optional)</label>
              <textarea
                maxLength={500}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Any questions or special requests?"
                rows={3}
                className="notes-textarea"
              />
              <div className="char-count">{notes.length} / 500</div>
            </div>

            {/* Cancellation Info */}
            <div className="cancellation-info">
              <div className="info-icon">
                <AlertCircle size={20} />
              </div>
              <div className="info-content">
                <div className="info-title">60-minute cancellation window</div>
                <div className="info-text">
                  You can cancel this request within 60 minutes of submitting it.
                </div>
              </div>
            </div>

            {/* Footer Actions */}
            <div className="purchase-modal-footer">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Submitting...' : `Submit ${isBuy ? 'purchase' : 'rental'} request`}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
