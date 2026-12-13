const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');
const { emitToRoom } = require('../../config/socket');

function formatTable(t) {
  return {
    id: t.id,
    sectionId: t.sectionId,
    sectionName: t.section?.name || 'Unassigned',
    tableNumber: t.tableNumber,
    capacity: t.capacity,
    status: t.status,
    posX: t.posX,
    posY: t.posY,
    combinedGroupId: t.combinedGroupId,
    assignedWaiter: t.assignedWaiter
      ? {
          id: t.assignedWaiter.id,
          fullName: t.assignedWaiter.employee?.fullName || t.assignedWaiter.email,
          email: t.assignedWaiter.email,
        }
      : null,
    activeOrdersCount: t._count?.orders ?? 0,
    upcomingReservationsCount: t._count?.reservations ?? 0,
    updatedAt: t.updatedAt,
  };
}

const TABLE_INCLUDE = {
  section: { select: { id: true, name: true } },
  assignedWaiter: {
    select: {
      id: true,
      email: true,
      employee: { select: { fullName: true } },
    },
  },
  _count: {
    select: {
      orders: { where: { status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED'] } } },
      reservations: { where: { status: { in: ['PENDING', 'CONFIRMED', 'SEATED'] } } },
    },
  },
};

async function getDefaultBranchId() {
  const b = await prisma.branch.findFirst({ where: { isDefault: true, deletedAt: null } });
  return b?.id || null;
}

async function listSections() {
  return prisma.tableSection.findMany({
    where: { deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: {
      _count: {
        select: {
          tables: { where: { deletedAt: null, isActive: true } },
        },
      },
    },
  });
}

async function createSection({ data, actorId, req }) {
  const branchId = await getDefaultBranchId();
  const section = await prisma.tableSection.create({
    data: {
      branchId,
      name: data.name,
      description: data.description || null,
      sortOrder: data.sortOrder ?? 0,
    },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CREATE',
    module: 'Tables',
    entityType: 'TableSection',
    entityId: section.id,
    newValues: section,
    req,
  });

  return section;
}

async function updateSection({ id, data, actorId, req }) {
  const existing = await prisma.tableSection.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    throw new ApiError(404, 'Table section not found');
  }

  const updated = await prisma.tableSection.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.sortOrder !== undefined ? { sortOrder: data.sortOrder } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'UPDATE',
    module: 'Tables',
    entityType: 'TableSection',
    entityId: id,
    oldValues: existing,
    newValues: updated,
    req,
  });

  return updated;
}

async function listWaiters() {
  const users = await prisma.user.findMany({
    where: {
      isActive: true,
      deletedAt: null,
      role: { name: { in: ['Waiter', 'Restaurant Manager', 'Owner', 'Super Admin', 'Receptionist'] } },
    },
    include: {
      role: { select: { name: true } },
      employee: { select: { fullName: true, employeeCode: true } },
    },
    orderBy: { email: 'asc' },
  });

  return users.map((u) => ({
    id: u.id,
    fullName: u.employee?.fullName || u.email,
    employeeCode: u.employee?.employeeCode || null,
    roleName: u.role.name,
  }));
}

async function listTables({ sectionId = null, status = '' } = {}) {
  const tables = await prisma.restaurantTable.findMany({
    where: {
      deletedAt: null,
      isActive: true,
      ...(sectionId ? { sectionId: Number(sectionId) } : {}),
      ...(status ? { status } : {}),
    },
    include: TABLE_INCLUDE,
    orderBy: [{ sectionId: 'asc' }, { tableNumber: 'asc' }],
  });

  return tables.map(formatTable);
}

async function createTable({ data, actorId, req }) {
  const section = await prisma.tableSection.findUnique({ where: { id: data.sectionId } });
  if (!section || section.deletedAt) {
    throw new ApiError(400, 'Selected section does not exist');
  }

  const branchId = section.branchId || (await getDefaultBranchId());

  const table = await prisma.$transaction(async (tx) => {
    const created = await tx.restaurantTable.create({
      data: {
        branchId,
        sectionId: data.sectionId,
        tableNumber: data.tableNumber,
        capacity: data.capacity,
        posX: data.posX ?? 0,
        posY: data.posY ?? 0,
        assignedWaiterId: data.assignedWaiterId || null,
        status: 'AVAILABLE',
      },
      include: TABLE_INCLUDE,
    });

    await tx.tableHistory.create({
      data: {
        tableId: created.id,
        action: 'CREATED',
        toStatus: 'AVAILABLE',
        details: `Created table ${created.tableNumber} (capacity ${created.capacity})`,
        performedById: actorId,
      },
    });

    return created;
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CREATE',
    module: 'Tables',
    entityType: 'RestaurantTable',
    entityId: table.id,
    newValues: { tableNumber: table.tableNumber, capacity: table.capacity, sectionId: table.sectionId },
    req,
  });

  const formatted = formatTable(table);
  emitToRoom('staff:all', 'table:updated', formatted);
  return formatted;
}

