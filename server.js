import 'dotenv/config';

process.on('uncaughtException', (err) => {
  // eslint-disable-next-line no-console
  console.error('UNCAUGHT EXCEPTION! Shutting down...', err);
  process.exit(1);
});

import app from './src/app.js';
import connectDB from './src/config/db.js';
import logger from './src/config/logger.js';
import { startJobs } from './src/jobs/index.js';

const PORT = process.env.PORT || 5001;

const start = async () => {
  await connectDB();

  const server = app.listen(PORT, () => {
    logger.info(`Server running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
    startJobs();
  });

  process.on('unhandledRejection', (err) => {
    logger.error({ err }, 'UNHANDLED REJECTION! Shutting down...');
    server.close(() => process.exit(1));
  });

  process.on('SIGTERM', () => {
    logger.info('SIGTERM received. Shutting down gracefully...');
    server.close(() => logger.info('Process terminated.'));
  });
};

start();
