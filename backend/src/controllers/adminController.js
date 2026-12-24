const User = require('../models/User');
const Provider = require('../models/Provider');
const Booking = require('../models/Booking');
const Review = require('../models/Review');
const Service = require('../models/Service');
const Listing = require('../models/Listing');
const Payment = require('../models/Payment');
const Complaint = require('../models/Complaint');
const Feedback = require('../models/Feedback');
const ContactMessage = require('../models/ContactMessage');
const { districts, cities } = require('../data/odishaLocations');
const { success, failure } = require('../utils/apiResponse');
const cloudinary = require('../config/cloudinary');
const mongoose = require('mongoose');
const { getProviderCompletion, providerIsDiscoverable, requiredDocumentTypes } = require('../utils/providerCompletion');
const isProviderRole = require('../utils/isProviderRole');
const { bookingStatuses } = require('../utils/bookingLifecycle');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function parsePagination(query, defaultLimit = 15, maxLimit = 100) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

function parseDateFilter(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

exports.dashboard = async (req, res) => {
  const [users, customers, providers, bookings, pendingProviders, completedBookings, reviews,
         totalPayments, paidPayments, revenueAgg, pendingBookings, recentBookings,
         activeListings, activeServices, openComplaints, pendingFeedback, newContactMessages,
         verifiedProviders, rejectedProviders] = await Promise.all([
    User.countDocuments({ isSeedData: { $ne: true } }),
    User.countDocuments({ role: 'customer', isSeedData: { $ne: true } }),
    User.countDocuments({ role: { $in: ['provider', 'serviceProvider'] }, isSeedData: { $ne: true } }),
    Booking.countDocuments(),
    Provider.countDocuments({ verificationStatus: 'Pending', isSeedData: { $ne: true } }),
    Booking.countDocuments({ status: 'Completed' }),
    Review.countDocuments(),
    Payment.countDocuments(),
    Payment.countDocuments({ status: 'paid' }),
    Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: null, total: { $sum: '$totalAmount' } } }]),
    Booking.countDocuments({ status: { $in: ['Requested', 'Pending', 'Quoted'] } }),
    Booking.find().sort('-createdAt').limit(5)
      .populate('customerId', 'name')
      .populate('serviceId', 'title')
      .select('status createdAt')
      .lean(),
    Listing.countDocuments({ isActive: true, isSeedData: { $ne: true } }),
    Service.countDocuments({ isActive: true, isSeedData: { $ne: true } }),
    Complaint.countDocuments({ status: { $in: ['Open', 'In Review'] } }),
    Feedback.countDocuments({ status: 'Pending' }),
    ContactMessage.countDocuments({ status: 'New' }),
    Provider.countDocuments({ verificationStatus: 'Verified', isSeedData: { $ne: true } }),
    Provider.countDocuments({ verificationStatus: 'Rejected', isSeedData: { $ne: true } }),
  ]);
  const totalRevenue = revenueAgg[0]?.total ?? 0;
  return success(res, {
    users, customers, providers, bookings, pendingProviders, completedBookings, reviews,
    totalPayments, paidPayments, totalRevenue, pendingBookings, recentBookings,
    activeListings, activeServices, openComplaints, pendingFeedback, newContactMessages,
    verifiedProviders, rejectedProviders,
  });
};

