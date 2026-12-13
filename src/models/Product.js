import mongoose from 'mongoose';

const specificationSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, trim: true },
    value: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    description: { type: String, required: true },
    shortDescription: { type: String, maxlength: 300 },

    brand: { type: mongoose.Schema.Types.ObjectId, ref: 'Brand' },
    // Products can be assigned to a top-level Category or a Subcategory;
    // categoryType tells Mongoose which collection `category` points into.
    categoryType: { type: String, enum: ['Category', 'Subcategory'], required: true },
    category: { type: mongoose.Schema.Types.ObjectId, refPath: 'categoryType', required: true, index: true },

    price: { type: Number, required: true, min: 0 },
    compareAtPrice: { type: Number, min: 0 }, // original price for discount display
    costPrice: { type: Number, min: 0, select: false },

    images: [
      {
        url: { type: String, required: true },
        publicId: { type: String, required: true },
        isPrimary: { type: Boolean, default: false },
      },
    ],

    hasVariants: { type: Boolean, default: false },
    stock: { type: Number, min: 0, default: 0 }, // used when hasVariants=false
    sku: { type: String, trim: true, uppercase: true },

    specifications: [specificationSchema],
    tags: [{ type: String, trim: true, lowercase: true }],

    ratingsAverage: { type: Number, default: 0, min: 0, max: 5, set: (v) => Math.round(v * 10) / 10 },
    ratingsCount: { type: Number, default: 0 },

    totalSold: { type: Number, default: 0 },
    viewCount: { type: Number, default: 0 },

    isActive: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },

    seo: {
      metaTitle: { type: String, trim: true },
      metaDescription: { type: String, trim: true },
    },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', description: 'text', tags: 'text' });
productSchema.index({ category: 1, isActive: 1 });
productSchema.index({ brand: 1, isActive: 1 });
productSchema.index({ price: 1 });
productSchema.index({ isFeatured: 1, isActive: 1 });
productSchema.index({ createdAt: -1 });

productSchema.virtual('discountPercentage').get(function discountPercentage() {
  if (!this.compareAtPrice || this.compareAtPrice <= this.price) return 0;
  return Math.round(((this.compareAtPrice - this.price) / this.compareAtPrice) * 100);
});

productSchema.virtual('variants', {
  ref: 'ProductVariant',
  localField: '_id',
  foreignField: 'product',
});

productSchema.set('toJSON', { virtuals: true });
productSchema.set('toObject', { virtuals: true });

export default mongoose.model('Product', productSchema);
