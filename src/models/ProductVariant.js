import mongoose from 'mongoose';

const productVariantSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    sku: { type: String, required: true, unique: true, trim: true, uppercase: true },
    attributes: {
      // e.g. { size: 'M', color: 'Black' }
      type: Map,
      of: String,
      default: {},
    },
    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, min: 0 },
    stock: { type: Number, required: true, min: 0, default: 0 },
    images: [
      {
        url: String,
        publicId: String,
      },
    ],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

productVariantSchema.index({ product: 1, isActive: 1 });

export default mongoose.model('ProductVariant', productVariantSchema);
