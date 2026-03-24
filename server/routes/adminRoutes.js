const router = require('express').Router();
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const { asyncHandler } = require('../middleware/errorMiddleware');

router.use(verifyToken);
router.use(authorizeRoles('admin'));

router.get('/dashboard', asyncHandler(async (req, res) => {
  const totalUsers = await User.countDocuments();
  const totalProducts = await Product.countDocuments();
  const totalOrders = await Order.countDocuments();

  const revenueData = await Order.aggregate([
    { $match: { orderStatus: { $nin: ['cancelled', 'refunded'] } } },
    { $group: { _id: null, total: { $sum: '$totalPrice' } } }
  ]);

  const recentOrders = await Order.find()
    .sort('-createdAt')
    .limit(5)
    .populate('user', 'name email');

  const topProducts = await Product.find()
    .sort('-averageRating')
    .limit(5)
    .select('name price averageRating numberOfReviews');

  res.json({
    success: true,
    dashboard: {
      totalUsers,
      totalProducts,
      totalOrders,
      totalRevenue: revenueData[0]?.total || 0,
      recentOrders,
      topProducts
    }
  });
}));

module.exports = router;