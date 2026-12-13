import express from 'express';
import * as subscriberController from '../controllers/subscriberController.js';
import validate from '../middleware/validate.js';
import * as subscriberValidator from '../validators/subscriberValidator.js';

const router = express.Router();

// Public
router.post('/subscribe', validate({ body: subscriberValidator.subscribe }), subscriberController.subscribe);

export default router;
