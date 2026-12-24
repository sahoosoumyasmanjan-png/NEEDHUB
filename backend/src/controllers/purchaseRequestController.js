const mongoose = require('mongoose');
const PurchaseRequest = require('../models/PurchaseRequest');
const Listing = require('../models/Listing');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { success } = require('../utils/apiResponse');

const customerPopulate = { path: 'customerId', select: 'name profileImage email phone' };
const sellerPopulate = { path: 'sellerId', select: 'name profileImage email phone' };
const listingPopulate = { path: 'listingId', select: 'title price condition images transactionType' };

function recordRequestStatus(request, status, changedByUserId) {
  request.status = status;
  request.statusHistory.push({
    status,
    changedBy: changedByUserId,
    changedAt: new Date(),
  });
}

function emitStatusUpdate(app, request) {
  const io = app?.get('io');
  if (io) {
    io.to(`user:${request.customerId}`).emit('purchase-request:status', {
      requestId: String(request._id),
      status: request.status,
    });
    io.to(`user:${request.sellerId}`).emit('purchase-request:status', {
      requestId: String(request._id),
      status: request.status,
    });
  }
}

/**
 * Create a new purchase/rental request
 * POST /api/purchase-requests
 */
exports.createPurchaseRequest = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const {
      listingId,
      requestType,
      customerName,
      customerPhone,
      customerEmail,
      pickupDeliveryLocation,
      deliveryPreference,
      rentalStartDate,
      rentalEndDate,
      rentalDuration,
      additionalMessage,
      requestKey,
    } = req.body;

    // Validation
    if (!listingId || !requestType || !customerName || !customerPhone || !pickupDeliveryLocation) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: listingId, requestType, customerName, customerPhone, pickupDeliveryLocation',
      });
    }

    if (!['Buy', 'Rent'].includes(requestType)) {
      return res.status(400).json({ success: false, message: 'Invalid request type. Must be Buy or Rent' });
    }

    // Fetch listing
    const listing = await Listing.findById(listingId);
    if (!listing) {
      return res.status(404).json({ success: false, message: 'Listing not found' });
    }

    // Check listing is active and available
    if (!listing.isActive || listing.availability !== 'Available') {
      return res.status(400).json({ success: false, message: 'Listing is not available for booking' });
    }

    // Verify customer is not the listing owner
    if (listing.ownerId.equals(req.user._id)) {
      return res.status(400).json({ success: false, message: 'You cannot book your own listing' });
    }

    // Verify request type matches listing transaction type
    const expectedType = listing.transactionType === 'Sell' ? 'Buy' : 'Rent';
    if (requestType !== expectedType) {
      return res.status(400).json({
        success: false,
        message: `Request type must be '${expectedType}' for this listing`,
      });
    }

    // For rental requests, validate rental dates
    if (requestType === 'Rent') {
      if (!rentalStartDate || !rentalEndDate) {
        return res.status(400).json({
          success: false,
          message: 'Rental dates are required for Rent requests',
        });
      }

      const startDate = new Date(rentalStartDate);
      const endDate = new Date(rentalEndDate);
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (startDate < today) {
        return res.status(400).json({ success: false, message: 'Rental start date must be today or later' });
      }

      if (endDate <= startDate) {
        return res.status(400).json({ success: false, message: 'Rental end date must be after start date' });
      }
    }

    // Check for duplicate requests (using requestKey)
    if (requestKey) {
      const existingRequest = await PurchaseRequest.findOne({ requestKey });
      if (existingRequest) {
        return res.status(409).json({ success: false, message: 'This request was already submitted' });
      }
    }

    // Create purchase request
    const purchaseRequest = new PurchaseRequest({
      customerId: req.user._id,
      listingId,
      sellerId: listing.ownerId,
      requestType,
      status: 'Requested',
      productName: listing.title,
      productImage: listing.images?.[0] || '',
      productPrice: listing.price,
      customerName,
      customerPhone,
      customerEmail: customerEmail || req.user.email,
      pickupDeliveryLocation,
      deliveryPreference: requestType === 'Buy' ? (deliveryPreference || 'Pickup') : undefined,
      rentalStartDate: requestType === 'Rent' ? new Date(rentalStartDate) : null,
      rentalEndDate: requestType === 'Rent' ? new Date(rentalEndDate) : null,
      rentalDuration: requestType === 'Rent' ? rentalDuration : '',
      rentalPrice: requestType === 'Rent' ? listing.price : 0,
      additionalMessage,
      requestKey,
    });

    // Record initial status
    recordRequestStatus(purchaseRequest, 'Requested', req.user._id);

    try {
      await purchaseRequest.save();
    } catch (error) {
      if (error?.code === 11000) {
        return res.status(409).json({ success: false, message: 'This request was already submitted' });
      }
      throw error;
    }

    // Send notification to seller
    const sellerNotification = await Notification.create({
      userId: listing.ownerId,
      type: requestType === 'Buy' ? 'purchase.requested' : 'rental.requested',
      title: `New ${requestType === 'Buy' ? 'purchase' : 'rental'} request`,
      message: `${req.user.name} requested to ${requestType === 'Buy' ? 'buy' : 'rent'} "${listing.title}"`,
      relatedId: purchaseRequest._id,
    });

    const io = req.app?.get('io');
    if (io && sellerNotification) {
      io.to(`user:${listing.ownerId}`).emit('notification:new', sellerNotification.toObject());
    }

    // Populate response
    const populatedRequest = await PurchaseRequest.findById(purchaseRequest._id)
      .populate(customerPopulate)
      .populate(sellerPopulate)
      .populate(listingPopulate);

    return res.status(201).json({
      success: true,
      data: populatedRequest,
      message: `${requestType === 'Buy' ? 'Purchase' : 'Rental'} request submitted successfully`,
    });
  } catch (error) {
    console.error('Error creating purchase request:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to create request',
    });
  }
};

