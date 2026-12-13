import express from 'express';
import * as testimonialController from '../controllers/testimonialController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import upload from '../middleware/upload.js';
import * as testimonialValidator from '../validators/testimonialValidator.js';

const router = express.Router();

// Public
router.get('/', testimonialController.listTestimonials);

// Admin
router.use(protect, restrictTo('admin', 'manager'));

router.get('/admin/list', testimonialController.adminListTestimonials);
router.get('/:id', testimonialController.getTestimonialById);
router.post(
  '/',
  upload.single('photo'),
  validate({ body: testimonialValidator.createTestimonial }),
  testimonialController.createTestimonial
);
router.patch(
  '/:id',
  upload.single('photo'),
  validate({ body: testimonialValidator.updateTestimonial }),
  testimonialController.updateTestimonial
);
router.patch('/:id/toggle-status', testimonialController.toggleTestimonialStatus);
router.delete('/:id', testimonialController.deleteTestimonial);

export default router;
