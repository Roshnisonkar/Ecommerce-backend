import Product from '../models/Product.js';
import ProductVariant from '../models/ProductVariant.js';
import Category from '../models/Category.js';
import Subcategory from '../models/Subcategory.js';
import Brand from '../models/Brand.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getPagination } from '../utils/pagination.js';
import { generateUniqueSlug } from '../utils/slugify.js';
import * as cloudinaryService from '../services/cloudinaryService.js';

const SORT_MAP = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  rating: { ratingsAverage: -1 },
  popular: { totalSold: -1 },
};

const OBJECT_ID_RE = /^[0-9a-fA-F]{24}$/;
// Never matches a real document — used when a category/brand slug doesn't resolve, so the
// filter still yields zero results instead of accidentally matching unfiltered products.
const NO_MATCH_ID = '000000000000000000000000';

// Nav links filter by category/brand slug, while the admin UI filters by id — accept either.
const resolveRefId = async (Model, value) => {
  if (OBJECT_ID_RE.test(value)) return value;
  const doc = await Model.findOne({ slug: value }).select('_id');
  return doc ? doc._id : NO_MATCH_ID;
};

// A category filter value may be a Category or a Subcategory slug/id.
const resolveCategoryRefId = async (value) => {
  if (OBJECT_ID_RE.test(value)) return value;
  const category = await Category.findOne({ slug: value }).select('_id');
  if (category) return category._id;
  const subcategory = await Subcategory.findOne({ slug: value }).select('_id');
  return subcategory ? subcategory._id : NO_MATCH_ID;
};

// Resolves which collection a category id belongs to, for Product.categoryType.
const resolveCategoryType = async (categoryId) => {
  if (await Category.exists({ _id: categoryId })) return 'Category';
  if (await Subcategory.exists({ _id: categoryId })) return 'Subcategory';
  throw ApiError.notFound('Category not found.');
};

const buildProductFilter = async (query) => {
  const filter = { isActive: true };
  if (query.category) {
    filter.category = await resolveCategoryRefId(query.category);
  }
  if (query.brand) {
    filter.brand = await resolveRefId(Brand, query.brand);
  }
  if (query.featured) filter.isFeatured = true;
  if (query.rating) filter.ratingsAverage = { $gte: Number(query.rating) };
  if (query.inStock) filter.stock = { $gt: 0 };
  if (query.minPrice || query.maxPrice) {
    filter.price = {};
    if (query.minPrice) filter.price.$gte = Number(query.minPrice);
    if (query.maxPrice) filter.price.$lte = Number(query.maxPrice);
  }
  if (query.search) {
    filter.$text = { $search: query.search };
  }
  return filter;
};

// ---------- Public ----------

const listProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip, buildMeta } = getPagination(req.query);
  const filter = await buildProductFilter(req.query);
  const sort = SORT_MAP[req.query.sort] || SORT_MAP.newest;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('brand', 'name slug logo')
      .populate('category', 'name slug')
      .sort(sort)
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  return new ApiResponse(200, { products }, 'Products fetched.', buildMeta(total)).send(res);
});

const getProductBySlug = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug, isActive: true })
    .populate('brand', 'name slug logo')
    .populate('category', 'name slug')
    .populate({ path: 'variants', match: { isActive: true } });

  if (!product) throw ApiError.notFound('Product not found.');

  Product.updateOne({ _id: product._id }, { $inc: { viewCount: 1 } }).exec();

  return new ApiResponse(200, { product }).send(res);
});

const getRelatedProducts = asyncHandler(async (req, res) => {
  const product = await Product.findOne({ slug: req.params.slug });
  if (!product) throw ApiError.notFound('Product not found.');

  const related = await Product.find({
    category: product.category,
    _id: { $ne: product._id },
    isActive: true,
  })
    .limit(8)
    .select('name slug price compareAtPrice images ratingsAverage ratingsCount');

  return new ApiResponse(200, { products: related }).send(res);
});

const getFeaturedProducts = asyncHandler(async (req, res) => {
  const products = await Product.find({ isFeatured: true, isActive: true }).limit(12);
  return new ApiResponse(200, { products }).send(res);
});

const getBestSellers = asyncHandler(async (req, res) => {
  const products = await Product.find({ isActive: true }).sort({ totalSold: -1 }).limit(12);
  return new ApiResponse(200, { products }).send(res);
});

const getNewArrivals = asyncHandler(async (req, res) => {
  const products = await Product.find({ isActive: true }).sort({ createdAt: -1 }).limit(12);
  return new ApiResponse(200, { products }).send(res);
});

// ---------- Admin ----------