async function updateTable({ id, data, actorId, req }) {
  const existing = await prisma.restaurantTable.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    throw new ApiError(404, 'Table not found');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.restaurantTable.update({
      where: { id },
      data: {
        ...(data.sectionId !== undefined ? { sectionId: data.sectionId } : {}),
        ...(data.tableNumber !== undefined ? { tableNumber: data.tableNumber } : {}),
        ...(data.capacity !== undefined ? { capacity: data.capacity } : {}),
        ...(data.posX !== undefined ? { posX: data.posX } : {}),
        ...(data.posY !== undefined ? { posY: data.posY } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.assignedWaiterId !== undefined ? { assignedWaiterId: data.assignedWaiterId } : {}),
      },
      include: TABLE_INCLUDE,
    });

    await tx.tableHistory.create({
      data: {
        tableId: id,
        action: 'UPDATED',
        fromStatus: existing.status,
        toStatus: res.status,
        details: `Updated table ${res.tableNumber} configuration`,
        performedById: actorId,
      },
    });

    return res;
  });

  await recordAuditLog({
    userId: actorId,
    action: 'UPDATE',
    module: 'Tables',
    entityType: 'RestaurantTable',
    entityId: id,
    oldValues: { tableNumber: existing.tableNumber, capacity: existing.capacity, status: existing.status },
    newValues: { tableNumber: updated.tableNumber, capacity: updated.capacity, status: updated.status },
    req,
  });

  const formatted = formatTable(updated);
  emitToRoom('staff:all', 'table:updated', formatted);
  return formatted;
}

async function deleteTable({ id, actorId, req }) {
  const table = await prisma.restaurantTable.findUnique({
    where: { id },
    include: TABLE_INCLUDE,
  });

  if (!table || table.deletedAt) {
    throw new ApiError(404, 'Table not found');
  }

  if (table.status === 'OCCUPIED') {
    throw new ApiError(400, 'Cannot delete an occupied table. Clear or transfer guests first.');
  }

  if (table.combinedGroupId) {
    throw new ApiError(400, 'Separate this table from its combined group before deleting.');
  }

  if (table._count.orders > 0) {
    throw new ApiError(400, 'Cannot delete a table with active open orders.');
  }

  if (table._count.reservations > 0) {
    throw new ApiError(400, 'Cannot delete a table with active or upcoming reservations.');
  }

  await prisma.$transaction([
    prisma.restaurantTable.update({
      where: { id },
      data: { isActive: false, deletedAt: new Date() },
    }),
    prisma.tableHistory.create({
      data: {
        tableId: id,
        action: 'ARCHIVED',
        fromStatus: table.status,
        details: `Table ${table.tableNumber} archived safely`,
        performedById: actorId,
      },
    }),
  ]);

  await recordAuditLog({
    userId: actorId,
    action: 'DELETE',
    module: 'Tables',
    entityType: 'RestaurantTable',
    entityId: id,
    oldValues: { tableNumber: table.tableNumber },
    req,
  });

  emitToRoom('staff:all', 'table:deleted', { id });
}

async function updateTableStatus({ id, status, notes, actorId, req }) {
  const existing = await prisma.restaurantTable.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    throw new ApiError(404, 'Table not found');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.restaurantTable.update({
      where: { id },
      data: { status },
      include: TABLE_INCLUDE,
    });

    await tx.tableHistory.create({
      data: {
        tableId: id,
        action: 'STATUS_CHANGE',
        fromStatus: existing.status,
        toStatus: status,
        details: notes || `Status changed from ${existing.status} to ${status}`,
        performedById: actorId,
      },
    });

    return res;
  });

  await recordAuditLog({
    userId: actorId,
    action: 'STATUS_CHANGE',
    module: 'Tables',
    entityType: 'RestaurantTable',
    entityId: id,
    oldValues: { status: existing.status },
    newValues: { status },
    req,
  });

  const formatted = formatTable(updated);
  emitToRoom('staff:all', 'table:updated', formatted);
  return formatted;
}

