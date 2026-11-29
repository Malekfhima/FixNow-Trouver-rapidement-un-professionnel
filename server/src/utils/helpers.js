/** Valide une partie de la requête avec un schéma Zod. */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    const error = new Error('Données invalides.');
    error.status = 400;
    error.code = 'validation-error';
    error.details = details;
    return next(error);
  }
  req[source] = result.data;
  return next();
};

/** Pagination simple : ?page=1&limit=20 (limit plafonné à 100). */
export function getPagination(query) {
  const page = Math.max(1, Number.parseInt(query.page ?? '1', 10) || 1);
  const rawLimit = Number.parseInt(query.limit ?? '20', 10) || 20;
  const limit = Math.min(100, Math.max(1, rawLimit));
  return { page, limit, skip: (page - 1) * limit };
}

/** Réponse paginée homogène. */
export function paginated(items, total, { page, limit }) {
  return {
    items,
    page,
    limit,
    total,
    hasMore: page * limit < total,
  };
}
