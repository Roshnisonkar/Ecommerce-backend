import Banner from '../models/Banner.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import * as cloudinaryService from '../services/cloudinaryService.js';

// ---------- Public ----------

const listBanners = asyncHandler(async (req, res) => {
  const banners = await Banner.find({ isActive: true }).sort({ sortOrder: 1, createdAt: -1 });
  return new ApiResponse(200, { banners }).send(res);
});

// ---------- Admin ----------

const adminListBanners = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
  const banners = await Banner.find(filter).sort({ sortOrder: 1, createdAt: -1 });
  return new ApiResponse(200, { banners }).send(res);
});

const getBannerById = asyncHandler(async (req, res) => {
  const banner = await Banner.findById(req.params.id);
  if (!banner) throw ApiError.notFound('Banner not found.');
  return new ApiResponse(200, { banner }).send(res);
});

const createBanner = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('A banner image is required.');

  const existing = await Banner.findOne({ title: req.body.title });
  if (existing) throw ApiError.conflict('Banner title already exists.');

  const image = await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/banners');
  const banner = await Banner.create({ ...req.body, image });

  return new ApiResponse(201, { banner }, 'Banner created successfully.').send(res);
});

const updateBanner = asyncHandler(async (req, res) => {
  const banner = await Banner.findById(req.params.id);
  if (!banner) throw ApiError.notFound('Banner not found.');

  if (req.body.title && req.body.title !== banner.title) {
    const existing = await Banner.findOne({ title: req.body.title, _id: { $ne: banner._id } });
    if (existing) throw ApiError.conflict('Banner title already exists.');
  }

  if (req.file) {
    if (banner.image?.publicId) await cloudinaryService.deleteImage(banner.image.publicId);
    banner.image = await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/banners');
  }

  Object.assign(banner, req.body);
  await banner.save();

  return new ApiResponse(200, { banner }, 'Banner updated successfully.').send(res);
});

const deleteBanner = asyncHandler(async (req, res) => {
  const banner = await Banner.findByIdAndDelete(req.params.id);
  if (!banner) throw ApiError.notFound('Banner not found.');
  if (banner.image?.publicId) await cloudinaryService.deleteImage(banner.image.publicId);

  return new ApiResponse(200, null, 'Banner deleted successfully.').send(res);
});

const toggleBannerStatus = asyncHandler(async (req, res) => {
  const banner = await Banner.findById(req.params.id);
  if (!banner) throw ApiError.notFound('Banner not found.');
  banner.isActive = !banner.isActive;
  await banner.save();
  return new ApiResponse(200, { banner }, `Banner ${banner.isActive ? 'enabled' : 'disabled'}.`).send(res);
});

export {
  listBanners,
  adminListBanners,
  getBannerById,
  createBanner,
  updateBanner,
  deleteBanner,
  toggleBannerStatus,
};
