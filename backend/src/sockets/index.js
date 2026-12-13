function registerSocketHandlers(io) {
  io.on('connection', (socket) => {
    const { userId, roleName } = socket.user || {};

    if (userId) {
      socket.join(`user:${userId}`);
    }
    if (roleName) {
      socket.join(`role:${roleName.toLowerCase()}`);
    }
    socket.join('staff:all');

    socket.on('ping:rms', (cb) => {
      if (typeof cb === 'function') {
        cb({ status: 'ok', timestamp: new Date().toISOString() });
      }
    });

    socket.on('disconnect', () => {
      // Socket disconnected cleanly
    });
  });
}

module.exports = { registerSocketHandlers };
