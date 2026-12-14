const crypto = require('crypto');
const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');
const { emitToRoom } = require('../../config/socket');
const {
  deductStockForOrderInTx,
  restoreStockForCancelledOrderInTx,
} = require('../inventory/inventory.engine');

const OPEN_ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED'];
const EDITABLE_ORDER_STATUSES = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY'];

function generateUniqueCode(prefix) {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `${prefix}-${ymd}-${rand}`;
}

/**
 * Pure financial calculation helper (LKR-compatible 2-decimal precision).
 */
function calculateOrderTotals({
  itemsSubtotal,
  discountAmount = 0,
  taxRate = 18,
  serviceChargeRate = 10,
  orderType = 'DINE_IN',
}) {
  const subtotal = Number(Number(itemsSubtotal || 0).toFixed(2));
  const discount = Math.min(subtotal, Math.max(0, Number(discountAmount || 0)));
  const taxableBase = Math.max(0, subtotal - discount);
  const serviceCharge =
    orderType === 'DINE_IN'
      ? Number(((taxableBase * Number(serviceChargeRate || 0)) / 100).toFixed(2))
      : 0;
  const taxAmount = Number((((taxableBase + serviceCharge) * Number(taxRate || 0)) / 100).toFixed(2));
  const totalAmount = Number((taxableBase + serviceCharge + taxAmount).toFixed(2));

  return { subtotal, discountAmount: discount, serviceCharge, taxAmount, totalAmount };
}

function validateOrderItemAvailability(menuItem) {
  if (!menuItem || menuItem.deletedAt || !menuItem.isActive) {
    return { valid: false, reason: 'Menu item is no longer active' };
  }
  if (menuItem.isSoldOut) {
    return { valid: false, reason: `"${menuItem.name}" is currently marked as Sold Out` };
  }
  if (!menuItem.isAvailable) {
    return { valid: false, reason: `"${menuItem.name}" is currently unavailable` };
  }
  return { valid: true };
}

const ORDER_INCLUDE = {
  table: { select: { id: true, tableNumber: true, section: { select: { name: true } } } },
  waiter: { select: { id: true, email: true, employee: { select: { fullName: true } } } },
  customer: { select: { id: true, fullName: true, phone: true } },
  items: {
    orderBy: { id: 'asc' },
    include: {
      menuItem: { select: { id: true, station: true, prepTimeMins: true } },
      modifiers: true,
    },
  },
  kitchenTickets: {
    orderBy: { createdAt: 'desc' },
    include: {
      items: {
        include: {
          orderItem: {
            select: { itemNameSnapshot: true, variantNameSnapshot: true, notes: true, modifiers: true },
          },
        },
      },
    },
  },
  statusHistory: {
    orderBy: { createdAt: 'desc' },
    include: {
      changedBy: { select: { email: true, employee: { select: { fullName: true } } } },
    },
  },
};

function formatOrder(o) {
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    orderType: o.orderType,
    status: o.status,
    paymentStatus: o.paymentStatus,
    tableId: o.tableId,
    tableNumber: o.table?.tableNumber || null,
    sectionName: o.table?.section?.name || null,
    waiterId: o.waiterId,
    waiterName: o.waiter?.employee?.fullName || o.waiter?.email || 'Unassigned',
    customer: o.customer || null,
    subtotal: Number(o.subtotal),
    discountAmount: Number(o.discountAmount),
    serviceCharge: Number(o.serviceCharge),
    taxAmount: Number(o.taxAmount),
    totalAmount: Number(o.totalAmount),
    notes: o.notes,
    cancellationReason: o.cancellationReason,
    items: (o.items || []).map((it) => ({
      id: it.id,
      menuItemId: it.menuItemId,
      variantId: it.variantId,
      itemName: it.itemNameSnapshot,
      variantName: it.variantNameSnapshot,
      unitPrice: Number(it.unitPrice),
      quantity: it.quantity,
      lineTotal: Number(it.lineTotal),
      notes: it.notes,
      status: it.status,
      station: it.menuItem?.station || 'MAIN_KITCHEN',
      modifiers: (it.modifiers || []).map((m) => ({
        id: m.id,
        modifierId: m.modifierId,
        name: m.modifierNameSnapshot,
        priceDelta: Number(m.priceDelta),
      })),
    })),
    kitchenTickets: (o.kitchenTickets || []).map((kt) => ({
      id: kt.id,
      ticketNumber: kt.ticketNumber,
      station: kt.station,
      status: kt.status,
      createdAt: kt.createdAt,
      items: (kt.items || []).map((kti) => ({
        id: kti.id,
        quantity: kti.quantity,
        status: kti.status,
        itemName: kti.orderItem?.itemNameSnapshot,
        variantName: kti.orderItem?.variantNameSnapshot,
        notes: kti.notes || kti.orderItem?.notes,
        modifiers: (kti.orderItem?.modifiers || []).map((m) => m.modifierNameSnapshot),
      })),
    })),
    statusHistory: (o.statusHistory || []).map((h) => ({
      id: h.id,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      reason: h.reason,
      changedBy: h.changedBy?.employee?.fullName || h.changedBy?.email || 'System',
      createdAt: h.createdAt,
    })),
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  };
}

