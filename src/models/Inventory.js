import mongoose from 'mongoose';

const inventorySchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    variant: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductVariant', default: null },
    quantityOnHand: { type: Number, required: true, min: 0, default: 0 },
    quantityReserved: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, default: 10, min: 0 },
    warehouseLocation: { type: String, default: 'default' },
  },
  { timestamps: true }
);

inventorySchema.index({ product: 1, variant: 1 }, { unique: true });

inventorySchema.virtual('quantityAvailable').get(function quantityAvailable() {
  return Math.max(this.quantityOnHand - this.quantityReserved, 0);
});

inventorySchema.set('toJSON', { virtuals: true });
inventorySchema.set('toObject', { virtuals: true });

export default mongoose.model('Inventory', inventorySchema);
