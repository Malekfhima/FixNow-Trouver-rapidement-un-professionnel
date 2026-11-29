import { Router } from 'express';
import mongoose from 'mongoose';
import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/errors.js';
import { getPagination, paginated } from '../utils/helpers.js';
import { authenticate } from '../middleware/auth.js';
import { notificationJSON } from '../services/serializers.js';

const router = Router();
router.use(authenticate);

/** GET /api/notifications — notifications du destinataire connecté. */
router.get('/', async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { user: req.user._id };
  if (req.query.unread === 'true') filter.read = false;

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: req.user._id, read: false }),
  ]);

  res.json({ ...paginated(items.map(notificationJSON), total, { page, limit }), unreadCount });
});

router.patch('/read-all', async (req, res) => {
  const result = await Notification.updateMany({ user: req.user._id, read: false }, { $set: { read: true } });
  res.json({ ok: true, updated: result.modifiedCount });
});

router.patch('/:id/read', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.badRequest('Identifiant invalide.');
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user._id },
    { $set: { read: true } },
    { returnDocument: 'after' },
  );
  if (!notification) throw ApiError.notFound('Notification introuvable.');
  res.json({ notification: notificationJSON(notification) });
});

export default router;
