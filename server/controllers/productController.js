const Product = require('../models/Product');
const { asyncHandler, AppError } = require('../middleware/errorMiddleware');
const { uploadToCloudinary, deleteFromCloudinary } = require('../config/cloudinary');
const { getRedisClient } = require('../config/redis');

const cacheProduct = async (productId, productData) => {
  const redisClient = getRedisClient();
  if (redisClient && redisClient.isOpen) {
    const key = `product:${productId}`;
    await redisClient.setEx(key, 600, JSON.stringify(productData));
  }
};

const getCachedProduct = async (productId) => {
  const redisClient = getRedisClient();
  if (redisClient && redisClient.isOpen) {
    const key = `product:${productId}`;
    const cached = await redisClient.get(key);
    return cached ? JSON.parse(cached) : null;
  }
  return null;
};

const clearProductCache = async (productId) => {
  const redisClient = getRedisClient();
  if (redisClient && redisClient.isOpen) {
    await redisClient.del(`product:${productId}`);
    await redisClient.del('products:list:*');
  }
};

const getAllProducts = asyncHandler(async (req, res) => {
  const {
    page = 1,
    limit = 12,
    category,
    minPrice,
    maxPrice,
    search,
    sort = '-createdAt'
  } = req.query;

  const query = { isActive: true };

  if (category) {
    query.category = category;
  }

  if (minPrice || maxPrice) {
    query.price = {};
    if (minPrice) query.price.$gte = parseFloat(minPrice);
    if (maxPrice) query.price.$lte = parseFloat(maxPrice);
  }

  if (search) {
    query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { description: { $regex: search, $options: 'i' } }
    ];
  }

  const skip = (page - 1) * limit;

  const products = await Product.find(query)
    .sort(sort)
    .limit(limit * 1)
    .skip(skip)
    .select('-reviews');

  const total = await Product.countDocuments(query);

  res.json({
    success: true,
    products,
    pagination: {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }
  });
});

const getProductById = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const cached = await getCachedProduct(id);
  if (cached) {
    return res.json({
      success: true,
      product: cached,
      cached: true
    });
  }

  const product = await Product.findById(id).populate('reviews.user', 'name avatar');

  if (!product) {
    throw new AppError('Product not found', 404);
  }

  await cacheProduct(id, product);

  res.json({
    success: true,
    product
  });
});

const createProduct = asyncHandler(async (req, res) => {
  const productData = { ...req.body, createdBy: req.user.id };

  if (req.files && req.files.length > 0) {
    productData.images = [];

    for (const file of req.files) {
      const result = await uploadToCloudinary(file.buffer, 'products');
      productData.images.push({
        url: result.url,
        public_id: result.public_id
      });
    }
  }

  const product = await Product.create(productData);

  res.status(201).json({
    success: true,
    message: 'Product created successfully',
    product
  });
});

const updateProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const product = await Product.findById(id);

  if (!product) {
    throw new AppError('Product not found', 404);
  }

  const updateData = { ...req.body };

  if (req.files && req.files.length > 0) {
    const newImages = [];

    for (const file of req.files) {
      const result = await uploadToCloudinary(file.buffer, 'products');
      newImages.push({
        url: result.url,
        public_id: result.public_id
      });
    }

    if (req.body.replaceImages === 'true') {
      for (const image of product.images) {
        await deleteFromCloudinary(image.public_id);
      }
      updateData.images = newImages;
    } else {
      updateData.images = [...product.images, ...newImages];
    }
  }

  Object.assign(product, updateData);
  await product.save();

  await clearProductCache(id);

  res.json({
    success: true,
    message: 'Product updated successfully',
    product
  });
});

const deleteProduct = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const product = await Product.findById(id);

  if (!product) {
    throw new AppError('Product not found', 404);
  }

  for (const image of product.images) {
    await deleteFromCloudinary(image.public_id);
  }

  await product.deleteOne();
  await clearProductCache(id);

  res.json({
    success: true,
    message: 'Product deleted successfully'
  });
});

const addProductReview = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { rating, comment } = req.body;

  const product = await Product.findById(id);

  if (!product) {
    throw new AppError('Product not found', 404);
  }

  const alreadyReviewed = product.reviews.find(
    review => review.user.toString() === req.user.id.toString()
  );

  if (alreadyReviewed) {
    throw new AppError('Product already reviewed', 400);
  }

  const review = {
    user: req.user.id,
    rating: Number(rating),
    comment
  };

  product.reviews.push(review);
  product.calculateAverageRating();
  await product.save();

  await clearProductCache(id);

  res.status(201).json({
    success: true,
    message: 'Review added successfully',
    product
  });
});

const getFeaturedProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({ isFeatured: true, isActive: true })
    .limit(8)
    .select('-reviews');

  res.json({
    success: true,
    products
  });
});

const getProductCategories = asyncHandler(async (req, res) => {
  const categories = await Product.distinct('category');

  res.json({
    success: true,
    categories
  });
});

module.exports = {
  getAllProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  addProductReview,
  getFeaturedProducts,
  getProductCategories
};