async function resolveAndValidateLineItems(tx, itemInputs) {
  const menuItemIds = Array.from(new Set(itemInputs.map((i) => i.menuItemId)));
  const menuItems = await tx.menuItem.findMany({
    where: { id: { in: menuItemIds } },
    include: {
      variants: { where: { deletedAt: null, isActive: true } },
      modifiers: { where: { deletedAt: null, isActive: true } },
    },
  });

  const itemMap = new Map(menuItems.map((m) => [m.id, m]));
  const prepared = [];

  for (const input of itemInputs) {
    const menuItem = itemMap.get(input.menuItemId);
    const avail = validateOrderItemAvailability(menuItem);
    if (!avail.valid) {
      throw new ApiError(400, avail.reason, null, 'ITEM_UNAVAILABLE');
    }

    let variant = null;
    let unitPrice = Number(menuItem.basePrice);
    if (input.variantId) {
      variant = menuItem.variants.find((v) => v.id === input.variantId);
      if (!variant) {
        throw new ApiError(400, `Invalid variant selected for "${menuItem.name}"`);
      }
      unitPrice = Number(variant.price);
    }

    const selectedModifiers = [];
    let modifiersDelta = 0;
    for (const modId of input.modifierIds || []) {
      const mod = menuItem.modifiers.find((m) => m.id === modId);
      if (!mod) {
        throw new ApiError(400, `Invalid modifier selected for "${menuItem.name}"`);
      }
      selectedModifiers.push({
        modifierId: mod.id,
        modifierNameSnapshot: mod.name,
        priceDelta: Number(mod.priceDelta),
      });
      modifiersDelta += Number(mod.priceDelta);
    }

    const effectiveUnitPrice = Number((unitPrice + modifiersDelta).toFixed(2));
    const lineTotal = Number((effectiveUnitPrice * input.quantity).toFixed(2));

    prepared.push({
      menuItemId: menuItem.id,
      station: menuItem.station,
      variantId: variant?.id || null,
      itemNameSnapshot: menuItem.name,
      variantNameSnapshot: variant?.name || null,
      unitPrice: effectiveUnitPrice,
      quantity: input.quantity,
      lineTotal,
      notes: input.notes || null,
      modifiers: selectedModifiers,
    });
  }

  return prepared;
}

async function createKitchenTicketsForItems(tx, orderId, createdItemsWithStation) {
  const byStation = new Map();
  for (const entry of createdItemsWithStation) {
    const st = entry.station || 'MAIN_KITCHEN';
    if (!byStation.has(st)) byStation.set(st, []);
    byStation.get(st).push(entry.orderItem);
  }

  const tickets = [];
  for (const [station, orderItems] of byStation.entries()) {
    const ticket = await tx.kitchenTicket.create({
      data: {
        orderId,
        ticketNumber: generateUniqueCode('KOT'),
        station,
        status: 'QUEUED',
        items: {
          create: orderItems.map((oi) => ({
            orderItemId: oi.id,
            quantity: oi.quantity,
            status: 'PENDING',
            notes: oi.notes,
          })),
        },
      },
    });
    tickets.push(ticket);
  }
  return tickets;
}

