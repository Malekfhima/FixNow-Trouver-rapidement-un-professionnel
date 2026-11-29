import { User } from '../models/User.js';
import { ApiError } from '../utils/errors.js';
import { verifyToken } from '../utils/token.js';

function extractToken(req) {
  const header = req.headers.authorization ?? '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

async function resolveUser(token) {
  const payload = verifyToken(token);
  const user = await User.findById(payload.sub).select(
    'name email phone avatarUrl city role isActive',
  );
  if (!user || !user.isActive) throw ApiError.unauthorized('Compte introuvable ou désactivé.');
  return user;
}

/** Exige un JWT valide et attache `req.user`. */
export async function authenticate(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) throw ApiError.unauthorized();
    req.user = await resolveUser(token);
    next();
  } catch (error) {
    if (error instanceof ApiError) return next(error);
    return next(ApiError.unauthorized('Session expirée ou invalide.'));
  }
}

/** Attache `req.user` si un token valide est présent, sans bloquer la requête. */
export async function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (token) req.user = await resolveUser(token);
  } catch {
    req.user = undefined;
  }
  next();
}

/** Restreint l'accès aux rôles fournis. */
export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden('Vous n’avez pas les droits pour cette action.'));
    }
    return next();
  };
}
