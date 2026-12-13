import Subscriber from '../models/Subscriber.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

// ---------- Public ----------

const subscribe = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const existing = await Subscriber.findOne({ email });
  if (existing) {
    return new ApiResponse(200, null, "You're already subscribed.").send(res);
  }

  await Subscriber.create({ email });
  return new ApiResponse(201, null, 'Subscribed successfully.').send(res);
});

export { subscribe };
