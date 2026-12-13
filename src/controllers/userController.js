import User from '../models/User.js';
import Order from '../models/Order.js';
import Wishlist from '../models/Wishlist.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getPagination } from '../utils/pagination.js';
import * as cloudinaryService from '../services/cloudinaryService.js';

// ---------- User (requires login) ----------

const updateProfile = asyncHandler(async (req, res) => {
  const { name, phone } = req.body;
  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: { ...(name && { name }), ...(phone && { phone }) } },
    { new: true, runValidators: true }
  );
  return new ApiResponse(200, { user }, 'Profile updated successfully.').send(res);
});

const updateAvatar = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('Please provide an image file.');

  const user = await User.findById(req.user._id);
  if (user.avatar?.publicId) {
    await cloudinaryService.deleteImage(user.avatar.publicId);
  }

  const { url, publicId } = await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/avatars');
  user.avatar = { url, publicId };
  await user.save();

  return new ApiResponse(200, { user }, 'Avatar updated successfully.').send(res);
});

const getAccountDashboard = asyncHandler(async (req, res) => {
  const [recentOrders, totalOrders, wishlist] = await Promise.all([
    Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(5),
    Order.countDocuments({ user: req.user._id }),
    Wishlist.findOne({ user: req.user._id }),
  ]);

  return new ApiResponse(200, {
    recentOrders,
    totalOrders,
    wishlistCount: wishlist?.products?.length || 0,
    accountInfo: req.user,
  }).send(res);
});

// ---------- Admin ----------

const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip, buildMeta } = getPagination(req.query);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.search) {
    filter.$or = [
      { name: { $regex: req.query.search, $options: 'i' } },
      { email: { $regex: req.query.search, $options: 'i' } },
    ];
  }

  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return new ApiResponse(200, { users }, 'Users fetched.', buildMeta(total)).send(res);
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found.');
  return new ApiResponse(200, { user }).send(res);
});

const updateUserStatus = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true, runValidators: true }
  );
  if (!user) throw ApiError.notFound('User not found.');
  return new ApiResponse(200, { user }, 'User status updated.').send(res);
});

const updateUserRole = asyncHandler(async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { role: req.body.role },
    { new: true, runValidators: true }
  );
  if (!user) throw ApiError.notFound('User not found.');
  return new ApiResponse(200, { user }, 'User role updated.').send(res);
});

export {
  updateProfile,
  updateAvatar,
  getAccountDashboard,
  listUsers,
  getUserById,
  updateUserStatus,
  updateUserRole,
};
