import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { env } from '../config/env.js';
import { ApiError } from '../utils/errors.js';
import { authenticate } from '../middleware/auth.js';

const router = Router();

const uploadsDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../uploads');
fs.mkdirSync(uploadsDir, { recursive: true });

const ALLOWED = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const ext = ALLOWED[file.mimetype];
    cb(null, `${Date.now()}-${crypto.randomUUID()}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED[file.mimetype]) {
      return cb(ApiError.badRequest('Format non supporté : utilisez JPG, PNG, WEBP ou GIF.'));
    }
    return cb(null, true);
  },
});

/** POST /api/uploads — upload d'image (5 Mo max), renvoie son URL publique. */
router.post('/', authenticate, upload.single('image'), (req, res) => {
  if (!req.file) throw ApiError.badRequest('Aucun fichier reçu.');
  const url = `${env.publicUrl.replace(/\/$/, '')}/uploads/${req.file.filename}`;
  res.status(201).json({ url });
});

export { uploadsDir };
export default router;
