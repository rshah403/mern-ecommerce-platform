const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { getRedisClient } = require('../config/redis');

const generateAccessToken = (userId, role) => {
  return jwt.sign(
    { userId, role },
    process.env.JWT_ACCESS_SECRET || 'access_secret_key',
    { expiresIn: '15m' }
  );
};

const generateRefreshToken = () => {
  return crypto.randomBytes(40).toString('hex');
};

const saveRefreshToken = async (userId, refreshToken) => {
  const redisClient = getRedisClient();
  if (redisClient && redisClient.isOpen) {
    const key = `refresh_token:${userId}`;
    await redisClient.setEx(key, 7 * 24 * 60 * 60, refreshToken);
  }
};

const verifyRefreshToken = async (userId, refreshToken) => {
  const redisClient = getRedisClient();
  if (redisClient && redisClient.isOpen) {
    const key = `refresh_token:${userId}`;
    const storedToken = await redisClient.get(key);
    return storedToken === refreshToken;
  }
  return false;
};

const deleteRefreshToken = async (userId) => {
  const redisClient = getRedisClient();
  if (redisClient && redisClient.isOpen) {
    const key = `refresh_token:${userId}`;
    await redisClient.del(key);
  }
};

const rotateRefreshToken = async (userId, oldRefreshToken) => {
  const isValid = await verifyRefreshToken(userId, oldRefreshToken);
  if (!isValid) {
    throw new Error('Invalid refresh token');
  }

  await deleteRefreshToken(userId);
  const newRefreshToken = generateRefreshToken();
  await saveRefreshToken(userId, newRefreshToken);

  return newRefreshToken;
};

const generateTokens = async (userId, role) => {
  const accessToken = generateAccessToken(userId, role);
  const refreshToken = generateRefreshToken();
  await saveRefreshToken(userId, refreshToken);

  return { accessToken, refreshToken };
};

const verifyAccessToken = (token) => {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET || 'access_secret_key');
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  saveRefreshToken,
  verifyRefreshToken,
  deleteRefreshToken,
  rotateRefreshToken,
  generateTokens,
  verifyAccessToken
};