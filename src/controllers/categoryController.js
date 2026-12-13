import Category from '../models/Category.js';
import Subcategory from '../models/Subcategory.js';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { generateUniqueSlug } from '../utils/slugify.js';
import * as cloudinaryService from '../services/cloudinaryService.js';

// Product counts are only ever computed from active products, so both the
// public and admin lists share this helper.
const attachProductCounts = async (categories) => {
  const counts = await Product.aggregate([
    { $match: { isActive: true, categoryType: 'Category' } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [c._id.toString(), c.count]));

  return categories.map((cat) => ({
    ...cat.toObject(),
    productCount: countMap[cat._id.toString()] || 0,
  }));
};

// ---------- Public ----------

const listCategories = asyncHandler(async (req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 });
  const withCounts = await attachProductCounts(categories);
  return new ApiResponse(200, { categories: withCounts }).send(res);
});

const getCategoryBySlug = asyncHandler(async (req, res) => {
  const category = await Category.findOne({ slug: req.params.slug, isActive: true });
  if (!category) throw ApiError.notFound('Category not found.');
  return new ApiResponse(200, { category }).send(res);
});

// ---------- Admin ----------

const adminListCategories = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
  const categories = await Category.find(filter).sort({ sortOrder: 1, name: 1 });
  const withCounts = await attachProductCounts(categories);
  return new ApiResponse(200, { categories: withCounts }).send(res);
});

const createCategory = asyncHandler(async (req, res) => {
  const existing = await Category.findOne({ name: req.body.name });
  if (existing) throw ApiError.conflict('Category name already exists.');

  const slug = await generateUniqueSlug(Category, req.body.name);

  let image;
  if (req.file) {
    image = await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/categories');
  }

  const category = await Category.create({ ...req.body, slug, ...(image && { image }) });
  return new ApiResponse(201, { category }, 'Category created successfully.').send(res);
});

const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw ApiError.notFound('Category not found.');

  if (req.body.name && req.body.name !== category.name) {
    const existing = await Category.findOne({ name: req.body.name, _id: { $ne: category._id } });
    if (existing) throw ApiError.conflict('Category name already exists.');
    req.body.slug = await generateUniqueSlug(Category, req.body.name, category._id);
  }

  if (req.file) {
    if (category.image?.publicId) await cloudinaryService.deleteImage(category.image.publicId);
    category.image = await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/categories');
  }

  Object.assign(category, req.body);
  await category.save();

  return new ApiResponse(200, { category }, 'Category updated successfully.').send(res);
});

const deleteCategory = asyncHandler(async (req, res) => {
  const inUse = await Product.exists({ category: req.params.id });
  if (inUse) {
    throw ApiError.badRequest('Cannot delete a category that still has products. Reassign products first.');
  }

  const hasChildren = await Subcategory.exists({ parent: req.params.id });
  if (hasChildren) {
    throw ApiError.badRequest('Cannot delete a category that has subcategories. Reassign or delete them first.');
  }

  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) throw ApiError.notFound('Category not found.');
  if (category.image?.publicId) await cloudinaryService.deleteImage(category.image.publicId);

  return new ApiResponse(200, null, 'Category deleted successfully.').send(res);
});

export {
  listCategories,
  getCategoryBySlug,
  adminListCategories,
  createCategory,
  updateCategory,
  deleteCategory,
};
