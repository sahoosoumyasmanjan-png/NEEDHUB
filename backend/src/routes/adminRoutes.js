const router = require('express').Router();
const protect = require('../middleware/authMiddleware');
const role = require('../middleware/roleMiddleware');
const controller = require('../controllers/adminController');

router.use(protect, role('admin'));
router.get('/dashboard', controller.dashboard);
router.get('/users', controller.users);
router.patch('/users/:id/status', controller.setUserStatus);
// Providers
router.get('/providers', controller.providers);
router.get('/providers/pending', controller.pendingProviders);
router.get('/providers/:id/documents', controller.providerVerificationDocuments);
router.patch('/providers/:id/verify', controller.verifyProvider);
router.patch('/providers/:id/reject', controller.rejectProvider);
// Listings & Services moderation
router.get('/listings', controller.listings);
router.patch('/listings/:id/status', controller.setListingStatus);
router.get('/services', controller.services);
router.patch('/services/:id/status', controller.setServiceStatus);
// Bookings
router.get('/bookings', controller.bookings);
// Reviews
router.get('/reviews', controller.reviews);
router.delete('/reviews/:id', controller.deleteReview);
// Locations summary
router.get('/locations/summary', controller.locationsSummary);
// Payment management
router.get('/payments', controller.payments);
router.get('/payments/:id', controller.getPayment);
// Complaints & Contact status
router.get('/complaints', controller.complaints);
router.patch('/complaints/:id', controller.updateComplaint);
router.patch('/contact/:id/status', controller.updateContactStatus);
// Analytics
router.get('/analytics', controller.analytics);
module.exports = router;