async function recalculateOrderInTx(tx, orderId) {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { items: { where: { status: { not: 'CANCELLED' } } } },
  });
  const settings = await tx.systemSetting.findFirst();
  const itemsSubtotal = order.items.reduce((sum, it) => sum + Number(it.lineTotal), 0);

  const totals = calculateOrderTotals({
    itemsSubtotal,
    discountAmount: Number(order.discountAmount || 0),
    taxRate: settings ? Number(settings.taxRate) : 18,
    serviceChargeRate: settings ? Number(settings.serviceChargeRate) : 10,
    orderType: order.orderType,
  });

  return tx.order.update({
    where: { id: orderId },
    data: {
      subtotal: totals.subtotal,
      serviceCharge: totals.serviceCharge,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
    },
    include: ORDER_INCLUDE,
  });
}

async function getWaiterDashboard({ userId, roleId }) {
  const [tables, orders, notifications] = await Promise.all([
    prisma.restaurantTable.findMany({
      where: { deletedAt: null, isActive: true },
      include: {
        section: { select: { name: true } },
        assignedWaiter: { select: { id: true, employee: { select: { fullName: true } } } },
      },
      orderBy: [{ sectionId: 'asc' }, { tableNumber: 'asc' }],
    }),
    prisma.order.findMany({
      where: {
        waiterId: userId,
      },
      include: ORDER_INCLUDE,
      orderBy: { createdAt: 'desc' },
      take: 40,
    }),
    prisma.notification.findMany({
      where: {
        OR: [{ userId }, { roleId }],
      },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);

  const formattedOrders = orders.map(formatOrder);
  const myAssignedTables = tables.filter((t) => t.assignedWaiterId === userId);
  const availableTables = tables.filter((t) => t.status === 'AVAILABLE');
  const occupiedTables = tables.filter((t) => t.status === 'OCCUPIED');

  return {
    counts: {
      myAssignedTables: myAssignedTables.length,
      availableTables: availableTables.length,
      occupiedTables: occupiedTables.length,
      myActiveOrders: formattedOrders.filter((o) => OPEN_ORDER_STATUSES.includes(o.status)).length,
      waitingPreparation: formattedOrders.filter((o) => ['PENDING', 'CONFIRMED'].includes(o.status)).length,
      readyOrders: formattedOrders.filter((o) => o.status === 'READY').length,
      completedOrders: formattedOrders.filter((o) => o.status === 'COMPLETED').length,
    },
    myAssignedTables: myAssignedTables.map((t) => ({
      id: t.id,
      tableNumber: t.tableNumber,
      sectionName: t.section?.name,
      capacity: t.capacity,
      status: t.status,
    })),
    availableTables: availableTables.map((t) => ({
      id: t.id,
      tableNumber: t.tableNumber,
      sectionName: t.section?.name,
      capacity: t.capacity,
      status: t.status,
    })),
    occupiedTables: occupiedTables.map((t) => ({
      id: t.id,
      tableNumber: t.tableNumber,
      sectionName: t.section?.name,
      capacity: t.capacity,
      status: t.status,
    })),
    myActiveOrders: formattedOrders.filter((o) => OPEN_ORDER_STATUSES.includes(o.status)),
    readyOrders: formattedOrders.filter((o) => o.status === 'READY'),
    completedOrders: formattedOrders.filter((o) => o.status === 'COMPLETED').slice(0, 10),
    recentNotifications: notifications,
  };
}

async function listOrders({ status = '', orderType = '', mine = '', search = '', userId = null, page = 1, limit = 30 }) {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 30));
  const skip = (pageNum - 1) * limitNum;

  const where = {
    ...(status === 'ACTIVE'
      ? { status: { in: OPEN_ORDER_STATUSES } }
      : status
      ? { status }
      : {}),
    ...(orderType ? { orderType } : {}),
    ...(mine === 'true' && userId ? { waiterId: userId } : {}),
    ...(search
      ? {
          OR: [
            { orderNumber: { contains: search } },
            { table: { tableNumber: { contains: search } } },
            { notes: { contains: search } },
          ],
        }
      : {}),
  };

  const [total, rows] = await prisma.$transaction([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { createdAt: 'desc' },
      include: ORDER_INCLUDE,
    }),
  ]);

  return {
    items: rows.map(formatOrder),
    meta: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
  };
}

