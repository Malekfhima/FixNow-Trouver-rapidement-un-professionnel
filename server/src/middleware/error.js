import { ApiError } from '../utils/errors.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route introuvable : ${req.method} ${req.originalUrl}`, 'route-not-found'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(error, _req, res, _next) {
  let status = error.status ?? 500;
  let message = error.message ?? 'Erreur serveur.';
  let code = error.code;
  let details = error.details;

  if (error.name === 'ValidationError') {
    status = 400;
    code = 'validation-error';
    message = 'Données invalides.';
    details = Object.values(error.errors ?? {}).map((entry) => ({
      path: entry.path,
      message: entry.message,
    }));
  } else if (error.name === 'CastError') {
    status = 400;
    code = 'invalid-id';
    message = 'Identifiant invalide.';
  } else if (error.code === 11000) {
    status = 409;
    code = 'duplicate-key';
    const field = Object.keys(error.keyValue ?? {})[0];
    message = field === 'email' ? 'Cette adresse e-mail est déjà utilisée.' : 'Cet élément existe déjà.';
  } else if (error.type === 'entity.too.large') {
    status = 413;
    message = 'Requête trop volumineuse.';
  } else if (error.code === 'LIMIT_FILE_SIZE') {
    status = 413;
    message = 'Image trop lourde : 5 Mo maximum.';
  }

  if (status >= 500) {
    console.error('[api]', error);
    if (env.isProduction) message = 'Erreur serveur.';
  }

  res.status(status).json({
    error: {
      message,
      code: code ?? 'error',
      ...(details ? { details } : {}),
    },
  });
}
