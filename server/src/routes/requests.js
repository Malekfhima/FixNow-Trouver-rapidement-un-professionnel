import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { ServiceRequest, REQUEST_STATUSES } from '../models/ServiceRequest.js';
import { Professional } from '../models/Professional.js';
import { ApiError } from '../utils/errors.js';
import { getPagination, paginated, validate } from '../utils/helpers.js';
import { authenticate } from '../middleware/auth.js';
import { assertTransition } from '../state/requestStateMachine.js';
import { notify } from '../services/notifications.js';
import { requestJSON } from '../services/serializers.js';

const router = Router();
router.use(authenticate);

const POPULATE = [
  { path: 'client', select: 'name avatarUrl role city' },
  { path: 'professional', select: 'name avatarUrl role city' },
  { path: 'category' },
];

const STATUS_LABELS = {
  pending: 'en attente',
  accepted: 'acceptée',
  declined: 'refusée',
  quoted: 'avec devis',
  inProgress: 'en cours',
  completed: 'terminée',
  cancelled: 'annulée',
};

const createSchema = z.object({
  proId: z.string().min(1, 'Professionnel requis.'),
  categoryId: z.string().optional(),
  description: z.string().trim().min(10, 'Décrivez votre besoin (10 caractères minimum).').max(2000),
  address: z.string().trim().min(5, 'Adresse requise.').max(250),
  scheduledDate: z.string().datetime({ offset: true }).or(z.string().date()).optional(),
  budget: z.number().min(0).max(1000000).optional(),
  photos: z.array(z.string().trim().max(500)).max(5, '5 photos maximum.').optional(),
});

router.post('/', validate(createSchema), async (req, res) => {
  const { proId, categoryId, description, address, scheduledDate, budget, photos } = req.body;

  if (!mongoose.isValidObjectId(proId)) throw ApiError.badRequest('Professionnel invalide.');
  const pro = await Professional.findById(proId).populate('user', 'name role');
  if (!pro) throw ApiError.notFound('Professionnel introuvable.');
  if (pro.status !== 'approved') throw ApiError.badRequest('Ce professionnel n’est pas encore validé.');
  if (pro.user._id.toString() === req.user._id.toString()) {
    throw ApiError.badRequest('Vous ne pouvez pas vous envoyer une demande.');
  }

  const request = await ServiceRequest.create({
    client: req.user._id,
    professional: pro.user._id,
    category: mongoose.isValidObjectId(categoryId) ? categoryId : undefined,
    description,
    address,
    scheduledDate: scheduledDate ? new Date(scheduledDate) : undefined,
    budget,
    photos: photos ?? [],
    statusHistory: [{ status: 'pending', by: req.user._id }],
  });

  await notify({
    user: pro.user._id,
    actor: req.user._id,
    type: 'newRequest',
    title: 'Nouvelle demande',
    body: `${req.user.name} vous a envoyé une demande : ${description.slice(0, 120)}`,
    relatedId: request._id,
  });

  const populated = await request.populate(POPULATE);
  res.status(201).json({ request: requestJSON(populated) });
});

/** GET /api/requests — demandes du client connecté, du pro connecté ou toutes (admin). */
router.get('/', async (req, res) => {
  const { page, limit, skip } = getPagination(req.query);
  const filter = {};

  if (req.user.role === 'admin') {
    if (req.query.scope === 'client') filter.client = req.user._id;
    else if (req.query.scope === 'pro') filter.professional = req.user._id;
  } else if (req.user.role === 'pro') {
    filter.professional = req.user._id;
  } else {
    filter.client = req.user._id;
  }

  if (req.query.status) {
    const statuses = String(req.query.status).split(',').filter((s) => REQUEST_STATUSES.includes(s));
    if (statuses.length) filter.status = { $in: statuses };
  }

  const [items, total] = await Promise.all([
    ServiceRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate(POPULATE),
    ServiceRequest.countDocuments(filter),
  ]);

  res.json(paginated(items.map(requestJSON), total, { page, limit }));
});

router.get('/:id', async (req, res) => {
  const request = await getRequestOrThrow(req);
  res.json({ request: requestJSON(request), viewerRole: viewerRole(request, req.user) });
});

const statusSchema = z.object({ status: z.enum(REQUEST_STATUSES) });

