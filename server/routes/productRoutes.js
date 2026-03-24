const router = require('express').Router();
const { body } = require('express-validator');
const { upload } = require('../config/cloudinary');
const {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  addProductReview,
  getFeaturedProducts,
  getProductCategories
} = require('../controllers/productController');
const { verifyToken, authorizeRoles, optionalAuth } = require('../middleware/authMiddleware');

const productValidation = [
  body('name')
    .trim()
    .notEmpty().withMessage('Product name is required')
    .isLength({ max: 100 }).withMessage('Product name cannot exceed 100 characters'),
  body('description')
    .trim()
    .notEmpty().withMessage('Product description is required')
    .isLength({ max: 2000 }).withMessage('Description cannot exceed 2000 characters'),
  body('price')
    .isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('category')
    .notEmpty().withMessage('Category is required')
    .isIn(['electronics', 'clothing', 'books', 'home', 'sports', 'toys', 'beauty', 'food', 'other']),
  body('stock')
    .isInt({ min: 0 }).withMessage('Stock must be a non-negative integer')
];

const reviewValidation = [
  body('rating')
    .isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('comment')
    .trim()
    .notEmpty().withMessage('Review comment is required')
    .isLength({ max: 500 }).withMessage('Review cannot exceed 500 characters')
];

router.get('/', optionalAuth, getAllProducts);
router.get('/featured', getFeaturedProducts);
router.get('/categories', getProductCategories);
router.get('/:id', optionalAuth, getProductById);

router.post(
  '/',
  verifyToken,
  authorizeRoles('admin'),
  upload.array('images', 5),
  productValidation,
  createProduct
);

router.put(
  '/:id',
  verifyToken,
  authorizeRoles('admin'),
  upload.array('images', 5),
  updateProduct
);

router.delete(
  '/:id',
  verifyToken,
  authorizeRoles('admin'),
  deleteProduct
);

router.post(
  '/:id/reviews',
  verifyToken,
  reviewValidation,
  addProductReview
);

module.exports = router;