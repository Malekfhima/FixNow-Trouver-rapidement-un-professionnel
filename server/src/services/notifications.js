import { Notification } from '../models/Notification.js';
import { emitToUser } from '../realtime/socket.js';

/**
 * Crée une notification persistée puis la pousse en temps réel au destinataire.
 * Les erreurs d'émission (socket non initialisé) ne doivent pas casser l'action métier.
 */
export async function notify({ user, actor, type, title, body, relatedId }) {
  const notification = await Notification.create({
    user,
    actor,
    type,
    title,
    body,
    relatedId: relatedId ? relatedId.toString() : undefined,
  });

  emitToUser(user, 'notification', {
    id: notification._id.toString(),
    type,
    title,
    body,
    relatedId: notification.relatedId,
    read: false,
    createdAt: notification.createdAt,
  });

  return notification;
}
