const router = require('express').Router();
const { verifyToken, authorizeRoles } = require('../middleware/authMiddleware');
const User = require('../models/User');
const { asyncHandler } = require('../middleware/errorMiddleware');

router.use(verifyToken);

router.get('/profile', asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select('-password');
  res.json({ success: true, user });
}));

router.put('/profile', asyncHandler(async (req, res) => {
  const { name, phoneNumber, address } = req.body;
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { name, phoneNumber, address },
    { new: true, runValidators: true }
  ).select('-password');
  res.json({ success: true, message: 'Profile updated', user });
}));

router.get('/all', authorizeRoles('admin'), asyncHandler(async (req, res) => {
  const users = await User.find().select('-password');
  res.json({ success: true, users });
}));

module.exports = router;