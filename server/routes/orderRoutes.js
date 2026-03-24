const router = require('express').Router();
const { body } = require('express-validator');
const {
  createOrder,
  getMyOrders,
  getOrderById,
  updateOrderStatus,
  getAllOrders,
  getOrderStats
} = require('../controllers/orderController');
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');

const createOrderValidation = [
  body('shippingAddress.name').notEmpty().withMessage('Shipping name is required'),
  body('shippingAddress.street').notEmpty().withMessage('Street address is required'),
  body('shippingAddress.city').notEmpty().withMessage('City is required'),
  body('shippingAddress.state').notEmpty().withMessage('State is required'),
  body('shippingAddress.country').notEmpty().withMessage('Country is required'),
  body('shippingAddress.zipCode').notEmpty().withMessage('Zip code is required'),
  body('shippingAddress.phone').notEmpty().withMessage('Phone number is required'),
  body('paymentInfo.method').isIn(['card', 'paypal', 'stripe']).withMessage('Invalid payment method')
];

const updateStatusValidation = [
  body('status')
    .isIn(['pending', 'processing', 'paid', 'shipped', 'delivered', 'cancelled', 'refunded'])
    .withMessage('Invalid order status')
];

router.use(verifyToken);

router.post('/', createOrderValidation, createOrder);
router.get('/my-orders', getMyOrders);
router.get('/:id', getOrderById);

router.get(
  '/',
  authorizeRoles('admin'),
  getAllOrders
);

router.put(
  '/:id/status',
  authorizeRoles('admin'),
  updateStatusValidation,
  updateOrderStatus
);

router.get(
  '/stats/summary',
  authorizeRoles('admin'),
  getOrderStats
);

module.exports = router;