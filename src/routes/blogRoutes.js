import express from 'express';
import * as blogController from '../controllers/blogController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import upload from '../middleware/upload.js';
import * as blogValidator from '../validators/blogValidator.js';

const router = express.Router();

// Public
router.get('/', blogController.listBlogs);
router.get('/:slug', blogController.getBlogBySlug);
router.get('/:slug/related', blogController.getRelatedBlogs);

// Admin
router.use(protect, restrictTo('admin', 'manager'));

router.get('/admin/list', blogController.adminListBlogs);
router.post(
  '/',
  upload.single('image'),
  validate({ body: blogValidator.createBlog }),
  blogController.createBlog
);
router.patch(
  '/:id',
  upload.single('image'),
  validate({ body: blogValidator.updateBlog }),
  blogController.updateBlog
);
router.patch('/:id/toggle-status', blogController.toggleBlogStatus);
router.delete('/:id', blogController.deleteBlog);

export default router;
