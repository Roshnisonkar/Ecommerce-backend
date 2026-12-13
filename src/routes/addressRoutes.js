import express from 'express';
import * as addressController from '../controllers/addressController.js';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import * as addressValidator from '../validators/addressValidator.js';

const router = express.Router();

// User (requires login)
router.use(protect);

router.get('/', addressController.listAddresses);
router.post('/', validate({ body: addressValidator.createAddress }), addressController.createAddress);
router.patch(
  '/:id',
  validate({ body: addressValidator.updateAddress }),
  addressController.updateAddress
);
router.delete('/:id', addressController.deleteAddress);
router.patch('/:id/default', addressController.setDefaultAddress);

export default router;