async function assignWaiter({ id, waiterId, actorId, req }) {
  const existing = await prisma.restaurantTable.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    throw new ApiError(404, 'Table not found');
  }

  let waiterName = 'Unassigned';
  if (waiterId) {
    const waiter = await prisma.user.findUnique({
      where: { id: waiterId },
      include: { employee: { select: { fullName: true } } },
    });
    if (!waiter || !waiter.isActive || waiter.deletedAt) {
      throw new ApiError(400, 'Selected waiter account is not active');
    }
    waiterName = waiter.employee?.fullName || waiter.email;
  }

  const updated = await prisma.$transaction(async (tx) => {
    const res = await tx.restaurantTable.update({
      where: { id },
      data: { assignedWaiterId: waiterId || null },
      include: TABLE_INCLUDE,
    });

    await tx.tableHistory.create({
      data: {
        tableId: id,
        action: 'WAITER_ASSIGNED',
        details: waiterId ? `Assigned waiter: ${waiterName}` : 'Unassigned waiter',
        performedById: actorId,
      },
    });

    return res;
  });

  await recordAuditLog({
    userId: actorId,
    action: 'ASSIGN_WAITER',
    module: 'Tables',
    entityType: 'RestaurantTable',
    entityId: id,
    newValues: { assignedWaiterId: waiterId || null },
    req,
  });

  const formatted = formatTable(updated);
  emitToRoom('staff:all', 'table:updated', formatted);
  return formatted;
}

async function transferTable({ fromTableId, toTableId, notes, actorId, req }) {
  if (fromTableId === toTableId) {
    throw new ApiError(400, 'Source and destination tables must be different');
  }

  const [fromTable, toTable] = await Promise.all([
    prisma.restaurantTable.findUnique({ where: { id: fromTableId } }),
    prisma.restaurantTable.findUnique({ where: { id: toTableId } }),
  ]);

  if (!fromTable || fromTable.deletedAt) throw new ApiError(404, 'Source table not found');
  if (!toTable || toTable.deletedAt) throw new ApiError(404, 'Destination table not found');

  if (fromTable.status !== 'OCCUPIED') {
    throw new ApiError(400, `Source table ${fromTable.tableNumber} must be OCCUPIED to transfer guests`);
  }
  if (toTable.status !== 'AVAILABLE') {
    throw new ApiError(400, `Destination table ${toTable.tableNumber} must be AVAILABLE`);
  }

  const [updatedFrom, updatedTo] = await prisma.$transaction(async (tx) => {
    // Move open orders
    await tx.order.updateMany({
      where: {
        tableId: fromTableId,
        status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED'] },
      },
      data: { tableId: toTableId },
    });

    // Move currently seated reservations
    await tx.reservation.updateMany({
      where: { tableId: fromTableId, status: 'SEATED' },
      data: { tableId: toTableId },
    });

    const newFrom = await tx.restaurantTable.update({
      where: { id: fromTableId },
      data: { status: 'CLEANING', assignedWaiterId: null },
      include: TABLE_INCLUDE,
    });

    const newTo = await tx.restaurantTable.update({
      where: { id: toTableId },
      data: {
        status: 'OCCUPIED',
        assignedWaiterId: fromTable.assignedWaiterId || toTable.assignedWaiterId,
      },
      include: TABLE_INCLUDE,
    });

    await tx.tableHistory.createMany({
      data: [
        {
          tableId: fromTableId,
          action: 'TRANSFER_OUT',
          fromStatus: fromTable.status,
          toStatus: 'CLEANING',
          details: notes || `Transferred guests & open orders to ${toTable.tableNumber}`,
          performedById: actorId,
        },
        {
          tableId: toTableId,
          action: 'TRANSFER_IN',
          fromStatus: toTable.status,
          toStatus: 'OCCUPIED',
          details: notes || `Received guests & open orders from ${fromTable.tableNumber}`,
          performedById: actorId,
        },
      ],
    });

    return [newFrom, newTo];
  });

  await recordAuditLog({
    userId: actorId,
    action: 'TRANSFER_TABLE',
    module: 'Tables',
    entityType: 'RestaurantTable',
    entityId: fromTableId,
    newValues: { fromTableId, toTableId },
    req,
  });

  const result = { from: formatTable(updatedFrom), to: formatTable(updatedTo) };
  emitToRoom('staff:all', 'table:updated', result.from);
  emitToRoom('staff:all', 'table:updated', result.to);
  return result;
}

