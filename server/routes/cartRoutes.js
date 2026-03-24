const router = require('express').Router();
const { body } = require('express-validator');
const {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
  applyCoupon,
  validateCart
} = require('../controllers/cartController');
const { verifyToken } = require('../middleware/authMiddleware');

const addToCartValidation = [
  body('productId')
    .notEmpty().withMessage('Product ID is required')
    .isMongoId().withMessage('Invalid product ID'),
  body('quantity')
    .optional()
    .isInt({ min: 1 }).withMessage('Quantity must be at least 1')
];

const updateCartValidation = [
  body('quantity')
    .notEmpty().withMessage('Quantity is required')
    .isInt({ min: 1 }).withMessage('Quantity must be at least 1')
];

const couponValidation = [
  body('couponCode')
    .trim()
    .notEmpty().withMessage('Coupon code is required')
];

router.use(verifyToken);

router.get('/', getCart);
router.post('/add', addToCartValidation, addToCart);
router.put('/item/:productId', updateCartValidation, updateCartItem);
router.delete('/item/:productId', removeFromCart);
router.delete('/clear', clearCart);
router.post('/coupon', couponValidation, applyCoupon);
router.post('/validate', validateCart);

module.exports = router;