async function getOrderById(id) {
  const order = await prisma.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
  if (!order) throw new ApiError(404, 'Order not found');
  return formatOrder(order);
}

async function createOrder({ data, actorId, req }) {
  // Prevent duplicate submission via idempotency key
  if (data.clientRequestId) {
    const duplicate = await prisma.order.findUnique({
      where: { clientRequestId: data.clientRequestId },
      include: ORDER_INCLUDE,
    });
    if (duplicate) {
      return formatOrder(duplicate);
    }
  }

  if (data.orderType === 'DINE_IN' && !data.tableId) {
    throw new ApiError(400, 'Please select a table for Dine-In orders');
  }

  const createdOrder = await prisma.$transaction(async (tx) => {
    let table = null;
    if (data.tableId) {
      table = await tx.restaurantTable.findUnique({ where: { id: data.tableId } });
      if (!table || table.deletedAt || !table.isActive) {
        throw new ApiError(400, 'Selected table is not active');
      }
      if (table.status === 'OUT_OF_SERVICE') {
        throw new ApiError(400, `Table ${table.tableNumber} is Out of Service`);
      }
    }

    const preparedItems = await resolveAndValidateLineItems(tx, data.items);
    const settings = await tx.systemSetting.findFirst();
    const defaultBranch = await tx.branch.findFirst({ where: { isDefault: true, deletedAt: null } });

    const itemsSubtotal = preparedItems.reduce((sum, i) => sum + i.lineTotal, 0);
    const totals = calculateOrderTotals({
      itemsSubtotal,
      taxRate: settings ? Number(settings.taxRate) : 18,
      serviceChargeRate: settings ? Number(settings.serviceChargeRate) : 10,
      orderType: data.orderType,
    });

    const order = await tx.order.create({
      data: {
        branchId: defaultBranch?.id || null,
        orderNumber: generateUniqueCode('ORD'),
        clientRequestId: data.clientRequestId || null,
        orderType: data.orderType,
        tableId: data.tableId || null,
        customerId: data.customerId || null,
        waiterId: actorId,
        status: 'CONFIRMED',
        paymentStatus: 'UNPAID',
        subtotal: totals.subtotal,
        serviceCharge: totals.serviceCharge,
        taxAmount: totals.taxAmount,
        totalAmount: totals.totalAmount,
        notes: data.notes || null,
      },
    });

    const createdItemsWithStation = [];
    for (const p of preparedItems) {
      const oi = await tx.orderItem.create({
        data: {
          orderId: order.id,
          menuItemId: p.menuItemId,
          variantId: p.variantId,
          itemNameSnapshot: p.itemNameSnapshot,
          variantNameSnapshot: p.variantNameSnapshot,
          unitPrice: p.unitPrice,
          quantity: p.quantity,
          lineTotal: p.lineTotal,
          notes: p.notes,
          status: 'PENDING',
          modifiers: {
            create: p.modifiers,
          },
        },
      });
      createdItemsWithStation.push({ orderItem: oi, station: p.station });
    }

    await createKitchenTicketsForItems(tx, order.id, createdItemsWithStation);

    await tx.orderStatusHistory.create({
      data: {
        orderId: order.id,
        fromStatus: null,
        toStatus: 'CONFIRMED',
        changedById: actorId,
        reason: 'Order submitted to kitchen',
      },
    });

    if (table && table.status !== 'OCCUPIED') {
      await tx.restaurantTable.update({
        where: { id: table.id },
        data: { status: 'OCCUPIED', assignedWaiterId: table.assignedWaiterId || actorId },
      });
      await tx.tableHistory.create({
        data: {
          tableId: table.id,
          action: 'ORDER_OPENED',
          fromStatus: table.status,
          toStatus: 'OCCUPIED',
          details: `Order ${order.orderNumber} opened`,
          performedById: actorId,
        },
      });
    }

    // Trigger automatic recipe stock deduction if configured trigger is CONFIRMED
    await deductStockForOrderInTx(tx, {
      orderId: order.id,
      targetStatus: 'CONFIRMED',
      actorId,
    });

    return tx.order.findUnique({ where: { id: order.id }, include: ORDER_INCLUDE });
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CREATE_ORDER',
    module: 'Orders',
    entityType: 'Order',
    entityId: createdOrder.id,
    newValues: {
      orderNumber: createdOrder.orderNumber,
      orderType: createdOrder.orderType,
      totalAmount: Number(createdOrder.totalAmount),
    },
    req,
  });

  const formatted = formatOrder(createdOrder);
  emitToRoom('staff:all', 'order:created', formatted);
  emitToRoom('kitchen:all', 'kds:ticket_created', formatted);
  for (const kt of formatted.kitchenTickets || []) {
    emitToRoom(`kds:station:${kt.station}`, 'kds:ticket_created', kt);
  }
  emitToRoom('staff:all', 'tables:refresh', { tableId: formatted.tableId });
  return formatted;
}

