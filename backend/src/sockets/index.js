const VALID_KDS_STATIONS = new Set([
  'MAIN_KITCHEN',
  'HOT_KITCHEN',
  'COLD_KITCHEN',
  'BEVERAGE_STATION',
  'DESSERT_STATION',
  'BAKERY',
  'ALL',
]);

const KITCHEN_ALLOWED_ROLES = new Set([
  'super admin',
  'owner',
  'restaurant manager',
  'head chef',
  'kitchen staff',
  'waiter',
]);

function registerSocketHandlers(io) {
  io.on('connection', (socket) => {
    const { userId, roleName } = socket.user || {};
    const normalizedRole = String(roleName || '').toLowerCase();

    if (userId) {
      socket.join(`user:${userId}`);
    }
    if (normalizedRole) {
      socket.join(`role:${normalizedRole}`);
    }
    socket.join('staff:all');

    if (KITCHEN_ALLOWED_ROLES.has(normalizedRole)) {
      socket.join('kitchen:all');
    }

    socket.on('kds:join_station', (station, cb) => {
      if (!KITCHEN_ALLOWED_ROLES.has(normalizedRole)) {
        if (typeof cb === 'function') cb({ ok: false, error: 'Unauthorized for KDS station' });
        return;
      }

      const target = String(station || 'ALL').toUpperCase();
      if (!VALID_KDS_STATIONS.has(target)) {
        if (typeof cb === 'function') cb({ ok: false, error: 'Invalid station' });
        return;
      }

      // Leave previous station rooms
      for (const room of socket.rooms) {
        if (room.startsWith('kds:station:')) {
          socket.leave(room);
        }
      }

      if (target !== 'ALL') {
        socket.join(`kds:station:${target}`);
      }
      if (typeof cb === 'function') cb({ ok: true, station: target });
    });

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

module.exports = { registerSocketHandlers, VALID_KDS_STATIONS };