exports.users = async (req, res) => {
  const filter = { isSeedData: { $ne: true } };
  if (req.query.role) {
    filter.role = isProviderRole(req.query.role) ? { $in: ['provider', 'serviceProvider'] } : req.query.role;
  }
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'suspended') filter.isActive = false;
  if (req.query.search && String(req.query.search).trim()) {
    const term = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$or = [{ name: term }, { email: term }];
  }
  if (req.query.paginate === 'true') {
    const { page, limit, skip } = parsePagination(req.query, 15, 100);
    const [items, total] = await Promise.all([
      User.find(filter).select('-password -isSeedData -oauthSubject -resetPasswordTokenHash -resetPasswordExpires')
        .sort('-createdAt').skip(skip).limit(limit).lean(),
      User.countDocuments(filter),
    ]);
    return success(res, { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
  }
  const users = await User.find(filter)
    .select('-password -isSeedData -oauthSubject -resetPasswordTokenHash -resetPasswordExpires')
    .sort('-createdAt')
    .lean();
  return success(res, users);
};

exports.providers = async (req, res) => {
  const filter = { isSeedData: { $ne: true } };
  const allowedStatuses = ['not_submitted', 'Pending', 'Verified', 'Rejected'];
  if (req.query.status && req.query.status !== 'All') {
    if (!allowedStatuses.includes(req.query.status)) {
      return failure(res, 'Invalid provider verification status filter', 400);
    }
    filter.verificationStatus = req.query.status;
  }
  if (req.query.city && String(req.query.city).trim()) {
    filter.city = new RegExp(`^${escapeRegex(String(req.query.city).trim())}`, 'i');
  }
  if (req.query.search && String(req.query.search).trim()) {
    const term = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    const matchingUserIds = await User.find({
      role: { $in: ['provider', 'serviceProvider'] },
      $or: [{ name: term }, { email: term }],
    }).distinct('_id');
    filter.$or = [
      { userId: { $in: matchingUserIds } },
      { city: term },
      { categories: term },
      { subcategory: term },
    ];
  }
  const { page, limit, skip } = parsePagination(req.query, 15, 100);
  const [rawProviders, total] = await Promise.all([
    Provider.find(filter)
      .select('-isSeedData -verificationDocuments')
      .populate('userId', 'name email profileImage isActive createdAt address')
      .sort('-updatedAt -createdAt')
      .skip(skip)
      .limit(limit)
      .lean(),
    Provider.countDocuments(filter),
  ]);
  const items = rawProviders.map((provider) => {
    const userDoc = provider.userId && typeof provider.userId === 'object' ? provider.userId : null;
    const completion = getProviderCompletion(provider, userDoc);
    const submittedDocs = (provider.privateVerificationDocuments || []).map((doc) => doc.verificationType);
    const safeUser = userDoc ? {
      _id: userDoc._id,
      name: userDoc.name,
      email: userDoc.email,
      profileImage: userDoc.profileImage,
      isActive: userDoc.isActive,
      createdAt: userDoc.createdAt,
    } : null;
    return {
      _id: provider._id,
      userId: safeUser,
      city: provider.city,
      district: provider.district,
      categories: provider.categories || [],
      subcategory: provider.subcategory || '',
      skills: provider.skills || [],
      experience: provider.experience,
      serviceRadius: provider.serviceRadius,
      availability: provider.availability,
      rating: provider.rating || 0,
      totalReviews: provider.totalReviews || 0,
      verificationStatus: provider.verificationStatus,
      verificationRejectionReason: provider.verificationRejectionReason || '',
      profileCompletionStatus: provider.profileCompletionStatus,
      isApproved: provider.isApproved,
      isDiscoverable: provider.isDiscoverable,
      verificationChecks: provider.verificationChecks || {},
      completionPercentage: completion.percentage,
      missingSections: completion.missing,
      submittedDocumentTypes: Array.from(new Set(submittedDocs)),
      createdAt: provider.createdAt,
      updatedAt: provider.updatedAt,
    };
  });
  return success(res, { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
};

exports.pendingProviders = async (req, res) => {
  const providers = await Provider.find({ verificationStatus: 'Pending', isSeedData: { $ne: true } })
    .select('-isSeedData -dateOfBirth -privateVerificationDocuments -verificationDocuments')
    .populate('userId', 'name email phone');
  return success(res, providers);
};

exports.verifyProvider = async (req, res) => {
  const provider = await Provider.findOne({ _id: req.params.id, isSeedData: { $ne: true } });
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found' });
  if (provider.verificationStatus !== 'Pending') {
    return res.status(400).json({ success: false, message: 'Provider has not submitted a verification request' });
  }
  const user = await User.findById(provider.userId);
  if (!user?.isActive) return res.status(400).json({ success: false, message: 'An inactive provider cannot be approved' });
  const completion = getProviderCompletion(provider, user);
  if (!completion.complete) {
    return res.status(400).json({ success: false, message: `Provider profile is incomplete: ${completion.missing.join(', ')}` });
  }
  const submittedTypes = new Set(provider.privateVerificationDocuments.map((document) => document.verificationType));
  if (!requiredDocumentTypes.every((type) => submittedTypes.has(type))) {
    return res.status(400).json({ success: false, message: 'Aadhaar and PAN documents must be submitted before approval' });
  }
  provider.verificationStatus = 'Verified';
  provider.verificationRejectionReason = '';
  provider.profileCompletionStatus = 'complete';
  provider.isApproved = true;
  provider.verificationChecks = {
    aadhaar: 'Verified',
    pan: 'Verified',
    identity: 'Verified',
    address: 'Verified',
    experience: 'Verified',
    documents: 'Verified',
  };
  provider.isDiscoverable = providerIsDiscoverable(provider, user);
  await provider.save();
  const result = provider.toObject();
  delete result.privateVerificationDocuments;
  delete result.verificationDocuments;
  return success(res, result, 'Provider verified');
};

exports.rejectProvider = async (req, res) => {
  const provider = await Provider.findOne({ _id: req.params.id, isSeedData: { $ne: true } });
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found' });
  if (provider.verificationStatus !== 'Pending') {
    return res.status(400).json({ success: false, message: 'Provider has not submitted a verification request' });
  }
  const reason = String(req.body.reason || '').trim();
  if (reason.length < 3 || reason.length > 1000) {
    return res.status(400).json({ success: false, message: 'Provide a rejection reason between 3 and 1000 characters' });
  }
  provider.verificationStatus = 'Rejected';
  provider.verificationRejectionReason = reason;
  provider.isApproved = false;
  provider.isDiscoverable = false;
  provider.verificationChecks = {
    aadhaar: 'Rejected',
    pan: 'Rejected',
    identity: 'Rejected',
    address: 'Rejected',
    experience: 'Rejected',
    documents: 'Rejected',
  };
  await provider.save();
  const result = provider.toObject();
  delete result.privateVerificationDocuments;
  delete result.verificationDocuments;
  return success(res, result, 'Provider rejected');
};

exports.providerVerificationDocuments = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid provider ID' });
  }
  if (!process.env.CLOUDINARY_CLOUD_NAME || !process.env.CLOUDINARY_API_KEY || !process.env.CLOUDINARY_API_SECRET) {
    return res.status(503).json({ success: false, message: 'Cloudinary is not configured' });
  }
  const provider = await Provider.findOne({ _id: req.params.id, isSeedData: { $ne: true } })
    .select('privateVerificationDocuments');
  if (!provider) return res.status(404).json({ success: false, message: 'Provider not found' });
  const expiresAt = Math.floor(Date.now() / 1000) + 300;
  const documents = provider.privateVerificationDocuments.map((document) => ({
    verificationType: document.verificationType,
    uploadedAt: document.uploadedAt,
    url: cloudinary.utils.private_download_url(document.publicId, document.format, {
      resource_type: document.resourceType,
      type: 'authenticated',
      expires_at: expiresAt,
      attachment: true,
    }),
  }));
  return success(res, documents);
};

exports.bookings = async (req, res) => {
  const filter = {};
  if (req.query.status) {
    if (typeof req.query.status !== 'string' || !bookingStatuses.includes(req.query.status)) {
      return res.status(400).json({ success: false, message: 'Invalid booking status filter' });
    }
    filter.status = req.query.status;
  }
  const from = req.query.from ? parseDateFilter(req.query.from) : null;
  const to = req.query.to ? parseDateFilter(req.query.to) : null;
  if ((req.query.from && !from) || (req.query.to && !to) || (from && to && from > to)) {
    return res.status(400).json({ success: false, message: 'Booking date filters must be valid dates with the start on or before the end' });
  }
  if (from || to) {
    filter.preferredDate = {};
    if (from) filter.preferredDate.$gte = from;
    if (to) {
      const endExclusive = new Date(to);
      endExclusive.setUTCDate(endExclusive.getUTCDate() + 1);
      filter.preferredDate.$lt = endExclusive;
    }
  }
  if (req.query.category) {
    if (typeof req.query.category !== 'string' || req.query.category.length > 100) {
      return res.status(400).json({ success: false, message: 'Invalid service category filter' });
    }
    const serviceIds = await Service.find({ category: req.query.category }).distinct('_id');
    filter.serviceId = { $in: serviceIds };
  }
  for (const [parameter, roleName, bookingField] of [
    ['customer', 'customer', 'customerId'],
    ['provider', 'provider', 'providerId'],
  ]) {
    const value = req.query[parameter];
    if (!value) continue;
    if (typeof value !== 'string' || value.trim().length > 100) {
      return res.status(400).json({ success: false, message: `Invalid ${parameter} filter` });
    }
    const term = value.trim();
    const matchingUsers = mongoose.Types.ObjectId.isValid(term)
      ? [term]
      : await User.find({
        ...(roleName === 'customer' ? { role: roleName } : { role: { $in: ['provider', 'serviceProvider'] } }),
        $or: [
          { name: new RegExp(escapeRegex(term), 'i') },
          { email: new RegExp(escapeRegex(term), 'i') },
        ],
      }).distinct('_id');
    if (bookingField === 'customerId') {
      filter.customerId = { $in: matchingUsers };
    } else {
      const providerFilter = mongoose.Types.ObjectId.isValid(term)
        ? { $or: [{ _id: term }, { userId: { $in: matchingUsers } }] }
        : { userId: { $in: matchingUsers } };
      filter.providerId = { $in: await Provider.find(providerFilter).distinct('_id') };
    }
  }
  const query = Booking.find(filter)
    .populate('customerId', 'name email profileImage')
    .populate({ path: 'providerId', select: '-privateVerificationDocuments -verificationDocuments -dateOfBirth -verificationChecks -detailedVerificationRequired -verificationRejectionReason -paymentSetupStatus', populate: { path: 'userId', select: 'name email profileImage' } })
    .populate('serviceId', 'title category price priceType')
    .populate('quotationId', 'amount description estimatedDuration')
    .sort('-preferredDate -createdAt');
  if (req.query.paginate === 'true') {
    const { page, limit, skip } = parsePagination(req.query, 15, 100);
    const [items, total] = await Promise.all([
      query.skip(skip).limit(limit).lean(),
      Booking.countDocuments(filter),
    ]);
    return success(res, { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
  }
  const bookings = await query;
  return success(res, bookings);
};

exports.listings = async (req, res) => {
  const filter = { isSeedData: { $ne: true } };
  if (req.query.category && String(req.query.category).trim()) filter.category = String(req.query.category).trim();
  if (req.query.transactionType && ['Sell', 'Rent'].includes(req.query.transactionType)) {
    filter.transactionType = req.query.transactionType;
  }
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  if (req.query.city && String(req.query.city).trim()) {
    filter['location.city'] = new RegExp(`^${escapeRegex(String(req.query.city).trim())}$`, 'i');
  }
  if (req.query.search && String(req.query.search).trim()) {
    const term = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$or = [{ title: term }, { description: term }, { category: term }, { 'location.city': term }];
  }
  const { page, limit, skip } = parsePagination(req.query, 15, 100);
  const [items, total] = await Promise.all([
    Listing.find(filter)
      .select('-isSeedData -seedKey')
      .populate('ownerId', 'name email profileImage')
      .sort('-createdAt')
      .skip(skip)
      .limit(limit)
      .lean(),
    Listing.countDocuments(filter),
  ]);
  return success(res, { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
};

exports.setListingStatus = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return failure(res, 'Invalid listing ID', 400);
  }
  if (typeof req.body.isActive !== 'boolean') {
    return failure(res, 'isActive must be boolean', 400);
  }
  const listing = await Listing.findByIdAndUpdate(
    req.params.id,
    { isActive: req.body.isActive },
    { returnDocument: 'after' },
  ).select('-isSeedData -seedKey').populate('ownerId', 'name email profileImage');
  if (!listing) return failure(res, 'Listing not found', 404);
  return success(res, listing, `Listing ${req.body.isActive ? 'activated' : 'deactivated'}`);
};

exports.services = async (req, res) => {
  const filter = { isSeedData: { $ne: true } };
  if (req.query.category && String(req.query.category).trim()) filter.category = String(req.query.category).trim();
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;
  if (req.query.location && String(req.query.location).trim()) {
    filter.location = new RegExp(`^${escapeRegex(String(req.query.location).trim())}`, 'i');
  }
  if (req.query.search && String(req.query.search).trim()) {
    const term = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$or = [{ title: term }, { description: term }, { category: term }, { location: term }];
  }
  const { page, limit, skip } = parsePagination(req.query, 15, 100);
  const [items, total] = await Promise.all([
    Service.find(filter)
      .select('-isSeedData -seedKey')
      .populate({
        path: 'providerId',
        select: 'city district verificationStatus isApproved isDiscoverable',
        populate: { path: 'userId', select: 'name email profileImage' },
      })
      .sort('-createdAt')
      .skip(skip)
      .limit(limit)
      .lean(),
    Service.countDocuments(filter),
  ]);
  return success(res, { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
};

exports.setServiceStatus = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return failure(res, 'Invalid service ID', 400);
  }
  if (typeof req.body.isActive !== 'boolean') {
    return failure(res, 'isActive must be boolean', 400);
  }
  const service = await Service.findByIdAndUpdate(
    req.params.id,
    { isActive: req.body.isActive },
    { returnDocument: 'after' },
  ).select('-isSeedData -seedKey').populate({
    path: 'providerId',
    select: 'city district verificationStatus isApproved isDiscoverable',
    populate: { path: 'userId', select: 'name email profileImage' },
  });
  if (!service) return failure(res, 'Service not found', 404);
  return success(res, service, `Service ${req.body.isActive ? 'published' : 'paused'}`);
};

exports.reviews = async (req, res) => {
  const filter = {};
  if (req.query.rating) {
    const ratingNum = Number(req.query.rating);
    if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return failure(res, 'Rating filter must be between 1 and 5', 400);
    }
    filter.rating = ratingNum;
  }
  if (req.query.search && String(req.query.search).trim()) {
    const term = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    const matchingUsers = await User.find({ $or: [{ name: term }, { email: term }] }).distinct('_id');
    const matchingProviders = await Provider.find({ userId: { $in: matchingUsers } }).distinct('_id');
    filter.$or = [
      { comment: term },
      { customerId: { $in: matchingUsers } },
      { providerId: { $in: matchingProviders } },
    ];
  }
  const query = Review.find(filter)
    .populate('customerId', 'name email')
    .populate({ path: 'providerId', select: 'city rating totalReviews', populate: { path: 'userId', select: 'name' } })
    .populate('bookingId', 'status preferredDate')
    .sort('-createdAt');
  if (req.query.paginate === 'true') {
    const { page, limit, skip } = parsePagination(req.query, 15, 100);
    const [items, total] = await Promise.all([
      query.skip(skip).limit(limit).lean(),
      Review.countDocuments(filter),
    ]);
    return success(res, { items, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
  }
  const reviews = await query;
  return success(res, reviews);
};

exports.deleteReview = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return failure(res, 'Invalid review ID', 400);
  }
  const review = await Review.findByIdAndDelete(req.params.id);
  if (!review) return failure(res, 'Review not found', 404);
  const stats = await Review.aggregate([
    { $match: { providerId: review.providerId } },
    { $group: { _id: '$providerId', average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  await Provider.findByIdAndUpdate(review.providerId, {
    rating: stats[0] ? Math.round(stats[0].average * 10) / 10 : 0,
    totalReviews: stats[0]?.count || 0,
  });
  return success(res, { id: review._id }, 'Review removed');
};

exports.setUserStatus = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return failure(res, 'Invalid user ID', 400);
  }
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  if (typeof req.body.isActive !== 'boolean') return res.status(400).json({ success: false, message: 'isActive must be boolean' });
  if (String(user._id) === String(req.user._id) && req.body.isActive === false) {
    return failure(res, 'You cannot suspend your own admin account', 400);
  }
  user.isActive = req.body.isActive;
  await user.save();
  if (isProviderRole(user.role)) {
    const provider = await Provider.findOne({ userId: user._id });
    if (provider) {
      provider.isDiscoverable = providerIsDiscoverable(provider, user);
      await provider.save();
    }
  }
  return success(res, { id: user._id, isActive: user.isActive }, 'User status updated');
};

// ── Admin: all payments ───────────────────────────────────────────────────────
exports.payments = async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search && String(req.query.search).trim()) {
    const term = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$or = [{ transactionId: term }, { invoiceNumber: term }, { methodDetail: term }];
  }
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) {
      const endDate = new Date(req.query.to);
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(req.query.to))) {
        endDate.setUTCHours(23, 59, 59, 999);
      }
      filter.createdAt.$lte = endDate;
    }
  }
  const { page, limit, skip } = parsePagination(req.query, 20, 100);
  const [payments, total] = await Promise.all([
    Payment.find(filter)
      .populate('customerId', 'name email')
      .populate('serviceId',  'title category')
      .populate('bookingId',  'status')
      .sort('-createdAt')
      .skip(skip)
      .limit(limit)
      .lean(),
    Payment.countDocuments(filter),
  ]);
  return success(res, { payments, total, page, limit, totalPages: Math.max(1, Math.ceil(total / limit)) });
};

