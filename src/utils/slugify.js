import slugifyLib from 'slugify';

const toSlug = (text) =>
  slugifyLib(text, { lower: true, strict: true, trim: true });

/**
 * Generates a unique slug for a mongoose model by appending a numeric
 * suffix if the base slug already exists.
 */
const generateUniqueSlug = async (Model, text, excludeId = null) => {
  const base = toSlug(text);
  let slug = base;
  let counter = 1;

  // eslint-disable-next-line no-constant-condition
  while (true) {
    const query = { slug };
    if (excludeId) query._id = { $ne: excludeId };
    // eslint-disable-next-line no-await-in-loop
    const existing = await Model.findOne(query).select('_id').lean();
    if (!existing) return slug;
    counter += 1;
    slug = `${base}-${counter}`;
  }
};

export { toSlug, generateUniqueSlug };
