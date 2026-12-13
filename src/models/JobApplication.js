import mongoose from 'mongoose';

const jobApplicationSchema = new mongoose.Schema(
  {
    job: { type: mongoose.Schema.Types.ObjectId, ref: 'JobPosting', required: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 150 },
    phone: { type: String, trim: true, maxlength: 30 },
    resume: {
      url: { type: String, required: true },
      publicId: { type: String, required: true },
    },
    coverNote: { type: String, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: ['new', 'reviewed', 'shortlisted', 'rejected', 'hired'],
      default: 'new',
    },
  },
  { timestamps: true }
);

jobApplicationSchema.index({ job: 1, status: 1 });

export default mongoose.model('JobApplication', jobApplicationSchema);
