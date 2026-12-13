import Testimonial from '../models/Testimonial.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import * as cloudinaryService from '../services/cloudinaryService.js';

// ---------- Public ----------

const listTestimonials = asyncHandler(async (req, res) => {
  const testimonials = await Testimonial.find({ isActive: true }).sort({ sortOrder: 1, createdAt: -1 });
  return new ApiResponse(200, { testimonials }).send(res);
});

// ---------- Admin ----------

const adminListTestimonials = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
  const testimonials = await Testimonial.find(filter).sort({ sortOrder: 1, createdAt: -1 });
  return new ApiResponse(200, { testimonials }).send(res);
});

const getTestimonialById = asyncHandler(async (req, res) => {
  const testimonial = await Testimonial.findById(req.params.id);
  if (!testimonial) throw ApiError.notFound('Testimonial not found.');
  return new ApiResponse(200, { testimonial }).send(res);
});

const createTestimonial = asyncHandler(async (req, res) => {
  const photo = req.file
    ? await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/testimonials')
    : undefined;

  const testimonial = await Testimonial.create({ ...req.body, ...(photo && { photo }) });

  return new ApiResponse(201, { testimonial }, 'Testimonial created successfully.').send(res);
});

const updateTestimonial = asyncHandler(async (req, res) => {
  const testimonial = await Testimonial.findById(req.params.id);
  if (!testimonial) throw ApiError.notFound('Testimonial not found.');

  if (req.file) {
    if (testimonial.photo?.publicId) await cloudinaryService.deleteImage(testimonial.photo.publicId);
    testimonial.photo = await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/testimonials');
  }

  Object.assign(testimonial, req.body);
  await testimonial.save();

  return new ApiResponse(200, { testimonial }, 'Testimonial updated successfully.').send(res);
});

const deleteTestimonial = asyncHandler(async (req, res) => {
  const testimonial = await Testimonial.findByIdAndDelete(req.params.id);
  if (!testimonial) throw ApiError.notFound('Testimonial not found.');
  if (testimonial.photo?.publicId) await cloudinaryService.deleteImage(testimonial.photo.publicId);

  return new ApiResponse(200, null, 'Testimonial deleted successfully.').send(res);
});

const toggleTestimonialStatus = asyncHandler(async (req, res) => {
  const testimonial = await Testimonial.findById(req.params.id);
  if (!testimonial) throw ApiError.notFound('Testimonial not found.');
  testimonial.isActive = !testimonial.isActive;
  await testimonial.save();
  return new ApiResponse(
    200,
    { testimonial },
    `Testimonial ${testimonial.isActive ? 'enabled' : 'disabled'}.`
  ).send(res);
});

export {
  listTestimonials,
  adminListTestimonials,
  getTestimonialById,
  createTestimonial,
  updateTestimonial,
  deleteTestimonial,
  toggleTestimonialStatus,
};
