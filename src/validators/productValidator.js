import { z } from 'zod';
import { zBoolean } from './zodHelpers.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

const specification = z.object({
  key: z.string().trim().min(1),
  value: z.string().trim().min(1),
});

const createProduct = z.object({
  name: z.string().trim().min(2).max(200),
  description: z.string().trim().min(10),
  shortDescription: z.string().trim().max(300).optional(),
  brand: objectId.optional(),
  category: objectId,
  price: z.coerce.number().min(0),
  compareAtPrice: z.coerce.number().min(0).optional(),
  costPrice: z.coerce.number().min(0).optional(),
  hasVariants: zBoolean.optional(),
  stock: z.coerce.number().min(0).optional(),
  sku: z.string().trim().optional(),
  specifications: z.array(specification).optional(),
  tags: z.array(z.string().trim()).optional(),
  isFeatured: zBoolean.optional(),
  seo: z
    .object({
      metaTitle: z.string().trim().optional(),
      metaDescription: z.string().trim().optional(),
    })
    .optional(),
});

const updateProduct = createProduct.partial();

const createVariant = z.object({
  attributes: z.record(z.string()).optional(),
  price: z.coerce.number().min(0),
  compareAtPrice: z.coerce.number().min(0).optional(),
  stock: z.coerce.number().min(0),
  sku: z.string().trim().min(1),
});

const listProductsQuery = z.object({
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  search: z.string().trim().optional(),
  // Accepts either an ObjectId or a slug (e.g. nav links filter by category slug).
  category: z.string().trim().min(1).optional(),
  brand: z.string().trim().min(1).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  rating: z.coerce.number().min(0).max(5).optional(),
  inStock: zBoolean.optional(),
  sort: z.string().optional(),
  featured: zBoolean.optional(),
});

export { createProduct, updateProduct, createVariant, listProductsQuery, objectId };
