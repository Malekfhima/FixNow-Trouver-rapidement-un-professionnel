import { Router } from 'express';
import { z } from 'zod';
import { Category } from '../models/Category.js';
import { ApiError } from '../utils/errors.js';
import { validate } from '../utils/helpers.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { categoryJSON } from '../services/serializers.js';

const router = Router();

/** GET /api/categories — liste publique des catégories de services. */
router.get('/', async (_req, res) => {
  const categories = await Category.find().sort({ order: 1, name: 1 }).lean();
  res.json({ items: categories.map(categoryJSON) });
});

const categorySchema = z.object({
  name: z.string().trim().min(2).max(60),
  slug: z.string().trim().min(2).max(60).regex(/^[a-z0-9-]+$/, 'Slug invalide.'),
  icon: z.string().trim().max(40).optional(),
  color: z.string().trim().max(20).optional(),
  bgColor: z.string().trim().max(20).optional(),
  order: z.number().int().min(0).optional(),
});

router.post('/', authenticate, requireRole('admin'), validate(categorySchema), async (req, res) => {
  const category = await Category.create(req.body);
  res.status(201).json({ category: categoryJSON(category) });
});

router.patch('/:id', authenticate, requireRole('admin'), validate(categorySchema.partial()), async (req, res) => {
  const category = await Category.findByIdAndUpdate(req.params.id, req.body, { returnDocument: 'after' });
  if (!category) throw ApiError.notFound('Catégorie introuvable.');
  res.json({ category: categoryJSON(category) });
});

router.delete('/:id', authenticate, requireRole('admin'), async (req, res) => {
  const category = await Category.findByIdAndDelete(req.params.id);
  if (!category) throw ApiError.notFound('Catégorie introuvable.');
  res.json({ ok: true });
});

export default router;
