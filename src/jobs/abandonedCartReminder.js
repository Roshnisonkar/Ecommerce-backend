import Cart from '../models/Cart.js';
import User from '../models/User.js';
import logger from '../config/logger.js';
import { sendEmail } from '../services/emailService.js';

const ABANDONED_AFTER_HOURS = 24;

/**
 * Finds carts that have had items sitting untouched for over 24 hours
 * and sends a friendly reminder email to nudge the customer back.
 */
const abandonedCartReminder = async () => {
  try {
    const cutoff = new Date(Date.now() - ABANDONED_AFTER_HOURS * 60 * 60 * 1000);

    const abandonedCarts = await Cart.find({
      'items.0': { $exists: true },
      updatedAt: { $lt: cutoff },
    }).populate('user', 'name email');

    let sentCount = 0;
    for (const cart of abandonedCarts) {
      if (!cart.user?.email) continue;
      // eslint-disable-next-line no-await-in-loop
      await sendEmail({
        to: cart.user.email,
        subject: 'You left something in your cart!',
        html: `<p>Hi ${cart.user.name},</p><p>You still have ${cart.items.length} item(s) waiting in your cart. Complete your purchase before they sell out.</p>`,
      });
      sentCount += 1;
    }

    logger.info({ sentCount }, 'Abandoned cart reminder job completed');
  } catch (err) {
    logger.error({ err }, 'Abandoned cart reminder job failed');
  }
};

export default abandonedCartReminder;
