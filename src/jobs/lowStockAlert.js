import Product from '../models/Product.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import logger from '../config/logger.js';

const LOW_STOCK_THRESHOLD = 10;

const lowStockAlert = async () => {
  try {
    const lowStockProducts = await Product.find({
      isActive: true,
      hasVariants: false,
      stock: { $lte: LOW_STOCK_THRESHOLD, $gt: 0 },
    }).select('name stock');

    if (!lowStockProducts.length) {
      logger.info('Low stock alert job: no low-stock products found');
      return;
    }

    const admins = await User.find({ role: { $in: ['admin', 'manager'] }, status: 'active' }).select('_id');

    const notifications = [];
    for (const admin of admins) {
      for (const product of lowStockProducts) {
        notifications.push({
          user: admin._id,
          type: 'low_stock',
          title: 'Low stock alert',
          message: `${product.name} has only ${product.stock} unit(s) left in stock.`,
          link: `/admin/products/${product._id}`,
        });
      }
    }

    if (notifications.length) {
      await Notification.insertMany(notifications);
    }

    logger.info(
      { productCount: lowStockProducts.length, adminCount: admins.length },
      'Low stock alert job completed'
    );
  } catch (err) {
    logger.error({ err }, 'Low stock alert job failed');
  }
};

export default lowStockAlert;