async function combineTables({ tableIds, actorId, req }) {
  const uniqueIds = Array.from(new Set(tableIds));
  if (uniqueIds.length < 2) {
    throw new ApiError(400, 'Select at least 2 distinct tables to combine');
  }

  const tables = await prisma.restaurantTable.findMany({
    where: { id: { in: uniqueIds }, deletedAt: null, isActive: true },
  });

  if (tables.length !== uniqueIds.length) {
    throw new ApiError(400, 'One or more selected tables could not be found');
  }

  const invalid = tables.find((t) => t.status === 'OUT_OF_SERVICE');
  if (invalid) {
    throw new ApiError(400, `Cannot combine table ${invalid.tableNumber} while Out of Service`);
  }

  const groupLabel = `GRP-${tables.map((t) => t.tableNumber).sort().join('+')}`;

  await prisma.$transaction(async (tx) => {
    await tx.restaurantTable.updateMany({
      where: { id: { in: uniqueIds } },
      data: { combinedGroupId: groupLabel },
    });

    await tx.tableHistory.createMany({
      data: tables.map((t) => ({
        tableId: t.id,
        action: 'COMBINED',
        details: `Combined into group ${groupLabel}`,
        performedById: actorId,
      })),
    });
  });

  await recordAuditLog({
    userId: actorId,
    action: 'COMBINE_TABLES',
    module: 'Tables',
    entityType: 'RestaurantTable',
    entityId: groupLabel,
    newValues: { tableIds: uniqueIds, combinedGroupId: groupLabel },
    req,
  });

  emitToRoom('staff:all', 'tables:refresh', { combinedGroupId: groupLabel });
  return { combinedGroupId: groupLabel, tableIds: uniqueIds };
}

async function separateTables({ combinedGroupId, actorId, req }) {
  const tables = await prisma.restaurantTable.findMany({
    where: { combinedGroupId, deletedAt: null },
  });

  if (!tables.length) {
    throw new ApiError(404, 'Combined table group not found');
  }

  await prisma.$transaction(async (tx) => {
    await tx.restaurantTable.updateMany({
      where: { combinedGroupId },
      data: { combinedGroupId: null },
    });

    await tx.tableHistory.createMany({
      data: tables.map((t) => ({
        tableId: t.id,
        action: 'SEPARATED',
        details: `Separated from group ${combinedGroupId}`,
        performedById: actorId,
      })),
    });
  });

  await recordAuditLog({
    userId: actorId,
    action: 'SEPARATE_TABLES',
    module: 'Tables',
    entityType: 'RestaurantTable',
    entityId: combinedGroupId,
    req,
  });

  emitToRoom('staff:all', 'tables:refresh', { separatedGroupId: combinedGroupId });
}

async function getTableHistory(tableId) {
  const table = await prisma.restaurantTable.findUnique({ where: { id: tableId } });
  if (!table) throw new ApiError(404, 'Table not found');

  const history = await prisma.tableHistory.findMany({
    where: { tableId },
    orderBy: { createdAt: 'desc' },
    take: 40,
    include: {
      performedBy: {
        select: {
          email: true,
          employee: { select: { fullName: true } },
        },
      },
    },
  });

  return history.map((h) => ({
    id: h.id,
    action: h.action,
    fromStatus: h.fromStatus,
    toStatus: h.toStatus,
    details: h.details,
    performedBy: h.performedBy?.employee?.fullName || h.performedBy?.email || 'System',
    createdAt: h.createdAt,
  }));
}

module.exports = {
  listSections,
  createSection,
  updateSection,
  listWaiters,
  listTables,
  createTable,
  updateTable,
  deleteTable,
  updateTableStatus,
  assignWaiter,
  transferTable,
  combineTables,
  separateTables,
  getTableHistory,
};