async function addOrderItems({ orderId, items, actorId, req }) {
  const existing = await prisma.order.findUnique({ where: { id: orderId } });
  if (!existing) throw new ApiError(404, 'Order not found');
  if (!EDITABLE_ORDER_STATUSES.includes(existing.status)) {
    throw new ApiError(400, `Cannot add items to an order in ${existing.status} status`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    const prepared = await resolveAndValidateLineItems(tx, items);
    const createdItemsWithStation = [];

    for (const p of prepared) {
      const oi = await tx.orderItem.create({
        data: {
          orderId,
          menuItemId: p.menuItemId,
          variantId: p.variantId,
          itemNameSnapshot: p.itemNameSnapshot,
          variantNameSnapshot: p.variantNameSnapshot,
          unitPrice: p.unitPrice,
          quantity: p.quantity,
          lineTotal: p.lineTotal,
          notes: p.notes,
          status: 'PENDING',
          modifiers: { create: p.modifiers },
        },
      });
      createdItemsWithStation.push({ orderItem: oi, station: p.station });
    }

    await createKitchenTicketsForItems(tx, orderId, createdItemsWithStation);
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: existing.status,
        toStatus: existing.status,
        changedById: actorId,
        reason: `Added ${prepared.length} item(s) to order`,
      },
    });

    return recalculateOrderInTx(tx, orderId);
  });

  const formatted = formatOrder(updated);
  emitToRoom('staff:all', 'order:updated', formatted);
  return formatted;
}

async function removeOrderItem({ orderId, itemId, actorId, req }) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { where: { status: { not: 'CANCELLED' } } } },
  });
  if (!order) throw new ApiError(404, 'Order not found');
  if (!EDITABLE_ORDER_STATUSES.includes(order.status)) {
    throw new ApiError(400, 'Cannot modify items on a served, completed, or cancelled order');
  }

  const targetItem = order.items.find((i) => i.id === itemId);
  if (!targetItem) throw new ApiError(404, 'Order item not found');
  if (targetItem.status !== 'PENDING') {
    throw new ApiError(400, 'Only PENDING items not yet started in kitchen can be removed');
  }
  if (order.items.length <= 1) {
    throw new ApiError(400, 'Cannot remove the last item. Use Cancel Order with a reason instead.');
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.orderItem.update({
      where: { id: itemId },
      data: { status: 'CANCELLED' },
    });
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: order.status,
        toStatus: order.status,
        changedById: actorId,
        reason: `Removed pending item: ${targetItem.itemNameSnapshot}`,
      },
    });
    return recalculateOrderInTx(tx, orderId);
  });

  await recordAuditLog({
    userId: actorId,
    action: 'REMOVE_ORDER_ITEM',
    module: 'Orders',
    entityType: 'Order',
    entityId: orderId,
    oldValues: { itemId, itemName: targetItem.itemNameSnapshot },
    req,
  });

  const formatted = formatOrder(updated);
  emitToRoom('staff:all', 'order:updated', formatted);
  return formatted;
}

