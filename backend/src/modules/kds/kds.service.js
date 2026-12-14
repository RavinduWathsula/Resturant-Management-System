const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');
const { emitToRoom } = require('../../config/socket');
const { deductStockForOrderInTx } = require('../inventory/inventory.engine');

const KDS_STATIONS = [
  { id: 'MAIN_KITCHEN', name: 'Main Kitchen', description: 'Primary hot line & wok dishes' },
  { id: 'HOT_KITCHEN', name: 'Hot Kitchen', description: 'Grills, curries, and fried dishes' },
  { id: 'COLD_KITCHEN', name: 'Cold Kitchen', description: 'Salads, cold starters, and plating' },
  { id: 'BEVERAGE_STATION', name: 'Beverage Station', description: 'Fresh juices, mocktails, shakes, and tea' },
  { id: 'DESSERT_STATION', name: 'Dessert Station', description: 'Watalappan, ice cream, and plated desserts' },
  { id: 'BAKERY', name: 'Bakery', description: 'Roast paan, godamba roti, and baked goods' },
];

// Map legacy station enum values into the 6 canonical configurable stations
function normalizeStation(station) {
  const map = {
    GRILL: 'HOT_KITCHEN',
    CURRY_STATION: 'HOT_KITCHEN',
    BEVERAGE_BAR: 'BEVERAGE_STATION',
    DESSERT: 'DESSERT_STATION',
  };
  return map[station] || station || 'MAIN_KITCHEN';
}

/**
 * Pure helper: routes a list of order items to their target kitchen stations.
 */
function routeItemsByStation(items = []) {
  const grouped = new Map();
  for (const item of items) {
    const station = normalizeStation(item.station);
    if (!grouped.has(station)) grouped.set(station, []);
    grouped.get(station).push(item);
  }
  return Object.fromEntries(grouped.entries());
}

/**
 * Pure helper: computes elapsed seconds and whether a ticket is warning or delayed.
 */
function computeDelayState(createdAt, targetPrepMins = 15, now = new Date()) {
  const elapsedSec = Math.max(0, Math.floor((now.getTime() - new Date(createdAt).getTime()) / 1000));
  const targetSec = Math.max(60, Number(targetPrepMins || 15) * 60);
  let level = 'NORMAL';
  if (elapsedSec >= targetSec) level = 'DELAYED';
  else if (elapsedSec >= targetSec * 0.8) level = 'WARNING';
  return { elapsedSec, targetSec, level, isDelayed: level === 'DELAYED' };
}

const TICKET_INCLUDE = {
  order: {
    select: {
      id: true,
      orderNumber: true,
      orderType: true,
      status: true,
      notes: true,
      waiterId: true,
      createdAt: true,
      table: { select: { tableNumber: true, section: { select: { name: true } } } },
      waiter: { select: { id: true, email: true, employee: { select: { fullName: true } } } },
    },
  },
  assignedChef: { select: { id: true, email: true, employee: { select: { fullName: true } } } },
  items: {
    orderBy: { id: 'asc' },
    include: {
      orderItem: {
        include: {
          menuItem: { select: { id: true, prepTimeMins: true, station: true } },
          modifiers: true,
        },
      },
    },
  },
};

function formatTicket(t) {
  const items = (t.items || []).map((kti) => ({
    id: kti.id,
    orderItemId: kti.orderItemId,
    menuItemId: kti.orderItem?.menuItemId,
    itemName: kti.orderItem?.itemNameSnapshot || 'Item',
    variantName: kti.orderItem?.variantNameSnapshot || null,
    quantity: kti.quantity,
    status: kti.status,
    notes: kti.notes || kti.orderItem?.notes || null,
    prepTimeMins: kti.orderItem?.menuItem?.prepTimeMins || 15,
    modifiers: (kti.orderItem?.modifiers || []).map((m) => m.modifierNameSnapshot),
  }));

  const targetPrepMins = items.reduce((max, i) => Math.max(max, i.prepTimeMins || 15), 15);
  const delay = computeDelayState(t.createdAt, targetPrepMins);

  return {
    id: t.id,
    ticketNumber: t.ticketNumber,
    orderId: t.orderId,
    orderNumber: t.order?.orderNumber || `#${t.orderId}`,
    orderType: t.order?.orderType || 'DINE_IN',
    tableNumber: t.order?.table?.tableNumber || null,
    sectionName: t.order?.table?.section?.name || null,
    waiterId: t.order?.waiterId || null,
    waiterName: t.order?.waiter?.employee?.fullName || t.order?.waiter?.email || 'Unassigned',
    orderNotes: t.order?.notes || null,
    station: normalizeStation(t.station),
    status: t.status,
    priority: t.priority,
    issueNotes: t.issueNotes,
    assignedChef: t.assignedChef?.employee?.fullName || t.assignedChef?.email || null,
    acceptedAt: t.acceptedAt,
    startedAt: t.startedAt,
    completedAt: t.completedAt,
    createdAt: t.createdAt,
    targetPrepMins,
    isDelayed: delay.isDelayed,
    delayLevel: delay.level,
    items,
  };
}

