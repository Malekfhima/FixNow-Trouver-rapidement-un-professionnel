import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Professional } from '../models/Professional.js';
import { ServiceRequest, REQUEST_STATUSES } from '../models/ServiceRequest.js';
import { Review } from '../models/Review.js';
import { Report } from '../models/Report.js';
import { ApiError } from '../utils/errors.js';
import { getPagination, paginated, validate } from '../utils/helpers.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { notify } from '../services/notifications.js';
import { professionalJSON, userSummary } from '../services/serializers.js';

const router = Router();
router.use(authenticate, requireRole('admin'));

/** GET /api/admin/stats — compteurs du tableau de bord. */
router.get('/stats', async (_req, res) => {
  const [users, pros, pendingPros, requests, requestByStatus, reviews, openReports] = await Promise.all([
    User.countDocuments(),
    Professional.countDocuments({ status: 'approved' }),
    Professional.countDocuments({ status: 'pending' }),
    ServiceRequest.countDocuments(),
    ServiceRequest.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Review.countDocuments(),
    Report.countDocuments({ status: 'open' }),
  ]);

  res.json({
    stats: {
      users,
      approvedProfessionals: pros,
      pendingProfessionals: pendingPros,
      requests,
      reviews,
      openReports,
      requestsByStatus: Object.fromEntries(
        REQUEST_STATUSES.map((status) => [
          status,
          requestByStatus.find((entry) => entry._id === status)?.count ?? 0,
        ]),
      ),
    },
  });
});

/** GET /api/admin/professionals?status=pending — validation des professionnels. */
router.get('/professionals', async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;

  const [items, total] = await Promise.all([
    Professional.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('user', 'name avatarUrl email phone city role')
      .populate('categories'),
    Professional.countDocuments(filter),
  ]);

  res.json(paginated(items.map(professionalJSON), total, { page, limit }));
});

const statusSchema = z.object({ status: z.enum(['approved', 'rejected', 'pending']) });

/** PATCH /api/admin/professionals/:id/status — approuve ou rejette un profil. */
router.patch('/professionals/:id/status', validate(statusSchema), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.badRequest('Identifiant invalide.');
  const pro = await Professional.findById(req.params.id).populate('user', 'name');
  if (!pro) throw ApiError.notFound('Professionnel introuvable.');

  pro.status = req.body.status;
  await pro.save();

  if (req.body.status !== 'pending') {
    await notify({
      user: pro.user._id,
      actor: req.user._id,
      type: req.body.status === 'approved' ? 'proApproved' : 'proRejected',
      title: req.body.status === 'approved' ? 'Profil validé' : 'Profil refusé',
      body:
        req.body.status === 'approved'
          ? 'Votre profil est désormais visible par les clients.'
          : 'Votre profil n’a pas été validé. Complétez vos informations puis contactez le support.',
      relatedId: pro._id,
    });
  }

  const populated = await pro.populate([
    { path: 'user', select: 'name avatarUrl email phone city role' },
    { path: 'categories' },
  ]);
  res.json({ professional: professionalJSON(populated) });
});

/** GET /api/admin/users?role=&q= — annuaire des comptes. */
router.get('/users', async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  if (req.query.q) filter.$or = [
    { name: new RegExp(escapeRegex(req.query.q), 'i') },
    { email: new RegExp(escapeRegex(req.query.q), 'i') },
  ];

  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter),
  ]);

  res.json(paginated(items.map(userSummary), total, { page, limit }));
});

/** GET /api/admin/reports — signalements ouverts ou tous. */
router.get('/reports', async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;

  const [items, total] = await Promise.all([
    Report.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('reporter', 'name avatarUrl'),
    Report.countDocuments(filter),
  ]);

  res.json(
    paginated(
      items.map((report) => ({
        id: report._id.toString(),
        reporter: userSummary(report.reporter),
        targetType: report.targetType,
        targetId: report.targetId,
        reason: report.reason,
        status: report.status,
        createdAt: report.createdAt,
      })),
      total,
      { page, limit },
    ),
  );
});

const reportSchema = z.object({ status: z.enum(['open', 'resolved', 'dismissed']) });

router.patch('/reports/:id', validate(reportSchema), async (req, res) => {
  const report = await Report.findByIdAndUpdate(req.params.id, { status: req.body.status }, { returnDocument: 'after' });
  if (!report) throw ApiError.notFound('Signalement introuvable.');
  res.json({ ok: true, status: report.status });
});

/** PATCH /api/admin/users/:id/active — active ou désactive un compte. */
router.patch('/users/:id/active', validate(z.object({ isActive: z.boolean() })), async (req, res) => {
  if (req.params.id === req.user._id.toString()) {
    throw ApiError.badRequest('Vous ne pouvez pas désactiver votre propre compte.');
  }
  const user = await User.findByIdAndUpdate(req.params.id, { isActive: req.body.isActive }, { returnDocument: 'after' });
  if (!user) throw ApiError.notFound('Utilisateur introuvable.');
  res.json({ user: { ...userSummary(user), isActive: user.isActive } });
});

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export default router;
