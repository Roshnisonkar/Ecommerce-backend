import Wishlist from '../models/Wishlist.js';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

const WISHLIST_PRODUCT_FIELDS = 'name slug images price compareAtPrice ratingsAverage ratingsCount stock isActive';

const getOrCreateWishlist = async (userId) => {
  let wishlist = await Wishlist.findOne({ user: userId });
  if (!wishlist) wishlist = await Wishlist.create({ user: userId, products: [] });
  return wishlist;
};

// ---------- User (requires login) ----------

const getWishlist = asyncHandler(async (req, res) => {
  const wishlist = await getOrCreateWishlist(req.user._id);
  await wishlist.populate({ path: 'products', select: WISHLIST_PRODUCT_FIELDS });
  return new ApiResponse(200, { wishlist }).send(res);
});

const addToWishlist = asyncHandler(async (req, res) => {
  const { productId } = req.body;
  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) throw ApiError.notFound('Product not found.');

  const wishlist = await getOrCreateWishlist(req.user._id);
  if (!wishlist.products.some((p) => p.toString() === productId)) {
    wishlist.products.push(productId);
    await wishlist.save();
  }

  await wishlist.populate({ path: 'products', select: WISHLIST_PRODUCT_FIELDS });
  return new ApiResponse(200, { wishlist }, 'Added to wishlist.').send(res);
});

const removeFromWishlist = asyncHandler(async (req, res) => {
  const wishlist = await getOrCreateWishlist(req.user._id);
  wishlist.products = wishlist.products.filter((p) => p.toString() !== req.params.productId);
  await wishlist.save();
  await wishlist.populate({ path: 'products', select: WISHLIST_PRODUCT_FIELDS });
  return new ApiResponse(200, { wishlist }, 'Removed from wishlist.').send(res);
});

export { getWishlist, addToWishlist, removeFromWishlist };
