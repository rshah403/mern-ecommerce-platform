const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { asyncHandler, AppError } = require('../middleware/errorMiddleware');

const createOrder = asyncHandler(async (req, res) => {
  const { shippingAddress, paymentInfo, stripeSessionId } = req.body;

  const cart = await Cart.findOne({ user: req.user.id }).populate('items.product');

  if (!cart || cart.items.length === 0) {
    throw new AppError('Cart is empty', 400);
  }

  for (const item of cart.items) {
    const product = await Product.findById(item.product._id);
    if (product.stock < item.quantity) {
      throw new AppError(`Insufficient stock for ${product.name}`, 400);
    }
  }

  const orderItems = cart.items.map(item => ({
    product: item.product._id,
    name: item.product.name,
    price: item.price,
    quantity: item.quantity,
    image: item.product.images[0]?.url
  }));

  const order = await Order.create({
    user: req.user.id,
    items: orderItems,
    shippingAddress,
    paymentInfo,
    itemsPrice: cart.totalPrice - cart.discount,
    taxPrice: (cart.totalPrice - cart.discount) * 0.1,
    shippingPrice: cart.totalPrice > 100 ? 0 : 10,
    totalPrice: 0,
    stripeSessionId
  });

  order.calculateTotalPrice();
  await order.save();

  for (const item of cart.items) {
    const product = await Product.findById(item.product._id);
    product.stock -= item.quantity;
    await product.save();
  }

  await cart.clearCart();

  res.status(201).json({
    success: true,
    message: 'Order created successfully',
    order
  });
});

const getMyOrders = asyncHandler(async (req, res) => {
  const { page = 1, limit = 10 } = req.query;
  const skip = (page - 1) * limit;

  const orders = await Order.find({ user: req.user.id })
    .sort('-createdAt')
    .limit(limit * 1)
    .skip(skip)
    .populate('items.product', 'name images');

  const total = await Order.countDocuments({ user: req.user.id });

  res.json({
    success: true,
    orders,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

const getOrderById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const order = await Order.findById(id)
    .populate('user', 'name email')
    .populate('items.product', 'name images');

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (order.user._id.toString() !== req.user.id && req.user.role !== 'admin') {
    throw new AppError('Unauthorized to view this order', 403);
  }

  res.json({
    success: true,
    order
  });
});

const updateOrderStatus = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status, trackingNumber, carrier } = req.body;

  const order = await Order.findById(id);

  if (!order) {
    throw new AppError('Order not found', 404);
  }

  if (order.orderStatus === 'delivered') {
    throw new AppError('Order has already been delivered', 400);
  }

  if (order.orderStatus === 'cancelled') {
    throw new AppError('Order has been cancelled', 400);
  }

  order.orderStatus = status;

  if (status === 'shipped' && trackingNumber) {
    order.trackingNumber = trackingNumber;
    order.carrier = carrier;
  }

  if (status === 'delivered') {
    order.deliveredAt = new Date();
    order.paymentInfo.status = 'completed';
  }

  if (status === 'cancelled') {
    order.cancelledAt = new Date();
    order.cancellationReason = req.body.reason;

    for (const item of order.items) {
      const product = await Product.findById(item.product);
      if (product) {
        product.stock += item.quantity;
        await product.save();
      }
    }
  }

  await order.save();

  res.json({
    success: true,
    message: 'Order status updated',
    order
  });
});

const getAllOrders = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 10,
    status,
    startDate,
    endDate
  } = req.query;

  const query = {};

  if (status) {
    query.orderStatus = status;
  }

  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) query.createdAt.$gte = new Date(startDate);
    if (endDate) query.createdAt.$lte = new Date(endDate);
  }

  const skip = (page - 1) * limit;

  const orders = await Order.find(query)
    .sort('-createdAt')
    .limit(limit * 1)
    .skip(skip)
    .populate('user', 'name email')
    .populate('items.product', 'name');

  const total = await Order.countDocuments(query);

  res.json({
    success: true,
    orders,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

const getOrderStats = asyncHandler(async (req, res) => {
  const totalOrders = await Order.countDocuments();
  const pendingOrders = await Order.countDocuments({ orderStatus: 'pending' });
  const deliveredOrders = await Order.countDocuments({ orderStatus: 'delivered' });
  const cancelledOrders = await Order.countDocuments({ orderStatus: 'cancelled' });

  const revenue = await Order.aggregate([
    { $match: { orderStatus: { $nin: ['cancelled', 'refunded'] } } },
    { $group: { _id: null, total: { $sum: '$totalPrice' } } }
  ]);

  const monthlyRevenue = await Order.aggregate([
    { $match: { orderStatus: { $nin: ['cancelled', 'refunded'] } } },
    {
      $group: {
        _id: {
          year: { $year: '$createdAt' },
          month: { $month: '$createdAt' }
        },
        revenue: { $sum: '$totalPrice' },
        orders: { $sum: 1 }
      }
    },
    { $sort: { '_id.year': -1, '_id.month': -1 } },
    { $limit: 12 }
  ]);

  res.json({
    success: true,
    stats: {
      totalOrders,
      pendingOrders,
      deliveredOrders,
      cancelledOrders,
      totalRevenue: revenue[0]?.total || 0,
      monthlyRevenue
    }
  });
});

module.exports = {
  createOrder,
  getMyOrders,
  getOrderById,
  updateOrderStatus,
  getAllOrders,
  getOrderStats
};