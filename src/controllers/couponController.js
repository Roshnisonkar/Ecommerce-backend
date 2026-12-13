import Coupon from '../models/Coupon.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getPagination } from '../utils/pagination.js';

// ---------- Admin ----------

const adminListCoupons = asyncHandler(async (req, res) => {
  const { page, limit, skip, buildMeta } = getPagination(req.query);
  const filter = {};
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';

  const [coupons, total] = await Promise.all([
    Coupon.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Coupon.countDocuments(filter),
  ]);

  return new ApiResponse(200, { coupons }, 'Coupons fetched.', buildMeta(total)).send(res);
});

const adminGetCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findById(req.params.id);
  if (!coupon) throw ApiError.notFound('Coupon not found.');
  return new ApiResponse(200, { coupon }).send(res);
});

const adminCreateCoupon = asyncHandler(async (req, res) => {
  const existing = await Coupon.findOne({ code: req.body.code.toUpperCase() });
  if (existing) throw ApiError.conflict('A coupon with this code already exists.');

  const coupon = await Coupon.create({ ...req.body, code: req.body.code.toUpperCase() });
  return new ApiResponse(201, { coupon }, 'Coupon created successfully.').send(res);
});

const adminUpdateCoupon = asyncHandler(async (req, res) => {
  if (req.body.code) {
    req.body.code = req.body.code.toUpperCase();
    const existing = await Coupon.findOne({ code: req.body.code, _id: { $ne: req.params.id } });
    if (existing) throw ApiError.conflict('A coupon with this code already exists.');
  }

  const coupon = await Coupon.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true,
  });
  if (!coupon) throw ApiError.notFound('Coupon not found.');
  return new ApiResponse(200, { coupon }, 'Coupon updated successfully.').send(res);
});

const adminDeleteCoupon = asyncHandler(async (req, res) => {
  const coupon = await Coupon.findByIdAndDelete(req.params.id);
  if (!coupon) throw ApiError.notFound('Coupon not found.');
  return new ApiResponse(200, null, 'Coupon deleted successfully.').send(res);
});

export {
  adminListCoupons,
  adminGetCoupon,
  adminCreateCoupon,
  adminUpdateCoupon,
  adminDeleteCoupon,
};