async function updateOrderStatus({ orderId, status, reason, actorId, req }) {
  const existing = await prisma.order.findUnique({ where: { id: orderId } });
  if (!existing) throw new ApiError(404, 'Order not found');
  if (existing.status === 'CANCELLED' || existing.status === 'COMPLETED') {
    throw new ApiError(400, `Order is already ${existing.status} and cannot be changed`);
  }
  if (status === 'CANCELLED') {
    throw new ApiError(400, 'Use the dedicated Cancel Order workflow with authorization and reason');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.order.update({
      where: { id: orderId },
      data: { status },
      include: ORDER_INCLUDE,
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: existing.status,
        toStatus: status,
        changedById: actorId,
        reason: reason || `Status updated to ${status}`,
      },
    });

    // Idempotent automatic recipe stock deduction if order reaches configured trigger
    await deductStockForOrderInTx(tx, { orderId, targetStatus: status, actorId });

    if (status === 'COMPLETED' && existing.tableId) {
      const otherOpen = await tx.order.count({
        where: {
          tableId: existing.tableId,
          id: { not: orderId },
          status: { in: OPEN_ORDER_STATUSES },
        },
      });
      if (otherOpen === 0) {
        await tx.restaurantTable.update({
          where: { id: existing.tableId },
          data: { status: 'CLEANING' },
        });
      }
    }

    return res;
  });

  const formatted = formatOrder(updated);
  emitToRoom('staff:all', 'order:status_changed', formatted);
  emitToRoom('staff:all', 'tables:refresh', { tableId: formatted.tableId });
  return formatted;
}

async function cancelOrder({ orderId, reason, actorId, req }) {
  const existing = await prisma.order.findUnique({ where: { id: orderId } });
  if (!existing) throw new ApiError(404, 'Order not found');
  if (['COMPLETED', 'CANCELLED'].includes(existing.status)) {
    throw new ApiError(400, `Cannot cancel an order that is already ${existing.status}`);
  }

  const updated = await prisma.$transaction(async (tx) => {
    await tx.kitchenTicket.updateMany({
      where: { orderId, status: { notIn: ['BUMPED', 'CANCELLED'] } },
      data: { status: 'CANCELLED' },
    });

    const res = await tx.order.update({
      where: { id: orderId },
      data: { status: 'CANCELLED', cancellationReason: reason },
      include: ORDER_INCLUDE,
    });

    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: existing.status,
        toStatus: 'CANCELLED',
        changedById: actorId,
        reason,
      },
    });

    // Reverse automatic stock deduction if order was already deducted prior to cancellation
    await restoreStockForCancelledOrderInTx(tx, { orderId, actorId, reason });

    return res;
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CANCEL_ORDER',
    module: 'Orders',
    entityType: 'Order',
    entityId: orderId,
    oldValues: { status: existing.status },
    newValues: { status: 'CANCELLED', cancellationReason: reason },
    req,
  });

  const formatted = formatOrder(updated);
  emitToRoom('staff:all', 'order:updated', formatted);
  return formatted;
}

async function transferOrderTable({ orderId, toTableId, reason, actorId, req }) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { table: true } });
  if (!order) throw new ApiError(404, 'Order not found');
  if (!OPEN_ORDER_STATUSES.includes(order.status)) {
    throw new ApiError(400, 'Only active open orders can be transferred');
  }

  const dest = await prisma.restaurantTable.findUnique({ where: { id: toTableId } });
  if (!dest || dest.deletedAt || !dest.isActive || dest.status === 'OUT_OF_SERVICE') {
    throw new ApiError(400, 'Destination table is not eligible');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.order.update({
      where: { id: orderId },
      data: { tableId: toTableId },
      include: ORDER_INCLUDE,
    });

    await tx.restaurantTable.update({ where: { id: toTableId }, data: { status: 'OCCUPIED' } });
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: order.status,
        toStatus: order.status,
        changedById: actorId,
        reason: reason || `Transferred table from ${order.table?.tableNumber || 'None'} to ${dest.tableNumber}`,
      },
    });

    return res;
  });

  const formatted = formatOrder(updated);
  emitToRoom('staff:all', 'order:updated', formatted);
  emitToRoom('staff:all', 'tables:refresh', { tableId: toTableId });
  return formatted;
}

