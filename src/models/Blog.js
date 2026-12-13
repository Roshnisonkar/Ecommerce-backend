import mongoose from 'mongoose';

const blogSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    slug: { type: String, required: true, unique: true, lowercase: true, index: true },
    excerpt: { type: String, required: true, trim: true, maxlength: 300 },
    content: { type: [String], required: true },
    image: {
      url: { type: String, required: true },
      publicId: { type: String, required: true },
    },
    category: { type: String, required: true, trim: true, maxlength: 60 },
    author: { type: String, required: true, trim: true, maxlength: 100 },
    publishedAt: { type: Date, default: Date.now },
    featured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

blogSchema.index({ isActive: 1, publishedAt: -1 });
blogSchema.index({ category: 1 });

export default mongoose.model('Blog', blogSchema);