// ── Admin: single payment detail ─────────────────────────────────────────────
exports.getPayment = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return failure(res, 'Invalid payment ID', 400);
  }
  const payment = await Payment.findById(req.params.id)
    .populate('customerId', 'name email')
    .populate('serviceId',  'title category price')
    .populate('bookingId',  'status description preferredDate location')
    .populate({ path: 'providerId', select: 'city', populate: { path: 'userId', select: 'name email' } })
    .lean();
  if (!payment) return failure(res, 'Payment not found', 404);
  return success(res, payment);
};

// ── Admin: complaints ─────────────────────────────────────────────────────────
exports.complaints = async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search && String(req.query.search).trim()) {
    const term = new RegExp(escapeRegex(String(req.query.search).trim()), 'i');
    filter.$or = [{ subject: term }, { description: term }];
  }
  const complaints = await Complaint.find(filter)
    .populate('customerId', 'name email')
    .populate('bookingId',  'status description')
    .sort('-createdAt')
    .lean();
  return success(res, complaints);
};

// ── Admin: update complaint status ────────────────────────────────────────────
exports.updateComplaint = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return failure(res, 'Invalid complaint ID', 400);
  }
  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) return failure(res, 'Complaint not found', 404);
  const allowed = ['Open', 'In Review', 'Resolved', 'Rejected'];
  if (!allowed.includes(req.body.status)) return failure(res, 'Invalid status', 400);
  complaint.status     = req.body.status;
  if (req.body.adminNotes !== undefined) {
    complaint.adminNotes = String(req.body.adminNotes).trim().slice(0, 2000);
  }
  await complaint.save();
  return success(res, complaint, 'Complaint updated');
};