async function listStations() {
  const activeTickets = await prisma.kitchenTicket.findMany({
    where: { status: { in: ['QUEUED', 'ACCEPTED', 'PREPARING', 'READY'] } },
    select: { station: true },
  });

  const counts = {};
  for (const t of activeTickets) {
    const st = normalizeStation(t.station);
    counts[st] = (counts[st] || 0) + 1;
  }

  return KDS_STATIONS.map((s) => ({
    ...s,
    activeCount: counts[s.id] || 0,
  }));
}

async function listTickets({ station = '', status = 'ACTIVE' } = {}) {
  const where = {};

  if (status === 'ACTIVE') {
    where.status = { in: ['QUEUED', 'ACCEPTED', 'PREPARING', 'READY'] };
  } else if (status === 'COMPLETED') {
    where.status = 'BUMPED';
  } else if (status) {
    where.status = status;
  }

  if (station && station !== 'ALL') {
    if (station === 'HOT_KITCHEN') {
      where.station = { in: ['HOT_KITCHEN', 'GRILL', 'CURRY_STATION'] };
    } else if (station === 'BEVERAGE_STATION') {
      where.station = { in: ['BEVERAGE_STATION', 'BEVERAGE_BAR'] };
    } else if (station === 'DESSERT_STATION') {
      where.station = { in: ['DESSERT_STATION', 'DESSERT'] };
    } else {
      where.station = station;
    }
  }

  const tickets = await prisma.kitchenTicket.findMany({
    where,
    include: TICKET_INCLUDE,
    orderBy: status === 'COMPLETED' ? { completedAt: 'desc' } : { createdAt: 'asc' },
    take: status === 'COMPLETED' ? 40 : 100,
  });

  return tickets.map(formatTicket);
}

async function notifyWaiterOrderReady(tx, ticket) {
  const waiterId = ticket.order?.waiterId;
  const orderNumber = ticket.order?.orderNumber;
  const tableLabel = ticket.order?.table?.tableNumber
    ? `Table ${ticket.order.table.tableNumber}`
    : ticket.order?.orderType;

  if (waiterId) {
    const notif = await tx.notification.create({
      data: {
        userId: waiterId,
        type: 'KDS_READY',
        title: `Order Ready: ${orderNumber}`,
        message: `${tableLabel} — ${normalizeStation(ticket.station).replace(/_/g, ' ')} ticket ${ticket.ticketNumber} is ready for pickup!`,
        linkUrl: '/orders/my',
      },
    });
    return notif;
  }
  return null;
}

async function syncParentOrderStatus(tx, orderId, actorId) {
  const tickets = await tx.kitchenTicket.findMany({
    where: { orderId, status: { not: 'CANCELLED' } },
  });
  if (!tickets.length) return null;

  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order || ['COMPLETED', 'CANCELLED', 'SERVED'].includes(order.status)) return order;

  const allReadyOrBumped = tickets.every((t) => ['READY', 'BUMPED'].includes(t.status));
  const anyPreparing = tickets.some((t) => t.status === 'PREPARING');

  let nextStatus = order.status;
  if (allReadyOrBumped) nextStatus = 'READY';
  else if (anyPreparing && ['PENDING', 'CONFIRMED'].includes(order.status)) nextStatus = 'PREPARING';

  if (nextStatus !== order.status) {
    await tx.order.update({ where: { id: orderId }, data: { status: nextStatus } });
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: order.status,
        toStatus: nextStatus,
        changedById: actorId,
        reason: `Kitchen Display updated status to ${nextStatus}`,
      },
    });
    await deductStockForOrderInTx(tx, { orderId, targetStatus: nextStatus, actorId });
  }
  return nextStatus;
}

