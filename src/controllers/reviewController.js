import Review from '../models/Review.js';
import Product from '../models/Product.js';
import OrderItem from '../models/OrderItem.js';
import Order from '../models/Order.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getPagination } from '../utils/pagination.js';
import * as cloudinaryService from '../services/cloudinaryService.js';

/**
 * Recalculates and persists a product's aggregate rating stats.
 */
const recalculateProductRating = async (productId) => {
  const stats = await Review.aggregate([
    { $match: { product: productId, status: 'approved' } },
    { $group: { _id: '$product', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);

  await Product.findByIdAndUpdate(productId, {
    ratingsAverage: stats[0]?.avg || 0,
    ratingsCount: stats[0]?.count || 0,
  });
};

// ---------- Public ----------

const getProductReviews = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug });
  if (!product) throw ApiError.notFound('Product not found.');

  const { page, limit, skip, buildMeta } = getPagination(req.query);
  const filter = { product: product._id, status: 'approved' };
  if (req.query.rating) filter.rating = Number(req.query.rating);

  const [reviews, total, distribution] = await Promise.all([
    Review.find(filter)
      .populate('user', 'name avatar')
      .sort({ helpfulVotes: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Review.countDocuments(filter),
    Review.aggregate([
      { $match: { product: product._id, status: 'approved' } },
      { $group: { _id: '$rating', count: { $sum: 1 } } },
    ]),
  ]);

  const ratingDistribution = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: distribution.find((d) => d._id === star)?.count || 0,
  }));

  return new ApiResponse(
    200,
    { reviews, ratingDistribution, ratingsAverage: product.ratingsAverage, ratingsCount: product.ratingsCount },
    'Reviews fetched.',
    buildMeta(total)
  ).send(res);
});

const getTopReviews = asyncHandler(async (req, res) => {
  const limit = Number(req.query.limit) || 6;

  const reviews = await Review.find({
    status: 'approved',
    rating: { $gte: 4 },
    comment: { $exists: true, $ne: '' },
  })
    .populate('user', 'name avatar')
    .populate('product', 'name slug')
    .sort({ helpfulVotes: -1, createdAt: -1 })
    .limit(limit);

  return new ApiResponse(200, { reviews }).send(res);
});

// ---------- User (requires login) ----------

const createReview = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug });
  if (!product) throw ApiError.notFound('Product not found.');

  const existing = await Review.findOne({ product: product._id, user: req.user._id });
  if (existing) throw ApiError.conflict('You have already reviewed this product.');

  // Verify purchase: has the user received a delivered order containing this product?
  const purchasedItem = await OrderItem.findOne({ product: product._id }).populate({
    path: 'order',
    match: { user: req.user._id, status: 'delivered' },
  });
  const isVerifiedPurchase = Boolean(purchasedItem?.order);

  let images = [];
  if (req.files?.length) {
    images = await cloudinaryService.uploadMultiple(req.files, 'ecommerce/reviews');
  }

  const review = await Review.create({
    product: product._id,
    user: req.user._id,
    order: purchasedItem?.order?._id,
    rating: req.body.rating,
    title: req.body.title,
    comment: req.body.comment,
    images,
    isVerifiedPurchase,
  });

  if (purchasedItem) {
    purchasedItem.isReviewed = true;
    await purchasedItem.save();
  }

  await recalculateProductRating(product._id);

  return new ApiResponse(201, { review }, 'Review submitted successfully.').send(res);
});

const updateMyReview = asyncHandler(async (req, res) => {
  const review = await Review.findOne({ _id: req.params.id, user: req.user._id });
  if (!review) throw ApiError.notFound('Review not found.');

  Object.assign(review, req.body);
  await review.save();
  await recalculateProductRating(review.product);

  return new ApiResponse(200, { review }, 'Review updated successfully.').send(res);
});

const deleteMyReview = asyncHandler(async (req, res) => {
  const review = await Review.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!review) throw ApiError.notFound('Review not found.');
  await cloudinaryService.deleteMultiple(review.images.map((img) => img.publicId));
  await recalculateProductRating(review.product);
  return new ApiResponse(200, null, 'Review deleted successfully.').send(res);
});

const markHelpful = asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { $inc: { helpfulVotes: 1 } },
    { new: true }
  );
  if (!review) throw ApiError.notFound('Review not found.');
  return new ApiResponse(200, { review }, 'Thanks for your feedback.').send(res);
});

// ---------- Admin ----------

const adminListReviews = asyncHandler(async (req, res) => {
  const { page, limit, skip, buildMeta } = getPagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;

  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .populate('user', 'name email')
      .populate('product', 'name slug')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Review.countDocuments(filter),
  ]);

  return new ApiResponse(200, { reviews }, 'Reviews fetched.', buildMeta(total)).send(res);
});

const adminModerateReview = asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true }
  );
  if (!review) throw ApiError.notFound('Review not found.');
  await recalculateProductRating(review.product);
  return new ApiResponse(200, { review }, 'Review moderated.').send(res);
});

const adminReplyToReview = asyncHandler(async (req, res) => {
  const review = await Review.findByIdAndUpdate(
    req.params.id,
    { adminReply: { message: req.body.message, repliedAt: new Date() } },
    { new: true }
  );
  if (!review) throw ApiError.notFound('Review not found.');
  return new ApiResponse(200, { review }, 'Reply posted.').send(res);
});

export {
  getProductReviews,
  getTopReviews,
  createReview,
  updateMyReview,
  deleteMyReview,
  markHelpful,
  adminListReviews,
  adminModerateReview,
  adminReplyToReview,
};
