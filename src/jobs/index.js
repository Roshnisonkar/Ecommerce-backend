import cron from 'node-cron';
import logger from '../config/logger.js';
import cleanupTokens from './cleanupTokens.js';
import lowStockAlert from './lowStockAlert.js';
import abandonedCartReminder from './abandonedCartReminder.js';

/**
 * Registers all scheduled jobs. Called once from server.js after the
 * server starts listening.
 */
const startJobs = () => {
  // Every day at 2:00 AM — remove stale/expired auth tokens
  cron.schedule('0 2 * * *', cleanupTokens);

  // Every 6 hours — check for low stock products and notify admins
  cron.schedule('0 */6 * * *', lowStockAlert);

  // Every day at 10:00 AM — remind customers about abandoned carts
  cron.schedule('0 10 * * *', abandonedCartReminder);

  logger.info('Scheduled cron jobs registered (token cleanup, low stock alerts, abandoned cart reminders)');
};

export { startJobs };
