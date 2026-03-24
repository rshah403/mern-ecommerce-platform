const mongoose = require('mongoose');

const cartItemSchema = new mongoose.Schema({
  product: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Product',
    required: true
  },
  quantity: {
    type: Number,
    required: true,
    min: [1, 'Quantity must be at least 1'],
    default: 1
  },
  price: {
    type: Number,
    required: true,
    min: 0
  }
}, {
  timestamps: true
});

const cartSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  items: [cartItemSchema],
  totalItems: {
    type: Number,
    default: 0
  },
  totalPrice: {
    type: Number,
    default: 0,
    min: 0
  },
  couponCode: String,
  discount: {
    type: Number,
    default: 0,
    min: 0
  }
}, {
  timestamps: true
});

cartSchema.methods.calculateTotals = function() {
  this.totalItems = this.items.reduce((acc, item) => acc + item.quantity, 0);
  this.totalPrice = this.items.reduce((acc, item) => acc + (item.price * item.quantity), 0);

  if (this.discount > 0) {
    this.totalPrice = Math.max(0, this.totalPrice - this.discount);
  }

  return {
    totalItems: this.totalItems,
    totalPrice: this.totalPrice
  };
};

cartSchema.methods.addItem = async function(productId, quantity, price) {
  const existingItemIndex = this.items.findIndex(
    item => item.product.toString() === productId.toString()
  );

  if (existingItemIndex > -1) {
    this.items[existingItemIndex].quantity += quantity;
    this.items[existingItemIndex].price = price;
  } else {
    this.items.push({
      product: productId,
      quantity,
      price
    });
  }

  this.calculateTotals();
  return this.save();
};

cartSchema.methods.removeItem = async function(productId) {
  this.items = this.items.filter(
    item => item.product.toString() !== productId.toString()
  );

  this.calculateTotals();
  return this.save();
};

cartSchema.methods.updateItemQuantity = async function(productId, quantity) {
  const item = this.items.find(
    item => item.product.toString() === productId.toString()
  );

  if (item) {
    if (quantity <= 0) {
      return this.removeItem(productId);
    }
    item.quantity = quantity;
    this.calculateTotals();
    return this.save();
  }

  throw new Error('Item not found in cart');
};

cartSchema.methods.clearCart = async function() {
  this.items = [];
  this.totalItems = 0;
  this.totalPrice = 0;
  this.couponCode = undefined;
  this.discount = 0;
  return this.save();
};

cartSchema.index({ user: 1 });

const Cart = mongoose.model('Cart', cartSchema);

module.exports = Cart;