import { Router } from 'express';
import { z } from 'zod';
import { Report } from '../models/Report.js';
import { validate } from '../utils/helpers.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

const reportSchema = z.object({
  targetType: z.enum(['user', 'professional', 'request', 'message']),
  targetId: z.string().min(1),
  reason: z.string().trim().min(5, 'Merci de préciser le motif.').max(1000),
});

/** POST /api/reports — signalement d'un contenu (modération admin). */
router.post('/', authenticate, validate(reportSchema), async (req, res) => {
  const report = await Report.create({ ...req.body, reporter: req.user._id });
  res.status(201).json({ report: { id: report._id.toString(), status: report.status } });
});

export default router;
