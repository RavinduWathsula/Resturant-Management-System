const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');
const { NOTIFICATION_TYPES } = require('./notifications.validation');

/**
 * Default role routing map for each restaurant notification type.
 */
const DEFAULT_ROLE_ROUTING = {
  NEW_ORDER: ['Head Chef', 'Kitchen Staff', 'Restaurant Manager'],
  ORDER_ACCEPTED: ['Waiter', 'Restaurant Manager'],
  FOOD_READY: ['Waiter', 'Restaurant Manager'],
  ORDER_DELAYED: ['Head Chef', 'Restaurant Manager', 'Owner'],
  RESERVATION_RECEIVED: ['Super Admin', 'Owner', 'Restaurant Manager', 'Receptionist'],
  RESERVATION_CANCELLED: ['Super Admin', 'Owner', 'Restaurant Manager', 'Receptionist'],
  LOW_INVENTORY: ['Inventory Manager', 'Head Chef', 'Restaurant Manager'],
  PURCHASE_RECEIVED: ['Inventory Manager', 'Accountant', 'Restaurant Manager'],
  SHIFT_REMINDER: ['HR Manager', 'Restaurant Manager'],
  LEAVE_APPROVAL: [],
  LEAVE_REJECTION: [],
  MANAGER_ANNOUNCEMENT: ['Super Admin', 'Owner', 'Restaurant Manager', 'Cashier', 'Waiter', 'Head Chef', 'Kitchen Staff', 'Inventory Manager', 'Accountant', 'HR Manager', 'Receptionist'],
};

function buildUserVisibilityWhere(user) {
  const orConditions = [{ userId: user.id }];
  if (user.roleId) {
    orConditions.push({ roleId: user.roleId, userId: null });
  }
  return { OR: orConditions };
}

async function listMyNotifications(user, query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(100, Math.max(1, Number(query.limit) || 25));
  const baseWhere = buildUserVisibilityWhere(user);

  const where = {
    ...baseWhere,
    ...(query.type ? { type: query.type } : {}),
    ...(query.unreadOnly === 'true' ? { isRead: false } : {}),
  };

  const [total, unreadCount, items] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { ...baseWhere, isRead: false } }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return {
    items,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

async function markAsRead(id, user) {
  const existing = await prisma.notification.findFirst({
    where: {
      id: Number(id),
      ...buildUserVisibilityWhere(user),
    },
  });
  if (!existing) {
    throw new ApiError(404, 'Notification not found.');
  }
  return prisma.notification.update({
    where: { id: existing.id },
    data: { isRead: true },
  });
}

async function markAllAsRead(user) {
  const result = await prisma.notification.updateMany({
    where: {
      ...buildUserVisibilityWhere(user),
      isRead: false,
    },
    data: { isRead: true },
  });
  return { updatedCount: result.count };
}

/**
 * Persists notifications in MySQL and broadcasts real-time Socket.IO events
 * to targeted user and role rooms.
 */
async function dispatchNotification({
  type,
  title,
  message,
  linkUrl = null,
  userId = null,
  roleNames = null,
  io = null,
}) {
  if (!NOTIFICATION_TYPES.includes(type)) {
    throw new ApiError(400, `Unsupported notification type: ${type}`);
  }

  // Respect system notification toggles (always allow manager announcements)
  if (type !== 'MANAGER_ANNOUNCEMENT') {
    const settings = await prisma.systemSetting.findFirst({
      select: { notificationSettingsJson: true },
    });
    const enabledMap = settings?.notificationSettingsJson?.enabledTypes;
    if (enabledMap && enabledMap[type] === false) {
      return [];
    }
  }

  const created = [];

  if (userId) {
    const row = await prisma.notification.create({
      data: { userId, type, title, message, linkUrl },
    });
    created.push(row);
    if (io) {
      io.to(`user:${userId}`).emit('notification:new', row);
    }
  }

  const resolvedRoles = Array.isArray(roleNames) ? roleNames : DEFAULT_ROLE_ROUTING[type] || [];
  if (resolvedRoles.length > 0) {
    const roles = await prisma.role.findMany({
      where: { name: { in: resolvedRoles } },
      select: { id: true, name: true },
    });

    for (const role of roles) {
      const row = await prisma.notification.create({
        data: { roleId: role.id, type, title, message, linkUrl },
      });
      created.push(row);
      if (io) {
        io.to(`role:${role.name.toLowerCase()}`).emit('notification:new', row);
      }
    }
  }

  return created;
}

async function sendManagerAnnouncement({ title, message, targetRoles, linkUrl }, actor, io, req) {
  const rolesToTarget =
    Array.isArray(targetRoles) && targetRoles.length > 0
      ? targetRoles
      : DEFAULT_ROLE_ROUTING.MANAGER_ANNOUNCEMENT;

  const created = await dispatchNotification({
    type: 'MANAGER_ANNOUNCEMENT',
    title,
    message,
    linkUrl: linkUrl || '/notifications',
    roleNames: rolesToTarget,
    io,
  });

  await recordAuditLog({
    userId: actor.id,
    action: 'ANNOUNCE',
    module: 'Notifications',
    entityType: 'Notification',
    entityId: created[0]?.id ? String(created[0].id) : null,
    newValues: { title, targetRoles: rolesToTarget, deliveredRoles: created.length },
    req,
  });

  return { deliveredCount: created.length, notifications: created };
}

module.exports = {
  NOTIFICATION_TYPES,
  DEFAULT_ROLE_ROUTING,
  listMyNotifications,
  markAsRead,
  markAllAsRead,
  dispatchNotification,
  sendManagerAnnouncement,
};
