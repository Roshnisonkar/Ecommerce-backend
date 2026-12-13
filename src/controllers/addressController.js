import Address from '../models/Address.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

// ---------- User (requires login) ----------

const listAddresses = asyncHandler(async (req, res) => {
  const addresses = await Address.find({ user: req.user._id }).sort({ isDefault: -1, createdAt: -1 });
  return new ApiResponse(200, { addresses }).send(res);
});

const createAddress = asyncHandler(async (req, res) => {
  const count = await Address.countDocuments({ user: req.user._id });
  const address = await Address.create({
    ...req.body,
    user: req.user._id,
    isDefault: count === 0 ? true : !!req.body.isDefault,
  });
  return new ApiResponse(201, { address }, 'Address added successfully.').send(res);
});

const updateAddress = asyncHandler(async (req, res) => {
  const address = await Address.findOne({ _id: req.params.id, user: req.user._id });
  if (!address) throw ApiError.notFound('Address not found.');

  Object.assign(address, req.body);
  await address.save();

  return new ApiResponse(200, { address }, 'Address updated successfully.').send(res);
});

const deleteAddress = asyncHandler(async (req, res) => {
  const address = await Address.findOneAndDelete({ _id: req.params.id, user: req.user._id });
  if (!address) throw ApiError.notFound('Address not found.');

  if (address.isDefault) {
    const fallback = await Address.findOne({ user: req.user._id }).sort({ createdAt: -1 });
    if (fallback) {
      fallback.isDefault = true;
      await fallback.save();
    }
  }

  return new ApiResponse(200, null, 'Address deleted successfully.').send(res);
});

const setDefaultAddress = asyncHandler(async (req, res) => {
  const address = await Address.findOne({ _id: req.params.id, user: req.user._id });
  if (!address) throw ApiError.notFound('Address not found.');

  address.isDefault = true;
  await address.save();

  return new ApiResponse(200, { address }, 'Default address updated.').send(res);
});

export { listAddresses, createAddress, updateAddress, deleteAddress, setDefaultAddress };
