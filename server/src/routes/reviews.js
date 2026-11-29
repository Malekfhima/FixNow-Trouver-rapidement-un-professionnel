import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Review } from '../models/Review.js';
import { ServiceRequest } from '../models/ServiceRequest.js';
import { Professional } from '../models/Professional.js';
import { ApiError } from '../utils/errors.js';
import { getPagination, paginated, validate } from '../utils/helpers.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { notify } from '../services/notifications.js';
import { reviewJSON } from '../services/serializers.js';

const router = Router();
router.use(authenticate);

const createSchema = z.object({
  requestId: z.string().min(1),
  rating: z.number().int().min(1, 'Note entre 1 et 5.').max(5, 'Note entre 1 et 5.'),
  comment: z.string().trim().max(1000).optional(),
});

/** POST /api/reviews — avis du client après une prestation terminée. */
router.post('/', validate(createSchema), async (req, res) => {
  const { requestId, rating, comment } = req.body;
  if (!mongoose.isValidObjectId(requestId)) throw ApiError.badRequest('Demande invalide.');

  const request = await ServiceRequest.findById(requestId);
  if (!request) throw ApiError.notFound('Demande introuvable.');
  if (request.client.toString() !== req.user._id.toString()) {
    throw ApiError.forbidden('Seul le client de la demande peut laisser un avis.');
  }
  if (request.status !== 'completed') {
    throw ApiError.badRequest('Vous pourrez laisser un avis une fois la prestation terminée.');
  }
  if (request.reviewed) throw ApiError.conflict('Un avis a déjà été laissé pour cette demande.');

  const review = await Review.create({
    request: request._id,
    client: req.user._id,
    professional: request.professional,
    rating,
    comment,
  });

  request.reviewed = true;
  await request.save();

  const [stats] = await Review.aggregate([
    { $match: { professional: request.professional } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);

  await Professional.updateOne(
    { user: request.professional },
    {
      $set: {
        ratingAvg: stats ? Math.round(stats.avg * 100) / 100 : 0,
        ratingCount: stats?.count ?? 0,
        reviewCount: stats?.count ?? 0,
      },
    },
  );

  await notify({
    user: request.professional,
    actor: req.user._id,
    type: 'reviewReceived',
    title: 'Nouvel avis reçu',
    body: `${req.user.name} vous a attribué ${rating}/5.`,
    relatedId: request._id,
  });

  const populated = await review.populate('client', 'name avatarUrl role');
  res.status(201).json({ review: reviewJSON(populated) });
});

/** GET /api/reviews/mine — avis reçus par le professionnel connecté. */
router.get('/mine', requireRole('pro', 'admin'), async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = { professional: req.user._id };

  const [items, total, stats] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('client', 'name avatarUrl role'),
    Review.countDocuments(filter),
    Review.aggregate([
      { $match: filter },
      { $group: { _id: null, avg: { $avg: '$rating' } } },
    ]),
  ]);

  res.json({
    ...paginated(items.map(reviewJSON), total, { page, limit }),
    average: stats[0]?.avg ? Math.round(stats[0].avg * 10) / 10 : 0,
  });
});

export default router;