/**
 * Get user's purchase requests (as customer or seller)
 * GET /api/purchase-requests/my
 */
exports.getMyRequests = async (req, res) => {
  try {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    // Get requests where user is customer or seller
    const requests = await PurchaseRequest.find({
      $or: [{ customerId: req.user._id }, { sellerId: req.user._id }],
    })
      .populate(customerPopulate)
      .populate(sellerPopulate)
      .populate(listingPopulate)
      .sort({ createdAt: -1 });

    return success(res, requests);
  } catch (error) {
    console.error('Error fetching requests:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to fetch requests',
    });
  }
};

/**
 * Get single request details
 * GET /api/purchase-requests/:id
 */
exports.getRequest = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID' });
    }

    const request = await PurchaseRequest.findById(req.params.id)
      .populate(customerPopulate)
      .populate(sellerPopulate)
      .populate(listingPopulate);

    if (!request) {
      return res.status(404).json({ success: false, message: 'Request not found' });
    }

    // Authorization check
    if (!req.user._id.equals(request.customerId) && !req.user._id.equals(request.sellerId)) {
      return res.status(403).json({ success: false, message: 'Not authorized to view this request' });
    }

    return success(res, request);
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * Seller accepts or rejects a request
 * PATCH /api/purchase-requests/:id/status
 */
exports.updateRequestStatus = async (req, res) => {
  try {
    const { status } = req.body;
    const validStatuses = ['Accepted', 'Rejected', 'Ready for Pickup', 'Ready for Delivery', 'Completed'];

    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}`,
      });
    }

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID' });
    }

    const request = await PurchaseRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Request not found' });
    }

    // Only seller can update status
    if (!req.user._id.equals(request.sellerId)) {
      return res.status(403).json({
        success: false,
        message: 'Only the seller can update request status',
      });
    }

    // Cannot update completed or cancelled/rejected requests
    if (['Completed', 'Cancelled', 'Rejected'].includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot update a ${request.status.toLowerCase()} request`,
      });
    }

    recordRequestStatus(request, status, req.user._id);
    await request.save();

    // Send notification to customer
    const notification = await Notification.create({
      userId: request.customerId,
      type: 'purchase-request.status-changed',
      title: `Request ${status.toLowerCase()}`,
      message: `Your request for "${request.productName}" has been ${status.toLowerCase()}`,
      relatedId: request._id,
    });

    const io = req.app?.get('io');
    if (io) {
      io.to(`user:${request.customerId}`).emit('notification:new', notification.toObject());
      emitStatusUpdate(req.app, request);
    }

    const updatedRequest = await PurchaseRequest.findById(request._id)
      .populate(customerPopulate)
      .populate(sellerPopulate)
      .populate(listingPopulate);

    return success(res, updatedRequest, `Request status updated to ${status}`);
  } catch (error) {
    console.error('Error updating status:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to update status',
    });
  }
};

/**
 * Customer cancels a request (within 60-minute window)
 * PATCH /api/purchase-requests/:id/cancel
 */
exports.cancelRequest = async (req, res) => {
  try {
    const { reason } = req.body;

    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID' });
    }

    const request = await PurchaseRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Request not found' });
    }

    // Only customer can cancel
    if (!req.user._id.equals(request.customerId)) {
      return res.status(403).json({
        success: false,
        message: 'Only the customer can cancel this request',
      });
    }

    // Cannot cancel completed, rejected, or already cancelled requests
    if (['Completed', 'Rejected', 'Cancelled'].includes(request.status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel a ${request.status.toLowerCase()} request`,
      });
    }

    // Enforce 60-minute cancellation window
    const createdAt = request.createdAt ? new Date(request.createdAt).getTime() : NaN;
    if (!Number.isFinite(createdAt)) {
      return res.status(400).json({
        success: false,
        message: 'Request creation time is unavailable',
      });
    }

    const cancellationDeadline = createdAt + 60 * 60 * 1000; // 60 minutes in milliseconds
    if (Date.now() >= cancellationDeadline) {
      return res.status(400).json({
        success: false,
        message: 'The 60-minute cancellation window has ended',
      });
    }

    recordRequestStatus(request, 'Cancelled', req.user._id);
    request.cancellationReason = reason || 'Cancelled by customer';
    request.cancelledAt = new Date();
    await request.save();

    // Send notification to seller
    const notification = await Notification.create({
      userId: request.sellerId,
      type: 'purchase-request.cancelled',
      title: 'Request cancelled',
      message: `Customer cancelled the request for "${request.productName}"`,
      relatedId: request._id,
    });

    const io = req.app?.get('io');
    if (io) {
      io.to(`user:${request.sellerId}`).emit('notification:new', notification.toObject());
      emitStatusUpdate(req.app, request);
    }

    const updatedRequest = await PurchaseRequest.findById(request._id)
      .populate(customerPopulate)
      .populate(sellerPopulate)
      .populate(listingPopulate);

    return success(res, updatedRequest, 'Request cancelled successfully');
  } catch (error) {
    console.error('Error cancelling request:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to cancel request',
    });
  }
};
