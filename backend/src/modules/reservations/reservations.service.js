const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');
const { emitToRoom, getIO } = require('../../config/socket');
const notificationsService = require('../notifications/notifications.service');

const ACTIVE_RESERVATION_STATUSES = ['PENDING', 'CONFIRMED', 'SEATED'];

/**
 * Pure overlap check: two half-open intervals [startA, endA) and [startB, endB) overlap
 * if and only if startA < endB && startB < endA.
 * Adjacent back-to-back bookings (endA === startB) do NOT overlap.
 */
function hasTimeOverlap(startA, durationMinsA, startB, durationMinsB) {
  const aStart = new Date(startA).getTime();
  const aEnd = aStart + Number(durationMinsA) * 60 * 1000;
  const bStart = new Date(startB).getTime();
  const bEnd = bStart + Number(durationMinsB) * 60 * 1000;
  return aStart < bEnd && bStart < aEnd;
}

/**
 * Pure validation helper for table availability & reservation conflict checks.
 */
function checkTableReservationRules({
  table,
  effectiveCapacity,
  partySize,
  reservationTime,
  durationMins,
  existingReservations = [],
  excludeReservationId = null,
}) {
  if (!table || table.deletedAt || !table.isActive) {
    return { valid: false, reason: 'Selected table is not active' };
  }

  if (table.status === 'OUT_OF_SERVICE') {
    return { valid: false, reason: `Table ${table.tableNumber} is currently Out of Service` };
  }

  if (table.status === 'OCCUPIED') {
    return {
      valid: false,
      reason: `Table ${table.tableNumber} is currently Occupied and cannot be assigned to another reservation`,
    };
  }

  const maxSeats = effectiveCapacity ?? table.capacity;
  if (Number(partySize) > Number(maxSeats)) {
    return {
      valid: false,
      reason: `Party size (${partySize}) exceeds Table ${table.tableNumber} capacity (${maxSeats} seats)`,
    };
  }

  const conflicting = existingReservations.find((res) => {
    if (excludeReservationId && res.id === excludeReservationId) return false;
    if (!ACTIVE_RESERVATION_STATUSES.includes(res.status)) return false;
    return hasTimeOverlap(reservationTime, durationMins, res.reservationTime, res.durationMins);
  });

  if (conflicting) {
    return {
      valid: false,
      reason: `Table ${table.tableNumber} already has an overlapping active reservation (${conflicting.customerName}) during this time window`,
      conflictingReservationId: conflicting.id,
    };
  }

  return { valid: true };
}

function formatReservation(r) {
  return {
    id: r.id,
    tableId: r.tableId,
    tableNumber: r.table?.tableNumber || null,
    tableCapacity: r.table?.capacity || null,
    sectionName: r.table?.section?.name || null,
    customerId: r.customerId,
    customerName: r.customerName,
    customerPhone: r.customerPhone,
    customerEmail: r.customerEmail,
    partySize: r.partySize,
    reservationTime: r.reservationTime,
    durationMins: r.durationMins,
    status: r.status,
    specialRequests: r.specialRequests,
    createdBy: r.createdBy?.employee?.fullName || r.createdBy?.email || null,
    createdAt: r.createdAt,
  };
}

const RESERVATION_INCLUDE = {
  table: {
    select: {
      id: true,
      tableNumber: true,
      capacity: true,
      status: true,
      section: { select: { name: true } },
    },
  },
  createdBy: {
    select: { email: true, employee: { select: { fullName: true } } },
  },
};

async function getEffectiveTableCapacity(table) {
  if (!table.combinedGroupId) return table.capacity;
  const groupTables = await prisma.restaurantTable.findMany({
    where: { combinedGroupId: table.combinedGroupId, deletedAt: null, isActive: true },
    select: { capacity: true },
  });
  return groupTables.reduce((sum, t) => sum + t.capacity, 0);
}

