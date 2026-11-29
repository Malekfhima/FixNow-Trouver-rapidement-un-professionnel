import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { Chat } from '../models/Chat.js';
import { Message } from '../models/Message.js';
import { Professional } from '../models/Professional.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/errors.js';
import { getPagination, paginated, validate } from '../utils/helpers.js';
import { authenticate } from '../middleware/auth.js';
import { notify } from '../services/notifications.js';
import { emitToUser } from '../realtime/socket.js';
import { chatJSON, messageJSON } from '../services/serializers.js';

const router = Router();
router.use(authenticate);

const POPULATE = [
  { path: 'client', select: 'name avatarUrl role city' },
  { path: 'professional', select: 'name avatarUrl role city' },
];

const openSchema = z.object({
  proId: z.string().optional(),
  userId: z.string().optional(),
});

/** POST /api/chats — ouvre (ou retrouve) la conversation avec un professionnel. */
router.post('/', validate(openSchema), async (req, res) => {
  const { proId, userId } = req.body;
  let professionalUser = null;

  if (proId) {
    if (!mongoose.isValidObjectId(proId)) throw ApiError.badRequest('Professionnel invalide.');
    const pro = await Professional.findById(proId).select('user').lean();
    if (!pro) throw ApiError.notFound('Professionnel introuvable.');
    professionalUser = pro.user;
  } else if (userId) {
    if (!mongoose.isValidObjectId(userId)) throw ApiError.badRequest('Utilisateur invalide.');
    const user = await User.findById(userId).select('role').lean();
    if (!user) throw ApiError.notFound('Utilisateur introuvable.');
    professionalUser = user._id;
  }

  if (!professionalUser) throw ApiError.badRequest('Destinataire requis.');
  if (professionalUser.toString() === req.user._id.toString()) {
    throw ApiError.badRequest('Impossible de démarrer une conversation avec soi-même.');
  }

  let clientId;
  let proUserId;
  if (req.user.role === 'client') {
    clientId = req.user._id;
    proUserId = professionalUser;
  } else if (req.user.role === 'pro') {
    // Un pro contacte un client : le destinataire est le client, l'appelant le pro.
    clientId = professionalUser;
    proUserId = req.user._id;
  } else {
    throw ApiError.forbidden('Les administrateurs ne participent pas aux conversations.');
  }

  let chat = await Chat.findOne({ client: clientId, professional: proUserId }).populate(POPULATE);
  if (!chat) {
    chat = await Chat.create({ client: clientId, professional: proUserId });
    chat = await chat.populate(POPULATE);
  }

  res.status(201).json({ chat: chatJSON(chat) });
});

/** GET /api/chats — conversations de l'utilisateur connecté. */
router.get('/', async (req, res) => {
  const filter =
    req.user.role === 'pro'
      ? { professional: req.user._id }
      : { client: req.user._id };

  const chats = await Chat.find(filter)
    .sort({ lastMessageAt: -1, updatedAt: -1 })
    .populate(POPULATE)
    .lean();

  res.json({ items: chats.map(chatJSON) });
});

/** GET /api/chats/:id — détail d'une conversation. */
router.get('/:id', async (req, res) => {
  const chat = await getChatOrThrow(req);
  res.json({ chat: chatJSON(chat) });
});

/** GET /api/chats/:id/messages — messages paginés (les plus anciens d'abord). */
router.get('/:id/messages', async (req, res) => {
  const chat = await getChatOrThrow(req);
  const { limit } = getPagination({ ...req.query, page: 1 });
  const filter = { chat: chat._id };

  if (req.query.before) {
    const before = new Date(req.query.before);
    if (Number.isNaN(before.getTime())) throw ApiError.badRequest('Curseur invalide.');
    filter.createdAt = { $lt: before };
  }

  const messages = await Message.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate('sender', 'name avatarUrl role');

  const items = messages.reverse().map(messageJSON);
  res.json({ items, hasMore: messages.length === limit });
});

const sendSchema = z.object({
  text: z.string().trim().max(2000).optional(),
  imageUrl: z.string().trim().max(500).optional(),
});

/** POST /api/chats/:id/messages — envoie un message (texte et/ou image). */
router.post('/:id/messages', validate(sendSchema), async (req, res) => {
  const chat = await getChatOrThrow(req);
  const { text, imageUrl } = req.body;
  if (!text?.trim() && !imageUrl) throw ApiError.badRequest('Le message est vide.');

  const message = await Message.create({
    chat: chat._id,
    sender: req.user._id,
    text: text?.trim() ?? '',
    imageUrl,
    readBy: [req.user._id],
  });

  const otherId =
    chat.client._id.toString() === req.user._id.toString() ? chat.professional._id : chat.client._id;

  chat.lastMessage = text?.trim() ? text.trim().slice(0, 120) : '📷 Photo';
  chat.lastMessageAt = message.createdAt;
  chat.unread.set(otherId.toString(), (chat.unread.get(otherId.toString()) ?? 0) + 1);
  await chat.save();

  const populated = await message.populate('sender', 'name avatarUrl role');
  const payload = messageJSON(populated);
  emitToUser(otherId, 'message', payload);
  emitToUser(req.user._id, 'message', payload);
  emitToUser(otherId, 'chat:updated', { chatId: chat._id.toString() });

  await notify({
    user: otherId,
    actor: req.user._id,
    type: 'newMessage',
    title: 'Nouveau message',
    body: chat.lastMessage,
    relatedId: chat._id,
  });

  res.status(201).json({ message: payload });
});

/** POST /api/chats/:id/read — marque la conversation comme lue. */
router.post('/:id/read', async (req, res) => {
  const chat = await getChatOrThrow(req);
  chat.unread.set(req.user._id.toString(), 0);
  await chat.save();

  await Message.updateMany(
    { chat: chat._id, readBy: { $ne: req.user._id } },
    { $addToSet: { readBy: req.user._id } },
  );

  res.json({ ok: true });
});

async function getChatOrThrow(req) {
  if (!mongoose.isValidObjectId(req.params.id)) throw ApiError.badRequest('Identifiant invalide.');
  const chat = await Chat.findById(req.params.id).populate(POPULATE);
  if (!chat) throw ApiError.notFound('Conversation introuvable.');

  const isParticipant =
    chat.client._id.toString() === req.user._id.toString() ||
    chat.professional._id.toString() === req.user._id.toString();
  if (!isParticipant) throw ApiError.forbidden('Cette conversation ne vous appartient pas.');
  return chat;
}

export default router;
