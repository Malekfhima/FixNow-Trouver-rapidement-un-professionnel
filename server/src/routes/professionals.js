import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Professional } from '../models/Professional.js';
import { Category } from '../models/Category.js';
import { User } from '../models/User.js';
import { Review } from '../models/Review.js';
import { ApiError } from '../utils/errors.js';
import { getPagination, paginated, validate } from '../utils/helpers.js';
import { authenticate, optionalAuth, requireRole } from '../middleware/auth.js';
import { professionalJSON, reviewJSON } from '../services/serializers.js';

const router = Router();

const POPULATE = [
  { path: 'user', select: 'name avatarUrl email phone city role' },
  { path: 'categories' },
];

function sortSpec(sort, hasGeo) {
  switch (sort) {
    case 'price':
      return { hourlyRate: 1, _id: 1 };
    case 'recent':
      return { createdAt: -1, _id: 1 };
    case 'distance':
      return hasGeo ? { distance: 1 } : { ratingAvg: -1, _id: 1 };
    case 'rating':
    default:
      return { ratingAvg: -1, ratingCount: -1, _id: 1 };
  }
}

/** GET /api/professionals — recherche filtrée (texte, catégorie, ville, note, prix, géo). */
router.get('/', optionalAuth, async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const match = {};

  match.status = req.user?.role === 'admin' && req.query.status ? req.query.status : 'approved';

  if (req.query.city) match.city = new RegExp(`^${escapeRegex(req.query.city)}$`, 'i');
  if (req.query.minRating) match.ratingAvg = { $gte: Number(req.query.minRating) || 0 };
  if (req.query.maxRate) match.hourlyRate = { $lte: Number(req.query.maxRate) || 0 };
  if (req.query.available) match.availability = req.query.available;
  if (req.query.category) {
    const category = mongoose.isValidObjectId(req.query.category)
      ? await Category.findById(req.query.category).lean()
      : await Category.findOne({ slug: req.query.category }).lean();
    if (!category) return res.json(paginated([], 0, { page, limit }));
    match.categories = category._id;
  }

  if (req.query.q) {
    const regex = new RegExp(escapeRegex(req.query.q), 'i');
    const userIds = await User.find({ role: 'pro', name: regex }).distinct('_id');
    match.$or = [{ bio: regex }, { city: regex }, { user: { $in: userIds } }];
  }

  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  const hasGeo = Number.isFinite(lat) && Number.isFinite(lng) && req.query.lat !== undefined;
  const radiusKm = Math.min(100, Math.max(1, Number(req.query.radius) || 30));

  const pipeline = [];
  if (hasGeo) {
    pipeline.push({
      $geoNear: {
        near: { type: 'Point', coordinates: [lng, lat] },
        distanceField: 'distance',
        maxDistance: radiusKm * 1000,
        query: match,
        spherical: true,
      },
    });
  } else {
    pipeline.push({ $match: match });
  }

  pipeline.push({ $sort: sortSpec(req.query.sort, hasGeo) });
  pipeline.push({
    $facet: {
      items: [{ $skip: skip }, { $limit: limit }],
      meta: [{ $count: 'total' }],
    },
  });

  const [result] = await Professional.aggregate(pipeline);
  const items = result?.items ?? [];
  const total = result?.meta?.[0]?.total ?? 0;
  await Professional.populate(items, POPULATE);

  res.json(paginated(items.map(professionalJSON), total, { page, limit }));
});

/** GET /api/professionals/me — profil du professionnel connecté. */
router.get('/me', authenticate, requireRole('pro', 'admin'), async (req, res) => {
  const pro = await Professional.findOne({ user: req.user._id }).populate(POPULATE);
  res.json({ professional: pro ? professionalJSON(pro) : null });
});

const profileSchema = z.object({
  bio: z.string().trim().max(2000).optional(),
  hourlyRate: z.number().min(0).max(100000).optional(),
  city: z.string().trim().max(80).optional(),
  address: z.string().trim().max(200).optional(),
  gallery: z.array(z.string().trim().max(500)).max(20).optional(),
  availability: z.array(z.string().trim().max(20)).max(7).optional(),
  experienceYears: z.number().min(0).max(70).optional(),
  categories: z.array(z.string()).max(10).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

/** PUT /api/professionals/me — crée ou met à jour le profil du pro connecté. */
router.put('/me', authenticate, requireRole('pro', 'admin'), validate(profileSchema), async (req, res) => {
  const { categories, lat, lng, ...rest } = req.body;
  const update = { ...rest };

  if (categories) {
    const valid = await Category.find({ _id: { $in: categories.filter(mongoose.isValidObjectId) } })
      .select('_id')
      .lean();
    update.categories = valid.map((entry) => entry._id);
  }

  if (Number.isFinite(lat) && Number.isFinite(lng)) {
    update.location = { type: 'Point', coordinates: [lng, lat] };
  }

  const pro = await Professional.findOneAndUpdate(
    { user: req.user._id },
    { $set: update, $setOnInsert: { user: req.user._id, status: 'pending' } },
    { upsert: true, returnDocument: 'after', runValidators: true },
  ).populate(POPULATE);

  res.json({ professional: professionalJSON(pro) });
});

/** GET /api/professionals/:id — fiche publique. */
router.get('/:id', optionalAuth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.badRequest('Identifiant invalide.');
  const pro = await Professional.findById(req.params.id).populate(POPULATE);
  if (!pro) throw ApiError.notFound('Professionnel introuvable.');

  const isOwner = req.user && pro.user?._id?.toString() === req.user._id.toString();
  const isAdmin = req.user?.role === 'admin';
  if (pro.status !== 'approved' && !isOwner && !isAdmin) {
    throw ApiError.notFound('Professionnel introuvable.');
  }

  res.json({ professional: professionalJSON(pro) });
});

/** GET /api/professionals/:id/reviews — avis d'un professionnel. */
router.get('/:id/reviews', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.badRequest('Identifiant invalide.');
  const pro = await Professional.findById(req.params.id).select('user').lean();
  if (!pro) throw ApiError.notFound('Professionnel introuvable.');

  const { page, limit, skip } = getPagination(req.query);
  const filter = { professional: pro.user };
  const [items, total] = await Promise.all([
    Review.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('client', 'name avatarUrl role'),
    Review.countDocuments(filter),
  ]);

  res.json(paginated(items.map(reviewJSON), total, { page, limit }));
});

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export default router;
