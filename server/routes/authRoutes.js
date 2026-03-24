const router = require('express').Router();
const { body } = require('express-validator');
const { signUp, signIn, refreshToken, signOut, getMe } = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');

const signUpValidation = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Invalid email format')
    .normalizeEmail(),
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
    .matches(/\d/).withMessage('Password must contain at least one number')
];

const signInValidation = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Invalid email format')
    .normalizeEmail(),
  body('password')
    .notEmpty().withMessage('Password is required')
];

router.post('/signup', signUpValidation, signUp);
router.post('/signin', signInValidation, signIn);
router.post('/refresh', refreshToken);
router.post('/signout', verifyToken, signOut);
router.get('/me', verifyToken, getMe);

module.exports = router;