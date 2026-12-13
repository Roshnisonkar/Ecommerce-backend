import express from 'express';
import * as productController from '../controllers/productController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import upload from '../middleware/upload.js';
import parseJsonFields from '../middleware/parseJsonFields.js';
import * as productValidator from '../validators/productValidator.js';

const parseProductJsonFields = parseJsonFields(['specifications', 'tags', 'seo']);

const router = express.Router();

// Public
router.get('/', validate({ query: productValidator.listProductsQuery }), productController.listProducts);
router.get('/featured', productController.getFeaturedProducts);
router.get('/best-sellers', productController.getBestSellers);
router.get('/new-arrivals', productController.getNewArrivals);
router.get('/:slug', productController.getProductBySlug);
router.get('/:slug/related', productController.getRelatedProducts);

// Admin
router.use(protect, restrictTo('admin', 'manager'));

router.get('/admin/list', productController.adminListProducts);
router.post(
  '/',
  upload.array('images', 8),
  parseProductJsonFields,
  validate({ body: productValidator.createProduct }),
  productController.createProduct
);
router.patch(
  '/:id',
  upload.array('images', 8),
  parseProductJsonFields,
  validate({ body: productValidator.updateProduct }),
  productController.updateProduct
);
router.delete('/:id/images/:imageId', productController.deleteProductImage);
router.delete('/:id', productController.deleteProduct);
router.patch('/:id/toggle-status', productController.toggleProductStatus);

router.post(
  '/:id/variants',
  upload.array('images', 5),
  validate({ body: productValidator.createVariant }),
  productController.addVariant
);
router.patch('/:id/variants/:variantId', productController.updateVariant);
router.delete('/:id/variants/:variantId', productController.deleteVariant);

export default router;
