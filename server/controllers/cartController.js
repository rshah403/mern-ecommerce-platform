const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { asyncHandler, AppError } = require('../middleware/errorMiddleware');

const getCart = asyncHandler(async (req, res) => {
  let cart = await Cart.findOne({ user: req.user.id }).populate('items.product');

  if (!cart) {
    cart = await Cart.create({
      user: req.user.id,
      items: []
    });
  }

  res.json({
    success: true,
    cart
  });
});

const addToCart = asyncHandler(async (req, res) => {
  const { productId, quantity = 1 } = req.body;

  const product = await Product.findById(productId);
  if (!product) {
    throw new AppError('Product not found', 404);
  }

  if (!product.isActive) {
    throw new AppError('Product is not available', 400);
  }

  if (product.stock < quantity) {
    throw new AppError('Insufficient stock', 400);
  }

  let cart = await Cart.findOne({ user: req.user.id });

  if (!cart) {
    cart = await Cart.create({
      user: req.user.id,
      items: []
    });
  }

  await cart.addItem(productId, quantity, product.price);

  cart = await Cart.findById(cart._id).populate('items.product');

  res.json({
    success: true,
    message: 'Product added to cart',
    cart
  });
});

const updateCartItem = asyncHandler(async (req, res) => {
  const { productId } = req.params;
  const { quantity } = req.body;

  if (quantity < 1) {
    throw new AppError('Quantity must be at least 1', 400);
  }

  const product = await Product.findById(productId);
  if (!product) {
    throw new AppError('Product not found', 404);
  }

  if (product.stock < quantity) {
    throw new AppError('Insufficient stock', 400);
  }

  const cart = await Cart.findOne({ user: req.user.id });

  if (!cart) {
    throw new AppError('Cart not found', 404);
  }

  await cart.updateItemQuantity(productId, quantity);

  const updatedCart = await Cart.findById(cart._id).populate('items.product');

  res.json({
    success: true,
    message: 'Cart updated',
    cart: updatedCart
  });
});

const removeFromCart = asyncHandler(async (req, res) => {
  const { productId } = req.params;

  const cart = await Cart.findOne({ user: req.user.id });

  if (!cart) {
    throw new AppError('Cart not found', 404);
  }

  await cart.removeItem(productId);

  const updatedCart = await Cart.findById(cart._id).populate('items.product');

  res.json({
    success: true,
    message: 'Item removed from cart',
    cart: updatedCart
  });
});

const clearCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user.id });

  if (!cart) {
    throw new AppError('Cart not found', 404);
  }

  await cart.clearCart();

  res.json({
    success: true,
    message: 'Cart cleared',
    cart
  });
});

const applyCoupon = asyncHandler(async (req, res) => {
  const { couponCode } = req.body;

  const cart = await Cart.findOne({ user: req.user.id }).populate('items.product');

  if (!cart) {
    throw new AppError('Cart not found', 404);
  }

  let discount = 0;
  if (couponCode === 'WELCOME10') {
    discount = cart.totalPrice * 0.1;
  } else if (couponCode === 'SAVE20') {
    discount = cart.totalPrice * 0.2;
  } else {
    throw new AppError('Invalid coupon code', 400);
  }

  cart.couponCode = couponCode;
  cart.discount = discount;
  cart.calculateTotals();
  await cart.save();

  res.json({
    success: true,
    message: 'Coupon applied successfully',
    cart
  });
});

const validateCart = asyncHandler(async (req, res) => {
  const cart = await Cart.findOne({ user: req.user.id }).populate('items.product');

  if (!cart || cart.items.length === 0) {
    throw new AppError('Cart is empty', 400);
  }

  const errors = [];
  const updatedItems = [];

  for (const item of cart.items) {
    const product = item.product;

    if (!product.isActive) {
      errors.push(`${product.name} is no longer available`);
      continue;
    }

    if (product.stock < item.quantity) {
      if (product.stock > 0) {
        errors.push(`Only ${product.stock} units of ${product.name} available`);
        item.quantity = product.stock;
      } else {
        errors.push(`${product.name} is out of stock`);
        continue;
      }
    }

    if (product.price !== item.price) {
      item.price = product.price;
    }

    updatedItems.push(item);
  }

  cart.items = updatedItems;
  cart.calculateTotals();
  await cart.save();

  res.json({
    success: errors.length === 0,
    message: errors.length > 0 ? 'Cart validation completed with issues' : 'Cart is valid',
    errors,
    cart
  });
});

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
  applyCoupon,
  validateCart
};