import mongoose from "mongoose";

const testimonialSchema = new mongoose.Schema(
  {
    customerName: { type: String, required: true, trim: true, maxlength: 100 },
    customerTitle: { type: String, trim: true, maxlength: 150 },
    quote: { type: String, required: true, trim: true, maxlength: 600 },
    photo: {
      url: { type: String, default: "" },
      publicId: { type: String, default: "" },
    },
    rating: { type: Number, min: 1, max: 5 },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true },
);

testimonialSchema.index({ isActive: 1, sortOrder: 1 });

export default mongoose.model("Testimonial", testimonialSchema);