/** PATCH /api/requests/:id/status — transitions contrôlées par la machine à états. */
router.patch('/:id/status', validate(statusSchema), async (req, res) => {
  const request = await getRequestOrThrow(req);
  const role = viewerRole(request, req.user);
  const next = req.body.status;

  const check = assertTransition(request.status, next, role);
  if (!check.ok) throw ApiError.badRequest(check.reason);

  request.status = next;
  request.statusHistory.push({ status: next, by: req.user._id });
  await request.save();

  const counterpart = role === 'pro' ? request.client : request.professional;
  const titles = {
    accepted: 'Demande acceptée',
    declined: 'Demande refusée',
    inProgress: 'Prestation démarrée',
    completed: 'Prestation terminée',
    cancelled: 'Demande annulée',
  };
  const types = {
    accepted: 'requestAccepted',
    declined: 'requestDeclined',
    inProgress: 'requestStarted',
    completed: 'requestCompleted',
    cancelled: 'requestCancelled',
  };
  if (titles[next]) {
    await notify({
      user: counterpart,
      actor: req.user._id,
      type: types[next],
      title: titles[next],
      body:
        next === 'completed'
          ? 'La prestation est terminée : vous pouvez laisser un avis.'
          : `La demande est maintenant ${STATUS_LABELS[next]}.`,
      relatedId: request._id,
    });
  }

  const populated = await request.populate(POPULATE);
  res.json({ request: requestJSON(populated) });
});

const quoteSchema = z.object({
  quotePrice: z.number().min(0).max(1000000),
  quoteNote: z.string().trim().max(1000).optional(),
});

/** POST /api/requests/:id/quote — le pro envoie un devis. */
router.post('/:id/quote', validate(quoteSchema), async (req, res) => {
  const request = await getRequestOrThrow(req);
  if (viewerRole(request, req.user) !== 'pro') {
    throw ApiError.forbidden('Seul le professionnel assigné peut envoyer un devis.');
  }
  if (!['pending', 'quoted'].includes(request.status)) {
    throw ApiError.badRequest('Un devis ne peut être envoyé que sur une demande en attente.');
  }

  request.quotePrice = req.body.quotePrice;
  request.quoteNote = req.body.quoteNote;
  request.status = 'quoted';
  request.statusHistory.push({ status: 'quoted', by: req.user._id });
  await request.save();

  await notify({
    user: request.client,
    actor: req.user._id,
    type: 'quoteReceived',
    title: 'Devis reçu',
    body: `Montant proposé : ${req.body.quotePrice} €. Consultez la demande pour accepter ou refuser.`,
    relatedId: request._id,
  });

  const populated = await request.populate(POPULATE);
  res.json({ request: requestJSON(populated) });
});

/** POST /api/requests/:id/accept-quote — le client accepte le devis. */
router.post('/:id/accept-quote', async (req, res) => {
  const request = await getRequestOrThrow(req);
  if (viewerRole(request, req.user) !== 'client') {
    throw ApiError.forbidden('Seul le client peut accepter un devis.');
  }
  if (request.status !== 'quoted' || request.quotePrice == null) {
    throw ApiError.badRequest('Aucun devis à accepter.');
  }

  request.status = 'accepted';
  request.statusHistory.push({ status: 'accepted', by: req.user._id });
  await request.save();

  await notify({
    user: request.professional,
    actor: req.user._id,
    type: 'quoteAccepted',
    title: 'Devis accepté',
    body: `${req.user.name} a accepté votre devis de ${request.quotePrice} €.`,
    relatedId: request._id,
  });

  const populated = await request.populate(POPULATE);
  res.json({ request: requestJSON(populated) });
});

async function getRequestOrThrow(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.badRequest('Identifiant invalide.');
  const request = await ServiceRequest.findById(req.params.id).populate(POPULATE);
  if (!request) throw ApiError.notFound('Demande introuvable.');

  const isClient = request.client?._id?.toString() === req.user._id.toString();
  const isPro = request.professional?._id?.toString() === req.user._id.toString();
  if (!isClient && !isPro && req.user.role !== 'admin') {
    throw ApiError.forbidden('Cette demande ne vous appartient pas.');
  }
  return request;
}

function viewerRole(request, user) {
  if (user.role === 'admin') return 'admin';
  if (request.professional?._id?.toString() === user._id.toString()) return 'pro';
  if (request.client?._id?.toString() === user._id.toString()) return 'client';
  return 'none';
}

export default router;
