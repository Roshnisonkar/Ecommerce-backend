import Blog from '../models/Blog.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { generateUniqueSlug } from '../utils/slugify.js';
import * as cloudinaryService from '../services/cloudinaryService.js';

// Admin submits the article body as one textarea; blank lines separate
// paragraphs, matching how the storefront renders `content` as an array.
const toParagraphs = (text) =>
  text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

const buildBlogFilter = (query) => {
  const filter = {};
  if (query.category) filter.category = query.category;
  if (query.featured) filter.featured = true;
  if (query.search) filter.title = { $regex: query.search, $options: 'i' };
  return filter;
};

// ---------- Public ----------

const listBlogs = asyncHandler(async (req, res) => {
  const filter = { ...buildBlogFilter(req.query), isActive: true };
  const blogs = await Blog.find(filter).sort({ publishedAt: -1 });
  return new ApiResponse(200, { blogs }).send(res);
});

const getBlogBySlug = asyncHandler(async (req, res) => {
  const blog = await Blog.findOne({ slug: req.params.slug, isActive: true });
  if (!blog) throw ApiError.notFound('Blog post not found.');
  return new ApiResponse(200, { blog }).send(res);
});

const getRelatedBlogs = asyncHandler(async (req, res) => {
  const blog = await Blog.findOne({ slug: req.params.slug });
  if (!blog) throw ApiError.notFound('Blog post not found.');

  const limit = Number(req.query.limit) || 3;
  const related = await Blog.find({
    _id: { $ne: blog._id },
    isActive: true,
    category: blog.category,
  })
    .sort({ publishedAt: -1 })
    .limit(limit);

  if (related.length < limit) {
    const fillerIds = [blog._id, ...related.map((b) => b._id)];
    const filler = await Blog.find({ _id: { $nin: fillerIds }, isActive: true })
      .sort({ publishedAt: -1 })
      .limit(limit - related.length);
    related.push(...filler);
  }

  return new ApiResponse(200, { blogs: related }).send(res);
});

// ---------- Admin ----------

const adminListBlogs = asyncHandler(async (req, res) => {
  const filter = buildBlogFilter(req.query);
  if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
  const blogs = await Blog.find(filter).sort({ publishedAt: -1 });
  return new ApiResponse(200, { blogs }).send(res);
});

const createBlog = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('A featured image is required.');

  const existing = await Blog.findOne({ title: req.body.title });
  if (existing) throw ApiError.conflict('Blog title already exists.');

  const slug = await generateUniqueSlug(Blog, req.body.title);
  const image = await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/blogs');

  const blog = await Blog.create({
    ...req.body,
    slug,
    image,
    content: toParagraphs(req.body.content),
  });

  return new ApiResponse(201, { blog }, 'Blog post created successfully.').send(res);
});

const updateBlog = asyncHandler(async (req, res) => {
  const blog = await Blog.findById(req.params.id);
  if (!blog) throw ApiError.notFound('Blog post not found.');

  if (req.body.title && req.body.title !== blog.title) {
    const existing = await Blog.findOne({ title: req.body.title, _id: { $ne: blog._id } });
    if (existing) throw ApiError.conflict('Blog title already exists.');
    req.body.slug = await generateUniqueSlug(Blog, req.body.title, blog._id);
  }

  if (req.body.content) {
    req.body.content = toParagraphs(req.body.content);
  }

  if (req.file) {
    if (blog.image?.publicId) await cloudinaryService.deleteImage(blog.image.publicId);
    blog.image = await cloudinaryService.uploadBuffer(req.file.buffer, 'ecommerce/blogs');
  }

  Object.assign(blog, req.body);
  await blog.save();

  return new ApiResponse(200, { blog }, 'Blog post updated successfully.').send(res);
});

const deleteBlog = asyncHandler(async (req, res) => {
  const blog = await Blog.findByIdAndDelete(req.params.id);
  if (!blog) throw ApiError.notFound('Blog post not found.');
  if (blog.image?.publicId) await cloudinaryService.deleteImage(blog.image.publicId);

  return new ApiResponse(200, null, 'Blog post deleted successfully.').send(res);
});

const toggleBlogStatus = asyncHandler(async (req, res) => {
  const blog = await Blog.findById(req.params.id);
  if (!blog) throw ApiError.notFound('Blog post not found.');
  blog.isActive = !blog.isActive;
  await blog.save();
  return new ApiResponse(200, { blog }, `Blog post ${blog.isActive ? 'published' : 'unpublished'}.`).send(res);
});

export {
  listBlogs,
  adminListBlogs,
  getBlogBySlug,
  getRelatedBlogs,
  createBlog,
  updateBlog,
  deleteBlog,
  toggleBlogStatus,
};
