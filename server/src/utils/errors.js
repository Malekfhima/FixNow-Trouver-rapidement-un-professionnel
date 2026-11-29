/** Erreur métier portant un statut HTTP et un code stable pour le client. */
export class ApiError extends Error {
  constructor(status, message, code = undefined, details = undefined) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }

  static badRequest(message, details) {
    return new ApiError(400, message, 'bad-request', details);
  }

  static unauthorized(message = 'Authentification requise.') {
    return new ApiError(401, message, 'unauthorized');
  }

  static forbidden(message = 'Action non autorisée.') {
    return new ApiError(403, message, 'forbidden');
  }

  static notFound(message = 'Élément introuvable.') {
    return new ApiError(404, message, 'not-found');
  }

  static conflict(message) {
    return new ApiError(409, message, 'conflict');
  }
}