async function validateTableForReservation({
  tableId,
  partySize,
  reservationTime,
  durationMins,
  excludeReservationId = null,
}) {
  const table = await prisma.restaurantTable.findUnique({ where: { id: tableId } });
  if (!table || table.deletedAt || !table.isActive) {
    throw new ApiError(404, 'Assigned table was not found');
  }

  const effectiveCapacity = await getEffectiveTableCapacity(table);

  // Query active reservations on the same table within +/- 24 hours for overlap checking
  const startWindow = new Date(new Date(reservationTime).getTime() - 24 * 60 * 60 * 1000);
  const endWindow = new Date(new Date(reservationTime).getTime() + 24 * 60 * 60 * 1000);

  const existingReservations = await prisma.reservation.findMany({
    where: {
      tableId,
      status: { in: ACTIVE_RESERVATION_STATUSES },
      reservationTime: { gte: startWindow, lte: endWindow },
    },
  });

  const check = checkTableReservationRules({
    table,
    effectiveCapacity,
    partySize,
    reservationTime,
    durationMins,
    existingReservations,
    excludeReservationId,
  });

  if (!check.valid) {
    throw new ApiError(409, check.reason, null, 'RESERVATION_CONFLICT');
  }

  return table;
}

async function listReservations({ date = '', month = '', status = '', search = '', page = 1, limit = 50 }) {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(200, Math.max(1, Number(limit) || 50));
  const skip = (pageNum - 1) * limitNum;

  const where = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { customerName: { contains: search } },
            { customerPhone: { contains: search } },
            { customerEmail: { contains: search } },
            { table: { tableNumber: { contains: search } } },
          ],
        }
      : {}),
  };

  if (date) {
    // Asia/Colombo day boundaries for YYYY-MM-DD
    const offsetMs = 330 * 60 * 1000;
    const [y, m, d] = date.split('-').map(Number);
    const startUtc = new Date(Date.UTC(y, m - 1, d, 0, 0, 0, 0) - offsetMs);
    const endUtc = new Date(Date.UTC(y, m - 1, d, 23, 59, 59, 999) - offsetMs);
    where.reservationTime = { gte: startUtc, lte: endUtc };
  } else if (month) {
    // YYYY-MM month window
    const [y, m] = month.split('-').map(Number);
    const startUtc = new Date(Date.UTC(y, m - 1, 1, 0, 0, 0, 0));
    const endUtc = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999));
    where.reservationTime = { gte: startUtc, lte: endUtc };
  }

  const [total, rows] = await prisma.$transaction([
    prisma.reservation.count({ where }),
    prisma.reservation.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { reservationTime: 'asc' },
      include: RESERVATION_INCLUDE,
    }),
  ]);

  return {
    items: rows.map(formatReservation),
    meta: {
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    },
  };
}

async function getAvailableTables({ reservationTime, durationMins = 90, partySize = 1, excludeReservationId = null }) {
  const targetTime = new Date(reservationTime);
  if (Number.isNaN(targetTime.getTime())) {
    throw new ApiError(400, 'Invalid reservationTime');
  }

  const startWindow = new Date(targetTime.getTime() - 24 * 60 * 60 * 1000);
  const endWindow = new Date(targetTime.getTime() + 24 * 60 * 60 * 1000);

  const [tables, activeReservations] = await Promise.all([
    prisma.restaurantTable.findMany({
      where: { deletedAt: null, isActive: true },
      include: { section: { select: { name: true } } },
      orderBy: [{ sectionId: 'asc' }, { tableNumber: 'asc' }],
    }),
    prisma.reservation.findMany({
      where: {
        tableId: { not: null },
        status: { in: ACTIVE_RESERVATION_STATUSES },
        reservationTime: { gte: startWindow, lte: endWindow },
      },
    }),
  ]);

  const byTable = new Map();
  for (const r of activeReservations) {
    if (!byTable.has(r.tableId)) byTable.set(r.tableId, []);
    byTable.get(r.tableId).push(r);
  }

  const groupCapMap = new Map();
  for (const t of tables) {
    if (t.combinedGroupId) {
      groupCapMap.set(t.combinedGroupId, (groupCapMap.get(t.combinedGroupId) || 0) + t.capacity);
    }
  }

  return tables
    .map((t) => {
      const effectiveCapacity = t.combinedGroupId ? groupCapMap.get(t.combinedGroupId) : t.capacity;
      const check = checkTableReservationRules({
        table: t,
        effectiveCapacity,
        partySize: Number(partySize),
        reservationTime: targetTime,
        durationMins: Number(durationMins),
        existingReservations: byTable.get(t.id) || [],
        excludeReservationId: excludeReservationId ? Number(excludeReservationId) : null,
      });
      return {
        id: t.id,
        tableNumber: t.tableNumber,
        sectionName: t.section?.name || 'Unassigned',
        capacity: t.capacity,
        effectiveCapacity,
        status: t.status,
        available: check.valid,
        unavailableReason: check.valid ? null : check.reason,
      };
    });
}

