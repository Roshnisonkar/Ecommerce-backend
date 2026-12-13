import express from 'express';
import * as chatController from '../controllers/chatController.js';
import { chatLimiter } from '../middleware/rateLimiter.js';
import validate from '../middleware/validate.js';
import * as chatValidator from '../validators/chatValidator.js';

const router = express.Router();

// Public
router.post(
  '/',
  chatLimiter,
  validate({ body: chatValidator.sendMessage }),
  chatController.sendMessage
);

export default router;
