import express from 'express';
import * as categoryController from '../controllers/categoryController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import upload from '../middleware/upload.js';
import * as categoryValidator from '../validators/categoryValidator.js';

const router = express.Router();

// Public
router.get('/', categoryController.listCategories);
router.get('/:slug', categoryController.getCategoryBySlug);

// Admin
router.use(protect, restrictTo('admin', 'manager'));

router.get('/admin/list', categoryController.adminListCategories);
router.post(
  '/',
  upload.single('image'),
  validate({ body: categoryValidator.createCategory }),
  categoryController.createCategory
);
router.patch(
  '/:id',
  upload.single('image'),
  validate({ body: categoryValidator.updateCategory }),
  categoryController.updateCategory
);
router.delete('/:id', categoryController.deleteCategory);

export default router;