async function createReservation({ data, actorId, req }) {
  const resTime = new Date(data.reservationTime);
  if (Number.isNaN(resTime.getTime())) {
    throw new ApiError(400, 'Invalid reservation date/time');
  }

  if (data.tableId) {
    await validateTableForReservation({
      tableId: data.tableId,
      partySize: data.partySize,
      reservationTime: resTime,
      durationMins: data.durationMins,
    });
  }

  const defaultBranch = await prisma.branch.findFirst({ where: { isDefault: true, deletedAt: null } });

  // Auto-upsert customer directory entry by phone
  const customer = await prisma.customer.upsert({
    where: { phone: data.customerPhone },
    update: {
      fullName: data.customerName,
      ...(data.customerEmail ? { email: data.customerEmail } : {}),
    },
    create: {
      fullName: data.customerName,
      phone: data.customerPhone,
      email: data.customerEmail || null,
    },
  });

  const created = await prisma.reservation.create({
    data: {
      branchId: defaultBranch?.id || null,
      tableId: data.tableId || null,
      customerId: customer.id,
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      customerEmail: data.customerEmail || null,
      partySize: data.partySize,
      reservationTime: resTime,
      durationMins: data.durationMins ?? 90,
      status: data.status || 'CONFIRMED',
      specialRequests: data.specialRequests || null,
      createdById: actorId,
    },
    include: RESERVATION_INCLUDE,
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CREATE',
    module: 'Reservations',
    entityType: 'Reservation',
    entityId: created.id,
    newValues: {
      customerName: created.customerName,
      tableId: created.tableId,
      partySize: created.partySize,
      reservationTime: created.reservationTime,
    },
    req,
  });

  const formatted = formatReservation(created);
  emitToRoom('staff:all', 'reservation:updated', formatted);

  try {
    const formattedDate = new Intl.DateTimeFormat('en-LK', {
      timeZone: 'Asia/Colombo',
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(created.reservationTime));

    await notificationsService.dispatchNotification({
      type: 'RESERVATION_RECEIVED',
      title: 'New Table Reservation Request',
      message: `${created.customerName} (${created.partySize} ${
        created.partySize === 1 ? 'guest' : 'guests'
      }) requested a table for ${formattedDate}.`,
      linkUrl: '/reservations',
      io: getIO(),
    });
  } catch (notifyErr) {
    console.warn('Reservation notification dispatch failed:', notifyErr?.message || notifyErr);
  }

  return formatted;
}

async function updateReservation({ id, data, actorId, req }) {
  const existing = await prisma.reservation.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Reservation not found');

  const nextTableId = data.tableId !== undefined ? data.tableId : existing.tableId;
  const nextPartySize = data.partySize !== undefined ? data.partySize : existing.partySize;
  const nextTime = data.reservationTime ? new Date(data.reservationTime) : existing.reservationTime;
  const nextDuration = data.durationMins !== undefined ? data.durationMins : existing.durationMins;
  const nextStatus = data.status || existing.status;

  if (nextTableId && ACTIVE_RESERVATION_STATUSES.includes(nextStatus)) {
    await validateTableForReservation({
      tableId: nextTableId,
      partySize: nextPartySize,
      reservationTime: nextTime,
      durationMins: nextDuration,
      excludeReservationId: id,
    });
  }

  const updated = await prisma.reservation.update({
    where: { id },
    data: {
      ...(data.tableId !== undefined ? { tableId: data.tableId || null } : {}),
      ...(data.customerName !== undefined ? { customerName: data.customerName } : {}),
      ...(data.customerPhone !== undefined ? { customerPhone: data.customerPhone } : {}),
      ...(data.customerEmail !== undefined ? { customerEmail: data.customerEmail || null } : {}),
      ...(data.partySize !== undefined ? { partySize: data.partySize } : {}),
      ...(data.reservationTime !== undefined ? { reservationTime: nextTime } : {}),
      ...(data.durationMins !== undefined ? { durationMins: data.durationMins } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.specialRequests !== undefined ? { specialRequests: data.specialRequests || null } : {}),
    },
    include: RESERVATION_INCLUDE,
  });

  await recordAuditLog({
    userId: actorId,
    action: 'UPDATE',
    module: 'Reservations',
    entityType: 'Reservation',
    entityId: id,
    oldValues: { status: existing.status, tableId: existing.tableId },
    newValues: { status: updated.status, tableId: updated.tableId },
    req,
  });

  const formatted = formatReservation(updated);
  emitToRoom('staff:all', 'reservation:updated', formatted);
  return formatted;
}

async function updateReservationStatus({ id, status, tableId, actorId, req }) {
  const existing = await prisma.reservation.findUnique({
    where: { id },
    include: { table: true },
  });
  if (!existing) throw new ApiError(404, 'Reservation not found');

  const assignedTableId = tableId !== undefined ? tableId : existing.tableId;

  if (status === 'SEATED') {
    if (!assignedTableId) {
      throw new ApiError(400, 'Assign a table before checking in (seating) guests');
    }
    await validateTableForReservation({
      tableId: assignedTableId,
      partySize: existing.partySize,
      reservationTime: new Date(),
      durationMins: existing.durationMins,
      excludeReservationId: id,
    });
  }

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.reservation.update({
      where: { id },
      data: {
        status,
        ...(tableId !== undefined ? { tableId: tableId || null } : {}),
      },
      include: RESERVATION_INCLUDE,
    });

    if (status === 'SEATED' && assignedTableId) {
      const tbl = await tx.restaurantTable.findUnique({ where: { id: assignedTableId } });
      await tx.restaurantTable.update({
        where: { id: assignedTableId },
        data: { status: 'OCCUPIED' },
      });
      await tx.tableHistory.create({
        data: {
          tableId: assignedTableId,
          action: 'RESERVATION_SEATED',
          fromStatus: tbl?.status || null,
          toStatus: 'OCCUPIED',
          details: `Checked in reservation #${id} (${existing.customerName}, party of ${existing.partySize})`,
          performedById: actorId,
        },
      });
    } else if (['CANCELLED', 'NO_SHOW', 'COMPLETED'].includes(status) && existing.tableId) {
      const tbl = await tx.restaurantTable.findUnique({ where: { id: existing.tableId } });
      if (tbl && tbl.status === 'RESERVED') {
        await tx.restaurantTable.update({
          where: { id: existing.tableId },
          data: { status: 'AVAILABLE' },
        });
      }
    }

    return res;
  });

  await recordAuditLog({
    userId: actorId,
    action: `RESERVATION_${status}`,
    module: 'Reservations',
    entityType: 'Reservation',
    entityId: id,
    oldValues: { status: existing.status },
    newValues: { status, tableId: assignedTableId },
    req,
  });

  const formatted = formatReservation(updated);
  emitToRoom('staff:all', 'reservation:updated', formatted);
  emitToRoom('staff:all', 'tables:refresh', { tableId: assignedTableId });
  return formatted;
}

module.exports = {
  hasTimeOverlap,
  checkTableReservationRules,
  listReservations,
  getAvailableTables,
  createReservation,
  updateReservation,
  updateReservationStatus,
};
