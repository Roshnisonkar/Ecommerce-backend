import Razorpay from 'razorpay';
import ApiError from '../utils/ApiError.js';

let client = null;

/**
 * Lazily creates the Razorpay client on first use rather than at import
 * time, so the server can still boot (and every non-payment route keep
 * working) before RAZORPAY_KEY_ID/RAZORPAY_KEY_SECRET are configured.
 */
const getRazorpayClient = () => {
  if (client) return client;

  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    throw ApiError.internal(
      'Online payments are not configured yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
    );
  }

  client = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
  });
  return client;
};

export default getRazorpayClient;
