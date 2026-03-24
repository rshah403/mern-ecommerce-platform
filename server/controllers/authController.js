const User = require('../models/User');
const Cart = require('../models/Cart');
const { asyncHandler, AppError } = require('../middleware/errorMiddleware');
const { generateTokens, verifyRefreshToken, rotateRefreshToken, deleteRefreshToken, generateAccessToken } = require('../utils/tokenUtils');
const { validationResult } = require('express-validator');

const signUp = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { name, email, password } = req.body;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new AppError('Email already registered', 400);
  }

  const user = await User.create({
    name,
    email,
    password
  });

  await Cart.create({ user: user._id, items: [] });

  const { accessToken, refreshToken } = await generateTokens(user._id, user.role);

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  res.status(201).json({
    success: true,
    message: 'Registration successful',
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role
    },
    accessToken
  });
});

const signIn = asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { email, password } = req.body;

  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    throw new AppError('Invalid credentials', 401);
  }

  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    throw new AppError('Invalid credentials', 401);
  }

  if (!user.isActive) {
    throw new AppError('Account has been deactivated', 401);
  }

  user.lastLogin = new Date();
  await user.save();

  const { accessToken, refreshToken } = await generateTokens(user._id, user.role);

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  res.json({
    success: true,
    message: 'Login successful',
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role
    },
    accessToken
  });
});

const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.cookies;

  if (!refreshToken) {
    throw new AppError('Refresh token not provided', 401);
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError('User ID not provided', 401);
  }

  const expiredToken = authHeader.split(' ')[1];

  let userId;
  try {
    const decoded = require('jsonwebtoken').decode(expiredToken);
    userId = decoded?.userId;
  } catch (error) {
    throw new AppError('Invalid token format', 401);
  }

  if (!userId) {
    throw new AppError('User ID not found in token', 401);
  }

  const user = await User.findById(userId);
  if (!user) {
    throw new AppError('User not found', 404);
  }

  const newRefreshToken = await rotateRefreshToken(userId, refreshToken);
  const newAccessToken = generateAccessToken(userId, user.role);

  res.cookie('refreshToken', newRefreshToken, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  res.json({
    success: true,
    accessToken: newAccessToken
  });
});

const signOut = asyncHandler(async (req, res) => {
  const { refreshToken } = req.cookies;

  if (refreshToken && req.user) {
    await deleteRefreshToken(req.user.id);
  }

  res.clearCookie('refreshToken');

  res.json({
    success: true,
    message: 'Logout successful'
  });
});

const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select('-password');

  if (!user) {
    throw new AppError('User not found', 404);
  }

  res.json({
    success: true,
    user
  });
});

module.exports = {
  signUp,
  signIn,
  refreshToken,
  signOut,
  getMe
};