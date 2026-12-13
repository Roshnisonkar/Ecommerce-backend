import Category from '../models/Category.js';
import Subcategory from '../models/Subcategory.js';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { generateUniqueSlug } from '../utils/slugify.js';
import * as cloudinaryService from '../services/cloudinaryService.js';

// A subcategory's product count only ever needs an isActive=true product match,
// so both the public and admin lists share this helper.
const attachProductCounts = async (subcategories) => {
  const counts = await Product.aggregate([
    { $match: { isActive: true, categoryType: 'Subcategory' } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [c._id.toString(), c.count]));

  return subcategories.map((sub) => ({
    ...sub.toObject(),
    productCount: countMap[sub._id.toString()] || 0,
  }));
};

// ---------- Public ----------

const listSubcategories = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (req.query.parent) filter.parent = req.query.parent;

  const subcategories = await Subcategory.find(filter).sort({ sortOrder: 1, name: 1 });
  const withCounts = await attachProductCounts(subcategories);

  return new ApiResponse(200, { subcategories: withCounts }).send(res);
});

const getSubcategoryBySlug = asyncHandler(async (req, res) => {
  const subcategory = await Subcategory.findOne({
    slug: req.params.slug,
    isActive: true,
  }).populate('parent', 'name slug');

  if (!subcategory) throw ApiError.notFound('Subcategory not found.');
  return new ApiResponse(200, { subcategory }).send(res);
});

// ---------- Admin ----------

const adminListSubcategories = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.parent) filter.parent = req.query.parent;
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';

  const subcategories = await Subcategory.find(filter).sort({ sortOrder: 1, name: 1 });
  const withCounts = await attachProductCounts(subcategories);

  return new ApiResponse(200, { subcategories: withCounts }).send(res);
});

const createSubcategory = asyncHandler(async (req, res) => {
  const parentCategory = await Category.findById(req.body.parent);
  if (!parentCategory) throw ApiError.notFound('Parent category not found.');

  const existing = await Subcategory.findOne({ name: req.body.name });
  if (existing) throw ApiError.conflict('Subcategory name already exists.');

  const slug = await generateUniqueSlug(Subcategory, req.body.name);

  let image;
  if (req.file) {
    image = await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/categories');
  }

  const subcategory = await Subcategory.create({ ...req.body, slug, ...(image && { image }) });
  return new ApiResponse(201, { subcategory }, 'Subcategory created successfully.').send(res);
});

const updateSubcategory = asyncHandler(async (req, res) => {
  const subcategory = await Subcategory.findById(req.params.id);
  if (!subcategory) throw ApiError.notFound('Subcategory not found.');

  if (req.body.name && req.body.name !== subcategory.name) {
    const existing = await Subcategory.findOne({ name: req.body.name, _id: { $ne: subcategory._id } });
    if (existing) throw ApiError.conflict('Subcategory name already exists.');
    req.body.slug = await generateUniqueSlug(Subcategory, req.body.name, subcategory._id);
  }

  if (req.body.parent) {
    const parentExists = await Category.exists({ _id: req.body.parent });
    if (!parentExists) throw ApiError.notFound('Parent category not found.');
  }

  if (req.file) {
    if (subcategory.image?.publicId) await cloudinaryService.deleteImage(subcategory.image.publicId);
    subcategory.image = await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/categories');
  }

  Object.assign(subcategory, req.body);
  await subcategory.save();

  return new ApiResponse(200, { subcategory }, 'Subcategory updated successfully.').send(res);
});

const deleteSubcategory = asyncHandler(async (req, res) => {
  const inUse = await Product.exists({ category: req.params.id, categoryType: 'Subcategory' });
  if (inUse) {
    throw ApiError.badRequest('Cannot delete a subcategory that still has products. Reassign products first.');
  }

  const subcategory = await Subcategory.findByIdAndDelete(req.params.id);
  if (!subcategory) throw ApiError.notFound('Subcategory not found.');
  if (subcategory.image?.publicId) await cloudinaryService.deleteImage(subcategory.image.publicId);

  return new ApiResponse(200, null, 'Subcategory deleted successfully.').send(res);
});

export {
  listSubcategories,
  getSubcategoryBySlug,
  adminListSubcategories,
  createSubcategory,
  updateSubcategory,
  deleteSubcategory,
};
