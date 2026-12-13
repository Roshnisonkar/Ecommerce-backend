import express from 'express';
import * as bannerController from '../controllers/bannerController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import upload from '../middleware/upload.js';
import * as bannerValidator from '../validators/bannerValidator.js';

const router = express.Router();

// Public
router.get('/', bannerController.listBanners);

// Admin
router.use(protect, restrictTo('admin', 'manager'));

router.get('/admin/list', bannerController.adminListBanners);
router.get('/:id', bannerController.getBannerById);
router.post(
  '/',
  upload.single('image'),
  validate({ body: bannerValidator.createBanner }),
  bannerController.createBanner
);
router.patch(
  '/:id',
  upload.single('image'),
  validate({ body: bannerValidator.updateBanner }),
  bannerController.updateBanner
);
router.patch('/:id/toggle-status', bannerController.toggleBannerStatus);
router.delete('/:id', bannerController.deleteBanner);

export default router;
