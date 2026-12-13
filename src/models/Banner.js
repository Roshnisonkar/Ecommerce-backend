import mongoose from 'mongoose';

const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    subtitle: { type: String, trim: true, maxlength: 300 },
    image: {
      url: { type: String, required: true },
      publicId: { type: String, required: true },
    },
    link: { type: String, trim: true },
    buttonText: { type: String, trim: true, maxlength: 50 },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

bannerSchema.index({ isActive: 1, sortOrder: 1 });

export default mongoose.model('Banner', bannerSchema);
