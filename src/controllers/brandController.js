import Brand from '../models/Brand.js';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { generateUniqueSlug } from '../utils/slugify.js';
import * as cloudinaryService from '../services/cloudinaryService.js';

const attachProductCounts = async (brands) => {
  const counts = await Product.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$brand', count: { $sum: 1 } } },
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [c._id.toString(), c.count]));

  return brands.map((brand) => ({
    ...brand.toObject(),
    productCount: countMap[brand._id.toString()] || 0,
  }));
};

// ---------- Public ----------

const listBrands = asyncHandler(async (req, res) => {
  const brands = await Brand.find({ isActive: true }).sort({ name: 1 });
  const withCounts = await attachProductCounts(brands);
  return new ApiResponse(200, { brands: withCounts }).send(res);
});

const getBrandBySlug = asyncHandler(async (req, res) => {
  const brand = await Brand.findOne({ slug: req.params.slug, isActive: true });
  if (!brand) throw ApiError.notFound('Brand not found.');
  return new ApiResponse(200, { brand }).send(res);
});

// ---------- Admin ----------

const adminListBrands = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
  const brands = await Brand.find(filter).sort({ name: 1 });
  const withCounts = await attachProductCounts(brands);
  return new ApiResponse(200, { brands: withCounts }).send(res);
});

const createBrand = asyncHandler(async (req, res) => {
  const existing = await Brand.findOne({ name: req.body.name });
  if (existing) throw ApiError.conflict('Brand name already exists.');

  const slug = await generateUniqueSlug(Brand, req.body.name);

  let logo;
  if (req.file) {
    logo = await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/brands');
  }

  const brand = await Brand.create({ ...req.body, slug, ...(logo && { logo }) });
  return new ApiResponse(201, { brand }, 'Brand created successfully.').send(res);
});

const updateBrand = asyncHandler(async (req, res) => {
  const brand = await Brand.findById(req.params.id);
  if (!brand) throw ApiError.notFound('Brand not found.');

  if (req.body.name && req.body.name !== brand.name) {
    const existing = await Brand.findOne({ name: req.body.name, _id: { $ne: brand._id } });
    if (existing) throw ApiError.conflict('Brand name already exists.');
    req.body.slug = await generateUniqueSlug(Brand, req.body.name, brand._id);
  }

  if (req.file) {
    if (brand.logo?.publicId) await cloudinaryService.deleteImage(brand.logo.publicId);
    brand.logo = await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/brands');
  }

  Object.assign(brand, req.body);
  await brand.save();

  return new ApiResponse(200, { brand }, 'Brand updated successfully.').send(res);
});

const deleteBrand = asyncHandler(async (req, res) => {
  const inUse = await Product.exists({ brand: req.params.id });
  if (inUse) {
    throw ApiError.badRequest('Cannot delete a brand that still has products. Reassign products first.');
  }

  const brand = await Brand.findByIdAndDelete(req.params.id);
  if (!brand) throw ApiError.notFound('Brand not found.');
  if (brand.logo?.publicId) await cloudinaryService.deleteImage(brand.logo.publicId);

  return new ApiResponse(200, null, 'Brand deleted successfully.').send(res);
});

export { listBrands, getBrandBySlug, adminListBrands, createBrand, updateBrand, deleteBrand };