async function updateTicketStatus({ ticketId, status, actorId, req }) {
  const existing = await prisma.kitchenTicket.findUnique({
    where: { id: ticketId },
    include: TICKET_INCLUDE,
  });
  if (!existing) throw new ApiError(404, 'Kitchen ticket not found');
  if (existing.status === 'CANCELLED') {
    throw new ApiError(400, 'Cancelled kitchen tickets cannot be modified');
  }

  let createdNotif = null;
  const updated = await prisma.$transaction(async (tx) => {
    const timestamps = {};
    if (status === 'ACCEPTED' && !existing.acceptedAt) timestamps.acceptedAt = new Date();
    if (status === 'PREPARING' && !existing.startedAt) timestamps.startedAt = new Date();
    if (['READY', 'BUMPED'].includes(status) && !existing.completedAt) timestamps.completedAt = new Date();

    const res = await tx.kitchenTicket.update({
      where: { id: ticketId },
      data: {
        status,
        assignedChefId: existing.assignedChefId || actorId,
        ...timestamps,
      },
      include: TICKET_INCLUDE,
    });

    if (status === 'PREPARING') {
      await tx.kitchenTicketItem.updateMany({
        where: { kitchenTicketId: ticketId, status: 'PENDING' },
        data: { status: 'PREPARING' },
      });
      await tx.orderItem.updateMany({
        where: { id: { in: existing.items.map((i) => i.orderItemId) }, status: 'PENDING' },
        data: { status: 'PREPARING' },
      });
    } else if (status === 'READY' || status === 'BUMPED') {
      await tx.kitchenTicketItem.updateMany({
        where: { kitchenTicketId: ticketId, status: { not: 'CANCELLED' } },
        data: { status: 'READY' },
      });
      await tx.orderItem.updateMany({
        where: { id: { in: existing.items.map((i) => i.orderItemId) }, status: { not: 'CANCELLED' } },
        data: { status: 'READY' },
      });
    }

    await syncParentOrderStatus(tx, existing.orderId, actorId);

    if (status === 'READY') {
      createdNotif = await notifyWaiterOrderReady(tx, res);
    }

    return tx.kitchenTicket.findUnique({ where: { id: ticketId }, include: TICKET_INCLUDE });
  });

  const formatted = formatTicket(updated);
  emitToRoom('kitchen:all', 'kds:ticket_updated', formatted);
  emitToRoom(`kds:station:${formatted.station}`, 'kds:ticket_updated', formatted);
  emitToRoom('staff:all', 'order:status_changed', { orderId: formatted.orderId, status: formatted.status });

  if (createdNotif && formatted.waiterId) {
    emitToRoom(`user:${formatted.waiterId}`, 'notification:new', createdNotif);
    emitToRoom(`user:${formatted.waiterId}`, 'kds:order_ready', formatted);
  }

  return formatted;
}

