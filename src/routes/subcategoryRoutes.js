import express from 'express';
import * as subcategoryController from '../controllers/subcategoryController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import upload from '../middleware/upload.js';
import * as subcategoryValidator from '../validators/subcategoryValidator.js';

const router = express.Router();

// Public
router.get('/', subcategoryController.listSubcategories);
router.get('/:slug', subcategoryController.getSubcategoryBySlug);

// Admin
router.use(protect, restrictTo('admin', 'manager'));

router.get('/admin/list', subcategoryController.adminListSubcategories);
router.post(
  '/',
  upload.single('image'),
  validate({ body: subcategoryValidator.createSubcategory }),
  subcategoryController.createSubcategory
);
router.patch(
  '/:id',
  upload.single('image'),
  validate({ body: subcategoryValidator.updateSubcategory }),
  subcategoryController.updateSubcategory
);
router.delete('/:id', subcategoryController.deleteSubcategory);

export default router;