const createProduct = asyncHandler(async (req, res) => {
  if (req.body.sku) {
    const existing = await Product.findOne({ sku: req.body.sku.toUpperCase() });
    if (existing) throw ApiError.conflict('A product with this SKU already exists.');
  }

  const categoryType = await resolveCategoryType(req.body.category);
  const slug = await generateUniqueSlug(Product, req.body.name);

  let images = [];
  if (req.files?.length) {
    const uploaded = await cloudinaryService.uploadMultiple(req.files, 'ecommerce/products');
    images = uploaded.map((img, idx) => ({ ...img, isPrimary: idx === 0 }));
  }

  const product = await Product.create({ ...req.body, categoryType, slug, images });
  return new ApiResponse(201, { product }, 'Product created successfully.').send(res);
});

const updateProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found.');

  if (req.body.name && req.body.name !== product.name) {
    req.body.slug = await generateUniqueSlug(Product, req.body.name, product._id);
  }

  if (req.body.category && req.body.category !== String(product.category)) {
    req.body.categoryType = await resolveCategoryType(req.body.category);
  }

  if (req.body.sku && req.body.sku.toUpperCase() !== product.sku) {
    const existing = await Product.findOne({
      sku: req.body.sku.toUpperCase(),
      _id: { $ne: product._id },
    });
    if (existing) throw ApiError.conflict('A product with this SKU already exists.');
  }

  if (req.files?.length) {
    const uploaded = await cloudinaryService.uploadMultiple(req.files, 'ecommerce/products');
    product.images.push(...uploaded.map((img) => ({ ...img, isPrimary: false })));
  }

  Object.assign(product, req.body);
  await product.save();

  return new ApiResponse(200, { product }, 'Product updated successfully.').send(res);
});

const deleteProductImage = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found.');

  const image = product.images.id(req.params.imageId);
  if (!image) throw ApiError.notFound('Image not found.');

  await cloudinaryService.deleteImage(image.publicId);
  product.images.pull(req.params.imageId);
  await product.save();

  return new ApiResponse(200, { product }, 'Image removed successfully.').send(res);
});

const deleteProduct = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found.');

  await cloudinaryService.deleteMultiple(product.images.map((img) => img.publicId));
  await ProductVariant.deleteMany({ product: product._id });
  await product.deleteOne();

  return new ApiResponse(200, null, 'Product deleted successfully.').send(res);
});

const toggleProductStatus = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found.');
  product.isActive = !product.isActive;
  await product.save();
  return new ApiResponse(200, { product }, `Product ${product.isActive ? 'activated' : 'deactivated'}.`).send(
    res
  );
});

const adminListProducts = asyncHandler(async (req, res) => {
  const { page, limit, skip, buildMeta } = getPagination(req.query);
  const filter = {};
  if (req.query.search) filter.name = { $regex: req.query.search, $options: 'i' };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;

  const [products, total] = await Promise.all([
    Product.find(filter)
      .populate('category', 'name')
      .populate('brand', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    Product.countDocuments(filter),
  ]);

  return new ApiResponse(200, { products }, 'Products fetched.', buildMeta(total)).send(res);
});

// ---------- Admin: variants ----------

const addVariant = asyncHandler(async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw ApiError.notFound('Product not found.');

  const existingVariant = await ProductVariant.findOne({ sku: req.body.sku.toUpperCase() });
  if (existingVariant) throw ApiError.conflict('A variant with this SKU already exists.');

  let images = [];
  if (req.files?.length) {
    images = await cloudinaryService.uploadMultiple(req.files, 'ecommerce/variants');
  }

  const variant = await ProductVariant.create({ ...req.body, product: product._id, images });

  if (!product.hasVariants) {
    product.hasVariants = true;
    await product.save();
  }

  return new ApiResponse(201, { variant }, 'Variant added successfully.').send(res);
});

const updateVariant = asyncHandler(async (req, res) => {
  const variant = await ProductVariant.findOneAndUpdate(
    { _id: req.params.variantId, product: req.params.id },
    req.body,
    { new: true, runValidators: true }
  );
  if (!variant) throw ApiError.notFound('Variant not found.');
  return new ApiResponse(200, { variant }, 'Variant updated successfully.').send(res);
});

const deleteVariant = asyncHandler(async (req, res) => {
  const variant = await ProductVariant.findOneAndDelete({
    _id: req.params.variantId,
    product: req.params.id,
  });
  if (!variant) throw ApiError.notFound('Variant not found.');
  await cloudinaryService.deleteMultiple(variant.images.map((img) => img.publicId));
  return new ApiResponse(200, null, 'Variant deleted successfully.').send(res);
});

export {
  listProducts,
  getProductBySlug,
  getRelatedProducts,
  getFeaturedProducts,
  getBestSellers,
  getNewArrivals,
  createProduct,
  updateProduct,
  deleteProductImage,
  deleteProduct,
  toggleProductStatus,
  adminListProducts,
  addVariant,
  updateVariant,
  deleteVariant,
};
