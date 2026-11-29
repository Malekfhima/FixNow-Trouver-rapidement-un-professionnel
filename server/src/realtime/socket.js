import { Server } from 'socket.io';
import { verifyToken } from '../utils/token.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

let io = null;

/** Initialise Socket.IO sur le serveur HTTP et authentifie chaque connexion JWT. */
export function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: { origin: env.corsOrigin === '*' ? true : env.corsOrigin.split(','), credentials: true },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) return next(new Error('token-missing'));
      const payload = verifyToken(token);
      const user = await User.findById(payload.sub).select('_id role').lean();
      if (!user) return next(new Error('user-not-found'));
      socket.user = { id: user._id.toString(), role: user.role };
      return next();
    } catch {
      return next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.user.id}`);
    socket.emit('connected', { userId: socket.user.id });

    socket.on('disconnect', () => {});
  });

  return io;
}

/** Émet un événement vers la room personnelle d'un utilisateur. */
export function emitToUser(userId, event, payload) {
  if (!io) return;
  io.to(`user:${userId.toString()}`).emit(event, payload);
}

