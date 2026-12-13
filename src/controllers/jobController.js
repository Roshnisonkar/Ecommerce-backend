import JobPosting from '../models/JobPosting.js';
import JobApplication from '../models/JobApplication.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getPagination } from '../utils/pagination.js';
import { generateUniqueSlug } from '../utils/slugify.js';
import * as cloudinaryService from '../services/cloudinaryService.js';

const buildJobFilter = (query) => {
  const filter = { isActive: true };
  if (query.department) filter.department = query.department;
  if (query.location) filter.location = { $regex: query.location, $options: 'i' };
  if (query.type) filter.type = query.type;
  if (query.search) {
    filter.$or = [
      { title: { $regex: query.search, $options: 'i' } },
      { department: { $regex: query.search, $options: 'i' } },
    ];
  }
  return filter;
};

// ---------- Public ----------

const listJobs = asyncHandler(async (req, res) => {
  const filter = buildJobFilter(req.query);
  const jobs = await JobPosting.find(filter).sort({ createdAt: -1 });
  return new ApiResponse(200, { jobs }).send(res);
});

const getJobBySlug = asyncHandler(async (req, res) => {
  const job = await JobPosting.findOne({ slug: req.params.slug, isActive: true });
  if (!job) throw ApiError.notFound('Job posting not found.');
  return new ApiResponse(200, { job }).send(res);
});

// ---------- Admin: job postings ----------

const adminListJobs = asyncHandler(async (req, res) => {
  const { page, limit, skip, buildMeta } = getPagination(req.query);
  const filter = {};
  if (req.query.search) filter.title = { $regex: req.query.search, $options: 'i' };
  if (req.query.status === 'active') filter.isActive = true;
  if (req.query.status === 'inactive') filter.isActive = false;

  const [jobs, total] = await Promise.all([
    JobPosting.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    JobPosting.countDocuments(filter),
  ]);

  return new ApiResponse(200, { jobs }, 'Job postings fetched.', buildMeta(total)).send(res);
});

const createJob = asyncHandler(async (req, res) => {
  const slug = await generateUniqueSlug(JobPosting, req.body.title);
  const job = await JobPosting.create({ ...req.body, slug });
  return new ApiResponse(201, { job }, 'Job posting created successfully.').send(res);
});

const updateJob = asyncHandler(async (req, res) => {
  const job = await JobPosting.findById(req.params.id);
  if (!job) throw ApiError.notFound('Job posting not found.');

  if (req.body.title && req.body.title !== job.title) {
    req.body.slug = await generateUniqueSlug(JobPosting, req.body.title, job._id);
  }

  Object.assign(job, req.body);
  await job.save();

  return new ApiResponse(200, { job }, 'Job posting updated successfully.').send(res);
});

const toggleJobStatus = asyncHandler(async (req, res) => {
  const job = await JobPosting.findById(req.params.id);
  if (!job) throw ApiError.notFound('Job posting not found.');
  job.isActive = !job.isActive;
  await job.save();
  return new ApiResponse(
    200,
    { job },
    `Job posting ${job.isActive ? 'activated' : 'deactivated'}.`
  ).send(res);
});

const deleteJob = asyncHandler(async (req, res) => {
  const job = await JobPosting.findByIdAndDelete(req.params.id);
  if (!job) throw ApiError.notFound('Job posting not found.');

  const applications = await JobApplication.find({ job: job._id }).select('resume.publicId');
  await cloudinaryService.deleteMultiple(applications.map((a) => a.resume?.publicId));
  await JobApplication.deleteMany({ job: job._id });

  return new ApiResponse(200, null, 'Job posting deleted successfully.').send(res);
});

// ---------- Public: apply to a job ----------

const applyToJob = asyncHandler(async (req, res) => {
  const job = await JobPosting.findOne({ _id: req.params.id, isActive: true });
  if (!job) throw ApiError.notFound('Job posting not found.');

  if (!req.file) throw ApiError.badRequest('A resume file is required.');

  const resume = await cloudinaryService.uploadRawBuffer(req.file.buffer, 'ecommerce/resumes');

  const application = await JobApplication.create({
    ...req.body,
    job: job._id,
    resume,
  });

  return new ApiResponse(201, { application }, 'Application submitted successfully.').send(res);
});

// ---------- Admin: applications ----------

const listApplicationsForJob = asyncHandler(async (req, res) => {
  const { page, limit, skip, buildMeta } = getPagination(req.query);
  const filter = { job: req.params.id };
  if (req.query.status) filter.status = req.query.status;

  const [applications, total] = await Promise.all([
    JobApplication.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    JobApplication.countDocuments(filter),
  ]);

  return new ApiResponse(200, { applications }, 'Applications fetched.', buildMeta(total)).send(res);
});

const adminListApplications = asyncHandler(async (req, res) => {
  const { page, limit, skip, buildMeta } = getPagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.job) filter.job = req.query.job;
  if (req.query.search) {
    filter.$or = [
      { name: { $regex: req.query.search, $options: 'i' } },
      { email: { $regex: req.query.search, $options: 'i' } },
    ];
  }

  const [applications, total] = await Promise.all([
    JobApplication.find(filter)
      .populate('job', 'title department')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    JobApplication.countDocuments(filter),
  ]);

  return new ApiResponse(200, { applications }, 'Applications fetched.', buildMeta(total)).send(res);
});

const updateApplicationStatus = asyncHandler(async (req, res) => {
  const application = await JobApplication.findById(req.params.applicationId);
  if (!application) throw ApiError.notFound('Application not found.');
  application.status = req.body.status;
  await application.save();
  return new ApiResponse(200, { application }, 'Application status updated.').send(res);
});

const deleteApplication = asyncHandler(async (req, res) => {
  const application = await JobApplication.findByIdAndDelete(req.params.applicationId);
  if (!application) throw ApiError.notFound('Application not found.');
  await cloudinaryService.deleteRaw(application.resume?.publicId);
  return new ApiResponse(200, null, 'Application deleted successfully.').send(res);
});

export {
  listJobs,
  getJobBySlug,
  adminListJobs,
  createJob,
  updateJob,
  toggleJobStatus,
  deleteJob,
  applyToJob,
  listApplicationsForJob,
  adminListApplications,
  updateApplicationStatus,
  deleteApplication,
};