async function updateTicketItemStatus({ ticketItemId, status, actorId }) {
  const kti = await prisma.kitchenTicketItem.findUnique({
    where: { id: ticketItemId },
    include: { kitchenTicket: { include: TICKET_INCLUDE } },
  });
  if (!kti) throw new ApiError(404, 'Kitchen ticket item not found');

  let createdNotif = null;
  const updatedTicket = await prisma.$transaction(async (tx) => {
    await tx.kitchenTicketItem.update({
      where: { id: ticketItemId },
      data: { status },
    });
    await tx.orderItem.update({
      where: { id: kti.orderItemId },
      data: { status },
    });

    const siblingItems = await tx.kitchenTicketItem.findMany({
      where: { kitchenTicketId: kti.kitchenTicketId },
    });
    const allReady = siblingItems.every((s) => s.status === 'READY');
    const anyPrep = siblingItems.some((s) => ['PREPARING', 'READY'].includes(s.status));

    const ticket = kti.kitchenTicket;
    let nextTicketStatus = ticket.status;
    const timestamps = {};

    if (allReady) {
      nextTicketStatus = 'READY';
      if (!ticket.completedAt) timestamps.completedAt = new Date();
    } else if (anyPrep && ['QUEUED', 'ACCEPTED'].includes(ticket.status)) {
      nextTicketStatus = 'PREPARING';
      if (!ticket.startedAt) timestamps.startedAt = new Date();
    }

    const res = await tx.kitchenTicket.update({
      where: { id: kti.kitchenTicketId },
      data: {
        status: nextTicketStatus,
        assignedChefId: ticket.assignedChefId || actorId,
        ...timestamps,
      },
      include: TICKET_INCLUDE,
    });

    await syncParentOrderStatus(tx, ticket.orderId, actorId);
    if (nextTicketStatus === 'READY' && ticket.status !== 'READY') {
      createdNotif = await notifyWaiterOrderReady(tx, res);
    }

    return res;
  });

  const formatted = formatTicket(updatedTicket);
  emitToRoom('kitchen:all', 'kds:ticket_updated', formatted);
  emitToRoom(`kds:station:${formatted.station}`, 'kds:ticket_updated', formatted);
  emitToRoom('staff:all', 'order:updated', { orderId: formatted.orderId });

  if (createdNotif && formatted.waiterId) {
    emitToRoom(`user:${formatted.waiterId}`, 'notification:new', createdNotif);
    emitToRoom(`user:${formatted.waiterId}`, 'kds:order_ready', formatted);
  }

  return formatted;
}

async function reportIssue({ ticketId, issueType, menuItemId, markSoldOut, message, actorId, req }) {
  const result = await prisma.$transaction(async (tx) => {
    let ticket = null;
    if (ticketId) {
      ticket = await tx.kitchenTicket.update({
        where: { id: ticketId },
        data: { issueNotes: `[${issueType}] ${message}` },
        include: TICKET_INCLUDE,
      });
    }

    if (issueType === 'UNAVAILABLE_INGREDIENT' && markSoldOut && menuItemId) {
      await tx.menuItem.update({
        where: { id: menuItemId },
        data: { isSoldOut: true },
      });
    }

    // Notify Waiter & Management / Inventory Manager
    const targetRoles = await tx.role.findMany({
      where: {
        name: {
          in:
            issueType === 'UNAVAILABLE_INGREDIENT'
              ? ['Owner', 'Restaurant Manager', 'Inventory Manager']
              : ['Owner', 'Restaurant Manager'],
        },
      },
      select: { id: true },
    });

    for (const r of targetRoles) {
      await tx.notification.create({
        data: {
          roleId: r.id,
          type: issueType,
          title:
            issueType === 'UNAVAILABLE_INGREDIENT'
              ? 'Kitchen Ingredient Unavailable'
              : 'Kitchen Preparation Issue',
          message: ticket ? `${ticket.order?.orderNumber} (${ticket.ticketNumber}): ${message}` : message,
          linkUrl: '/kitchen',
        },
      });
    }

    if (ticket?.order?.waiterId) {
      await tx.notification.create({
        data: {
          userId: ticket.order.waiterId,
          type: issueType,
          title: `Kitchen Alert: ${ticket.order.orderNumber}`,
          message,
          linkUrl: '/orders/my',
        },
      });
    }

    return ticket;
  });

  await recordAuditLog({
    userId: actorId,
    action: issueType,
    module: 'KDS',
    entityType: 'KitchenTicket',
    entityId: ticketId || menuItemId || null,
    newValues: { issueType, message, markSoldOut },
    req,
  });

  if (result) {
    const formatted = formatTicket(result);
    emitToRoom('kitchen:all', 'kds:ticket_updated', formatted);
    emitToRoom('staff:all', 'kds:issue_reported', { ticketNumber: formatted.ticketNumber, issueType, message });
    return formatted;
  }
  return { issueType, message };
}

module.exports = {
  KDS_STATIONS,
  normalizeStation,
  routeItemsByStation,
  computeDelayState,
  listStations,
  listTickets,
  updateTicketStatus,
  updateTicketItemStatus,
  reportIssue,
};
