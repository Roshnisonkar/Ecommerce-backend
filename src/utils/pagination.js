/**
 * Normalizes page/limit query params and returns skip/limit plus a
 * function to build a consistent pagination meta object.
 */
const getPagination = (query, defaultLimit = 20, maxLimit = 100) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  let limit = parseInt(query.limit, 10) || defaultLimit;
  limit = Math.min(Math.max(limit, 1), maxLimit);
  const skip = (page - 1) * limit;

  return {
    page,
    limit,
    skip,
    buildMeta: (totalItems) => ({
      page,
      limit,
      totalItems,
      totalPages: Math.max(Math.ceil(totalItems / limit), 1),
      hasNextPage: page * limit < totalItems,
      hasPrevPage: page > 1,
    }),
  };
};

export { getPagination };