async function mergeOrders({ sourceOrderId, targetOrderId, actorId, req }) {
  if (sourceOrderId === targetOrderId) {
    throw new ApiError(400, 'Source and target orders must be different');
  }

  const [source, target] = await Promise.all([
    prisma.order.findUnique({ where: { id: sourceOrderId } }),
    prisma.order.findUnique({ where: { id: targetOrderId } }),
  ]);

  if (!source || !target) throw new ApiError(404, 'Order not found');
  if (!OPEN_ORDER_STATUSES.includes(source.status) || !OPEN_ORDER_STATUSES.includes(target.status)) {
    throw new ApiError(400, 'Both orders must be open to merge');
  }

  const merged = await prisma.$transaction(async (tx) => {
    await tx.orderItem.updateMany({
      where: { orderId: sourceOrderId, status: { not: 'CANCELLED' } },
      data: { orderId: targetOrderId },
    });

    await tx.order.update({
      where: { id: sourceOrderId },
      data: {
        status: 'CANCELLED',
        cancellationReason: `Merged into ${target.orderNumber}`,
      },
    });

    await tx.orderStatusHistory.createMany({
      data: [
        {
          orderId: sourceOrderId,
          fromStatus: source.status,
          toStatus: 'CANCELLED',
          changedById: actorId,
          reason: `Merged into order ${target.orderNumber}`,
        },
        {
          orderId: targetOrderId,
          fromStatus: target.status,
          toStatus: target.status,
          changedById: actorId,
          reason: `Merged items from order ${source.orderNumber}`,
        },
      ],
    });

    return recalculateOrderInTx(tx, targetOrderId);
  });

  await recordAuditLog({
    userId: actorId,
    action: 'MERGE_ORDERS',
    module: 'Orders',
    entityType: 'Order',
    entityId: targetOrderId,
    newValues: { sourceOrderId, targetOrderId },
    req,
  });

  const formatted = formatOrder(merged);
  emitToRoom('staff:all', 'order:updated', formatted);
  return formatted;
}

async function splitOrder({ orderId, itemIds, targetTableId, actorId, req }) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { where: { status: { not: 'CANCELLED' } } } },
  });
  if (!order) throw new ApiError(404, 'Order not found');
  if (!OPEN_ORDER_STATUSES.includes(order.status)) {
    throw new ApiError(400, 'Only open orders can be split');
  }

  const validIds = itemIds.filter((id) => order.items.some((it) => it.id === id));
  if (validIds.length === 0 || validIds.length >= order.items.length) {
    throw new ApiError(400, 'Select at least one item, leaving at least one item on the original order');
  }

  const result = await prisma.$transaction(async (tx) => {
    const newOrder = await tx.order.create({
      data: {
        branchId: order.branchId,
        orderNumber: generateUniqueCode('ORD'),
        orderType: order.orderType,
        tableId: targetTableId || order.tableId,
        waiterId: order.waiterId || actorId,
        status: order.status,
        paymentStatus: 'UNPAID',
        notes: `Split from ${order.orderNumber}`,
      },
    });

    await tx.orderItem.updateMany({
      where: { id: { in: validIds } },
      data: { orderId: newOrder.id },
    });

    await tx.orderStatusHistory.createMany({
      data: [
        {
          orderId,
          fromStatus: order.status,
          toStatus: order.status,
          changedById: actorId,
          reason: `Split ${validIds.length} item(s) into ${newOrder.orderNumber}`,
        },
        {
          orderId: newOrder.id,
          fromStatus: null,
          toStatus: order.status,
          changedById: actorId,
          reason: `Split from ${order.orderNumber}`,
        },
      ],
    });

    const updatedOriginal = await recalculateOrderInTx(tx, orderId);
    const updatedSplit = await recalculateOrderInTx(tx, newOrder.id);
    return { original: formatOrder(updatedOriginal), splitOrder: formatOrder(updatedSplit) };
  });

  await recordAuditLog({
    userId: actorId,
    action: 'SPLIT_ORDER',
    module: 'Orders',
    entityType: 'Order',
    entityId: orderId,
    newValues: { splitOrderId: result.splitOrder.id, itemIds: validIds },
    req,
  });

  emitToRoom('staff:all', 'order:updated', result.original);
  emitToRoom('staff:all', 'order:created', result.splitOrder);
  return result;
}

module.exports = {
  calculateOrderTotals,
  validateOrderItemAvailability,
  generateUniqueCode,
  getWaiterDashboard,
  listOrders,
  getOrderById,
  createOrder,
  addOrderItems,
  removeOrderItem,
  updateOrderStatus,
  cancelOrder,
  transferOrderTable,
  mergeOrders,
  splitOrder,
};
