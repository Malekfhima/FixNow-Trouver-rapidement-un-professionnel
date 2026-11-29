import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Professional } from '../models/Professional.js';
import { ApiError } from '../utils/errors.js';
import { validate } from '../utils/helpers.js';
import { signToken } from '../utils/token.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Le nom doit contenir au moins 2 caractères.').max(80),
  email: z.string().trim().toLowerCase().email('Adresse e-mail invalide.'),
  password: z.string().min(6, 'Le mot de passe doit contenir au moins 6 caractères.').max(128),
  role: z.enum(['client', 'pro']).default('client'),
  phone: z.string().trim().max(30).optional(),
  city: z.string().trim().max(80).optional(),
});

router.post('/register', validate(registerSchema), async (req, res) => {
  const { name, email, password, role, phone, city } = req.body;

  const existing = await User.findOne({ email }).lean();
  if (existing) throw ApiError.conflict('Un compte existe déjà avec cette adresse e-mail.');

  const user = new User({ name, email, phone, city, role });
  await user.setPassword(password);
  await user.save();

  // Un professionnel démarre toujours avec un profil en attente de validation.
  if (role === 'pro') {
    await Professional.create({ user: user._id, city: city ?? '', status: 'pending' });
  }

  res.status(201).json({ token: signToken(user._id), user: user.toPublicJSON() });
});

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Adresse e-mail invalide.'),
  password: z.string().min(1, 'Mot de passe requis.'),
});

router.post('/login', validate(loginSchema), async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) throw ApiError.unauthorized('E-mail ou mot de passe incorrect.');
  if (!user.isActive) throw ApiError.forbidden('Ce compte a été désactivé.');

  const valid = await user.comparePassword(password);
  if (!valid) throw ApiError.unauthorized('E-mail ou mot de passe incorrect.');

  res.json({ token: signToken(user._id), user: user.toPublicJSON() });
});

router.get('/me', authenticate, async (req, res) => {
  const professional =
    req.user.role === 'pro' ? await Professional.findOne({ user: req.user._id }).lean() : null;

  res.json({
    user: req.user.toPublicJSON(),
    professionalStatus: professional?.status ?? null,
  });
});

const updateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  city: z.string().trim().max(80).optional(),
  avatarUrl: z.string().trim().max(500).optional(),
});

router.patch('/me', authenticate, validate(updateSchema), async (req, res) => {
  Object.assign(req.user, req.body);
  await req.user.save();
  res.json({ user: req.user.toPublicJSON() });
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(6, 'Le nouveau mot de passe doit contenir au moins 6 caractères.'),
});

router.post('/password', authenticate, validate(passwordSchema), async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash');
  const valid = await user.comparePassword(req.body.currentPassword);
  if (!valid) throw ApiError.badRequest('Mot de passe actuel incorrect.');
  await user.setPassword(req.body.newPassword);
  await user.save();
  res.json({ ok: true });
});

export default router;