// ── Admin: update contact message status ──────────────────────────────────────
exports.updateContactStatus = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return failure(res, 'Invalid message ID', 400);
  }
  const allowed = ['New', 'Reviewed', 'Resolved'];
  if (!allowed.includes(req.body.status)) {
    return failure(res, 'Invalid message status', 400);
  }
  const message = await ContactMessage.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { returnDocument: 'after', runValidators: true },
  );
  if (!message) return failure(res, 'Contact message not found', 404);
  return success(res, message, 'Message status updated');
};

// ── Admin: locations summary with live DB counts ──────────────────────────────
exports.locationsSummary = async (req, res) => {
  const [listingCounts, serviceCounts, providerCounts] = await Promise.all([
    Listing.aggregate([
      { $match: { isActive: true, isSeedData: { $ne: true } } },
      { $group: { _id: '$location.city', count: { $sum: 1 } } },
    ]),
    Service.aggregate([
      { $match: { isActive: true, isSeedData: { $ne: true } } },
      { $group: { _id: '$location', count: { $sum: 1 } } },
    ]),
    Provider.aggregate([
      { $match: { verificationStatus: 'Verified', isSeedData: { $ne: true } } },
      { $group: { _id: '$city', count: { $sum: 1 } } },
    ]),
  ]);

  const mapByCity = (rows) => {
    const map = new Map();
    for (const row of rows) {
      if (!row._id) continue;
      const key = String(row._id).split(',')[0].trim().toLowerCase();
      map.set(key, (map.get(key) || 0) + row.count);
    }
    return map;
  };
  const listingMap = mapByCity(listingCounts);
  const serviceMap = mapByCity(serviceCounts);
  const providerMap = mapByCity(providerCounts);

  const enrichedCities = cities.map((city) => {
    const key = city.name.toLowerCase();
    return {
      ...city,
      listings: listingMap.get(key) || 0,
      services: serviceMap.get(key) || 0,
      providers: providerMap.get(key) || 0,
    };
  });

  return success(res, {
    state: 'Odisha',
    districts,
    cities: enrichedCities,
    totals: {
      districts: districts.length,
      cities: enrichedCities.length,
      activeListings: enrichedCities.reduce((sum, c) => sum + c.listings, 0),
      activeServices: enrichedCities.reduce((sum, c) => sum + c.services, 0),
      verifiedProviders: enrichedCities.reduce((sum, c) => sum + c.providers, 0),
    },
  });
};

