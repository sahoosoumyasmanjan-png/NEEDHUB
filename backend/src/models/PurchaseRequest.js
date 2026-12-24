const mongoose = require('mongoose');

const purchaseRequestSchema = new mongoose.Schema({
  // Links
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  listingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Listing', required: true, index: true },
  sellerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },

  // Request details
  requestType: { type: String, enum: ['Buy', 'Rent'], required: true }, // Determined by listing.transactionType
  status: {
    type: String,
    enum: ['Requested', 'Accepted', 'Rejected', 'Ready for Pickup', 'Ready for Delivery', 'Completed', 'Cancelled'],
    default: 'Requested',
    index: true,
  },

  // Product info (denormalized for quick access)
  productName: { type: String, required: true },
  productImage: { type: String, default: '' },
  productPrice: { type: Number, required: true, min: 0 },

  // Customer info
  customerName: { type: String, required: true },
  customerPhone: { type: String, required: true },
  customerEmail: { type: String },

  // Delivery/Pickup location
  pickupDeliveryLocation: { type: String, required: true },
  deliveryPreference: { type: String, enum: ['Pickup', 'Delivery'], default: 'Pickup' }, // For Buy orders

  // Rental specific fields
  rentalStartDate: { type: Date, default: null },
  rentalEndDate: { type: Date, default: null },
  rentalDuration: { type: String, default: '' }, // e.g., "5 days", "2 weeks"
  rentalPrice: { type: Number, default: 0 }, // For Rent orders

  // Message
  additionalMessage: { type: String, maxlength: 1000, default: '' },

  // Cancellation
  cancellationReason: { type: String, default: '', maxlength: 300 },
  cancelledAt: { type: Date, default: null },

  // Timeline
  statusHistory: [
    {
      status: { type: String, required: true },
      changedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Who changed it (customer or seller)
      changedAt: { type: Date, default: Date.now },
    },
  ],

  // Duplicate prevention
  requestKey: { type: String, unique: true, sparse: true }, // UUID for preventing duplicate submissions

  // Server timestamps
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

// Indexes for quick queries
purchaseRequestSchema.index({ customerId: 1, createdAt: -1 });
purchaseRequestSchema.index({ sellerId: 1, createdAt: -1 });
purchaseRequestSchema.index({ listingId: 1, status: 1 });
purchaseRequestSchema.index({ requestKey: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('PurchaseRequest', purchaseRequestSchema);
