import express from 'express';
import * as brandController from '../controllers/brandController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import upload from '../middleware/upload.js';
import * as brandValidator from '../validators/brandValidator.js';

const router = express.Router();

// Public
router.get('/', brandController.listBrands);
router.get('/:slug', brandController.getBrandBySlug);

// Admin
router.use(protect, restrictTo('admin', 'manager'));

router.get('/admin/list', brandController.adminListBrands);
router.post(
  '/',
  upload.single('logo'),
  validate({ body: brandValidator.createBrand }),
  brandController.createBrand
);
router.patch(
  '/:id',
  upload.single('logo'),
  validate({ body: brandValidator.updateBrand }),
  brandController.updateBrand
);
router.delete('/:id', brandController.deleteBrand);

export default router;
