const stripe = process.env.STRIPE_SECRET_KEY ? require('stripe')(process.env.STRIPE_SECRET_KEY) : null;
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const { asyncHandler, AppError } = require('../middleware/errorMiddleware');

const createCheckoutSession = asyncHandler(async (req, res) => {
  if (!stripe) {
    throw new AppError('Payment system is not configured. Please contact support.', 503);
  }

  const cart = await Cart.findOne({ user: req.user.id }).populate('items.product');

  if (!cart || cart.items.length === 0) {
    throw new AppError('Cart is empty', 400);
  }

  const lineItems = cart.items.map(item => ({
    price_data: {
      currency: 'usd',
      product_data: {
        name: item.product.name,
        images: [item.product.images[0]?.url],
        metadata: {
          productId: item.product._id.toString()
        }
      },
      unit_amount: Math.round(item.price * 100)
    },
    quantity: item.quantity
  }));

  const subtotal = cart.totalPrice - cart.discount;
  const tax = subtotal * 0.1;
  const shipping = subtotal > 100 ? 0 : 10;

  if (tax > 0) {
    lineItems.push({
      price_data: {
        currency: 'usd',
        product_data: {
          name: 'Tax'
        },
        unit_amount: Math.round(tax * 100)
      },
      quantity: 1
    });
  }

  if (shipping > 0) {
    lineItems.push({
      price_data: {
        currency: 'usd',
        product_data: {
          name: 'Shipping'
        },
        unit_amount: Math.round(shipping * 100)
      },
      quantity: 1
    });
  }

  const session = await stripe.checkout.sessions.create({
    payment_method_types: ['card'],
    line_items: lineItems,
    mode: 'payment',
    success_url: `${process.env.CLIENT_URL}/checkout/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${process.env.CLIENT_URL}/checkout/cancel`,
    customer_email: req.user.email,
    metadata: {
      userId: req.user.id,
      cartId: cart._id.toString()
    },
    shipping_address_collection: {
      allowed_countries: ['US', 'CA', 'GB', 'AU']
    }
  });

  res.json({
    success: true,
    sessionId: session.id,
    url: session.url
  });
});

const confirmPayment = asyncHandler(async (req, res) => {
  if (!stripe) {
    throw new AppError('Payment system is not configured. Please contact support.', 503);
  }

  const { sessionId } = req.body;

  const session = await stripe.checkout.sessions.retrieve(sessionId);

  if (!session) {
    throw new AppError('Invalid session', 400);
  }

  if (session.payment_status !== 'paid') {
    throw new AppError('Payment not completed', 400);
  }

  const existingOrder = await Order.findOne({ stripeSessionId: sessionId });
  if (existingOrder) {
    return res.json({
      success: true,
      message: 'Order already processed',
      order: existingOrder
    });
  }

  const cart = await Cart.findById(session.metadata.cartId).populate('items.product');

  if (!cart) {
    throw new AppError('Cart not found', 404);
  }

  const shippingAddress = {
    name: session.shipping_details?.name || session.customer_details?.name,
    street: session.shipping_details?.address?.line1,
    city: session.shipping_details?.address?.city,
    state: session.shipping_details?.address?.state,
    country: session.shipping_details?.address?.country,
    zipCode: session.shipping_details?.address?.postal_code,
    phone: session.customer_details?.phone || 'Not provided'
  };

  const orderItems = cart.items.map(item => ({
    product: item.product._id,
    name: item.product.name,
    price: item.price,
    quantity: item.quantity,
    image: item.product.images[0]?.url
  }));

  const order = await Order.create({
    user: session.metadata.userId,
    items: orderItems,
    shippingAddress,
    paymentInfo: {
      method: 'stripe',
      transactionId: session.payment_intent,
      status: 'completed'
    },
    itemsPrice: cart.totalPrice - cart.discount,
    taxPrice: (cart.totalPrice - cart.discount) * 0.1,
    shippingPrice: cart.totalPrice > 100 ? 0 : 10,
    totalPrice: session.amount_total / 100,
    orderStatus: 'paid',
    stripeSessionId: sessionId,
    stripePaymentIntentId: session.payment_intent
  });

  for (const item of cart.items) {
    const product = item.product;
    product.stock -= item.quantity;
    await product.save();
  }

  await cart.clearCart();

  res.json({
    success: true,
    message: 'Payment confirmed and order created',
    order
  });
});

const handleWebhook = asyncHandler(async (req, res) => {
  if (!stripe) {
    return res.status(503).json({ error: 'Payment system not configured' });
  }

  const sig = req.headers['stripe-signature'];
  const endpointSecret = process.env.STRIPE_WEBHOOK_SECRET;

  let event;

  try {
    event = stripe.webhooks.constructEvent(req.rawBody, sig, endpointSecret);
  } catch (err) {
    console.error('Webhook signature verification failed:', err);
    return res.status(400).send(`Webhook Error: ${err.message}`);
  }

  switch (event.type) {
    case 'checkout.session.completed':
      const session = event.data.object;

      if (session.payment_status === 'paid') {
        const order = await Order.findOne({ stripeSessionId: session.id });
        if (order && order.orderStatus === 'pending') {
          order.orderStatus = 'paid';
          order.paymentInfo.status = 'completed';
          await order.save();
        }
      }
      break;

    case 'payment_intent.succeeded':
      const paymentIntent = event.data.object;
      const orderWithIntent = await Order.findOne({
        stripePaymentIntentId: paymentIntent.id
      });
      if (orderWithIntent) {
        orderWithIntent.paymentInfo.status = 'completed';
        await orderWithIntent.save();
      }
      break;

    case 'payment_intent.payment_failed':
      const failedPaymentIntent = event.data.object;
      const failedOrder = await Order.findOne({
        stripePaymentIntentId: failedPaymentIntent.id
      });
      if (failedOrder) {
        failedOrder.paymentInfo.status = 'failed';
        failedOrder.orderStatus = 'cancelled';
        await failedOrder.save();
      }
      break;

    default:
      console.log(`Unhandled event type: ${event.type}`);
  }

  res.json({ received: true });
});

const getPaymentHistory = asyncHandler(async (req, res) => {
  const orders = await Order.find({
    user: req.user.id,
    'paymentInfo.status': 'completed'
  })
    .select('orderNumber totalPrice paymentInfo createdAt')
    .sort('-createdAt')
    .limit(20);

  res.json({
    success: true,
    payments: orders
  });
});

module.exports = {
  createCheckoutSession,
  confirmPayment,
  handleWebhook,
  getPaymentHistory
};