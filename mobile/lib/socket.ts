import { io, type Socket } from 'socket.io-client';
import { API_ORIGIN } from './api';

let socket: Socket | null = null;

/** Ouvre (ou réutilise) la connexion temps réel authentifiée. */
export function connectSocket(token: string): Socket {
  if (socket?.connected) return socket;
  disconnectSocket();
  socket = io(API_ORIGIN, {
    auth: { token },
    transports: ['websocket'],
    reconnectionAttempts: 5,
  });
  return socket;
}

export function getSocket(): Socket | null {
  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
}
