const router = require('express').Router();
const protect = require('../middleware/authMiddleware');
const controller = require('../controllers/purchaseRequestController');

// Create purchase request (customer)
router.post('/', protect, controller.createPurchaseRequest);

// Get user's requests (as customer or seller)
router.get('/my', protect, controller.getMyRequests);

// Get single request
router.get('/:id', protect, controller.getRequest);

// Update request status (seller)
router.patch('/:id/status', protect, controller.updateRequestStatus);

// Cancel request (customer, within 60 minutes)
router.patch('/:id/cancel', protect, controller.cancelRequest);

module.exports = router;
