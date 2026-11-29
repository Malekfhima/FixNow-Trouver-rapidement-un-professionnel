import { REQUEST_STATUSES } from '../models/ServiceRequest.js';

/**
 * Machine à états des demandes de service.
 *
 * Règles :
 *  - le client peut annuler tant que la prestation n'est pas terminée ;
 *  - le professionnel accepte / refuse / devis / démarre / termine ;
 *  - le client accepte le devis (quoted → accepted) ;
 *  - `completed` et `cancelled` sont terminaux.
 */
const CLIENT_TRANSITIONS = {
  pending: ['cancelled'],
  accepted: ['cancelled'],
  quoted: ['accepted', 'declined', 'cancelled'],
  inProgress: ['cancelled'],
};

const PRO_TRANSITIONS = {
  pending: ['accepted', 'declined'],
  accepted: ['inProgress'],
  inProgress: ['completed'],
};

/** @returns {{ ok: true } | { ok: false, reason: string }} */
export function assertTransition(status, next, role) {
  if (!REQUEST_STATUSES.includes(next)) {
    return { ok: false, reason: 'Statut inconnu.' };
  }
  if (role === 'admin') return { ok: true };
  const map = role === 'pro' ? PRO_TRANSITIONS : CLIENT_TRANSITIONS;
  const allowed = map[status] ?? [];
  if (!allowed.includes(next)) {
    return {
      ok: false,
      reason: `Transition « ${status} → ${next} » non autorisée pour ce rôle.`,
    };
  }
  return { ok: true };
}