// ── Admin: analytics (revenue over time, bookings by status, distributions) ───
exports.analytics = async (req, res) => {
  const [revenueByMonth, bookingsByStatus, topServices, usersByRole, providersByStatus, paymentSummary, listingsByCategory] = await Promise.all([
    Payment.aggregate([
      { $match: { status: 'paid' } },
      { $group: {
        _id: { year: { $year: { $ifNull: ['$paidAt', '$createdAt'] } }, month: { $month: { $ifNull: ['$paidAt', '$createdAt'] } } },
        revenue: { $sum: '$totalAmount' },
        count:   { $sum: 1 },
      }},
      { $sort: { '_id.year': 1, '_id.month': 1 } },
      { $limit: 12 },
    ]),
    Booking.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]),
    Booking.aggregate([
      { $group: { _id: '$serviceId', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'services', localField: '_id', foreignField: '_id', as: 'service' } },
      { $unwind: { path: '$service', preserveNullAndEmptyArrays: true } },
      { $project: { _id: 0, serviceTitle: '$service.title', category: '$service.category', count: 1 } },
    ]),
    User.aggregate([
      { $match: { isSeedData: { $ne: true } } },
      { $group: { _id: '$role', count: { $sum: 1 } } },
    ]),
    Provider.aggregate([
      { $match: { isSeedData: { $ne: true } } },
      { $group: { _id: '$verificationStatus', count: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 }, amount: { $sum: '$totalAmount' } } },
    ]),
    Listing.aggregate([
      { $match: { isActive: true, isSeedData: { $ne: true } } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 6 },
    ]),
  ]);
  return success(res, {
    revenueByMonth,
    bookingsByStatus,
    topServices,
    usersByRole,
    providersByStatus,
    paymentSummary,
    listingsByCategory,
  });
};
