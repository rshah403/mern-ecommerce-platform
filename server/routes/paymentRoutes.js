const router = require('express').Router();
const express = require('express');
const { body } = require('express-validator');
const {
  createCheckoutSession,
  confirmPayment,
  handleWebhook,
  getPaymentHistory
} = require('../controllers/paymentController');
const { verifyToken } = require('../middleware/authMiddleware');

router.post(
  '/webhook',
  express.raw({ type: 'application/json' }),
  (req, res, next) => {
    req.rawBody = req.body;
    next();
  },
  handleWebhook
);

router.use(verifyToken);

router.post('/create-checkout-session', createCheckoutSession);

router.post('/confirm-payment',
  body('sessionId').notEmpty().withMessage('Session ID is required'),
  confirmPayment
);

router.get('/history', getPaymentHistory);

module.exports = router;