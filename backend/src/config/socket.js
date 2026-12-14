const { Server } = require('socket.io');
const env = require('./env');
const { verifyAccessToken } = require('../utils/jwt');
const { registerSocketHandlers } = require('../sockets');

let io = null;

function initSocket(httpServer) {
  const allowedOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);

  io = new Server(httpServer, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingInterval: 25000,
    pingTimeout: 20000,
  });

  io.use((socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '');

      if (!token) {
        return next(new Error('Authentication required'));
      }

      const payload = verifyAccessToken(token);
      socket.user = payload;
      return next();
    } catch {
      return next(new Error('Invalid or expired token'));
    }
  });

  registerSocketHandlers(io);
  return io;
}

function getIO() {
  return io;
}

function emitToRoom(room, event, payload) {
  if (io) {
    io.to(room).emit(event, payload);
  }
}

module.exports = { initSocket, getIO, emitToRoom };
