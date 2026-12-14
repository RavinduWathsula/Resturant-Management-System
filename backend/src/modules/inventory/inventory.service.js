const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');
const { emitToRoom } = require('../../config/socket');
const { createLowStockAlertInTx } = require('./inventory.engine');

async function getDefaultBranchId() {
  const b = await prisma.branch.findFirst({ where: { isDefault: true, deletedAt: null } });
  return b?.id || null;
}

async function getOverview() {
  const [branches, settings, stocks, wastageAgg] = await Promise.all([
    prisma.branch.findMany({ where: { isActive: true, deletedAt: null }, orderBy: { id: 'asc' } }),
    prisma.systemSetting.findFirst(),
    prisma.stock.findMany({
      where: { ingredient: { deletedAt: null, isActive: true } },
      include: { ingredient: true },
    }),
    prisma.wastage.aggregate({ _sum: { estimatedCost: true }, _count: { _all: true } }),
  ]);

  const now = new Date();
  const sevenDaysAhead = new Date(now.getTime() + 7 * 86400000);

  let lowStockCount = 0;
  let outOfStockCount = 0;
  let expiringSoonCount = 0;

  for (const s of stocks) {
    const qty = Number(s.quantityAvailable);
    if (qty <= 0) outOfStockCount += 1;
    else if (qty <= Number(s.ingredient.reorderLevel)) lowStockCount += 1;
    if (s.expiryDate && new Date(s.expiryDate) <= sevenDaysAhead) expiringSoonCount += 1;
  }

  return {
    branches: branches.map((b) => ({ id: b.id, code: b.code, name: b.name, isDefault: b.isDefault })),
    stockConsumptionTrigger: settings?.stockConsumptionTrigger || 'CONFIRMED',
    summary: {
      totalTrackedItems: stocks.length,
      lowStockCount,
      outOfStockCount,
      expiringSoonCount,
      totalWastageCost: Number(wastageAgg._sum.estimatedCost || 0),
      wastageRecordsCount: wastageAgg._count._all,
    },
  };
}

async function listIngredients({ search = '', category = '', lowStockOnly = '' } = {}) {
  const branchId = await getDefaultBranchId();
  const ingredients = await prisma.ingredient.findMany({
    where: {
      deletedAt: null,
      ...(category ? { category } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { sku: { contains: search } },
              { category: { contains: search } },
            ],
          }
        : {}),
    },
    include: {
      stocks: {
        where: branchId ? { branchId } : undefined,
        take: 1,
      },
    },
    orderBy: [{ category: 'asc' }, { name: 'asc' }],
  });

  const sevenDaysAhead = new Date(Date.now() + 7 * 86400000);

  const formatted = ingredients.map((ing) => {
    const stock = ing.stocks[0] || null;
    const currentStock = stock ? Number(stock.quantityAvailable) : 0;
    const reorderLevel = Number(ing.reorderLevel);
    const isOutOfStock = currentStock <= 0;
    const isLowStock = currentStock > 0 && currentStock <= reorderLevel;
    const isExpiringSoon = Boolean(stock?.expiryDate && new Date(stock.expiryDate) <= sevenDaysAhead);

    return {
      id: ing.id,
      name: ing.name,
      sku: ing.sku,
      category: ing.category,
      unit: ing.unit,
      minStock: Number(ing.minStock),
      maxStock: Number(ing.maxStock),
      reorderLevel,
      unitCost: Number(ing.unitCost),
      isActive: ing.isActive,
      currentStock,
      batchNumber: stock?.batchNumber || null,
      expiryDate: stock?.expiryDate || null,
      lastRestockedAt: stock?.lastRestockedAt || null,
      stockStatus: isOutOfStock ? 'OUT_OF_STOCK' : isLowStock ? 'LOW_STOCK' : 'IN_STOCK',
      isExpiringSoon,
    };
  });

  return lowStockOnly === 'true'
    ? formatted.filter((i) => i.stockStatus !== 'IN_STOCK' || i.isExpiringSoon)
    : formatted;
}

async function createIngredient({ data, actorId, req }) {
  const branchId = await getDefaultBranchId();

  const created = await prisma.$transaction(async (tx) => {
    const ing = await tx.ingredient.create({
      data: {
        name: data.name,
        sku: data.sku || null,
        category: data.category || 'General',
        unit: data.unit,
        minStock: data.minStock ?? 0,
        maxStock: data.maxStock ?? 0,
        reorderLevel: data.reorderLevel ?? 0,
        unitCost: data.unitCost ?? 0,
      },
    });

    await tx.stock.create({
      data: {
        branchId,
        ingredientId: ing.id,
        quantityAvailable: data.initialStock ?? 0,
        batchNumber: data.batchNumber || null,
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
        lastRestockedAt: data.initialStock > 0 ? new Date() : null,
      },
    });

    if (Number(data.initialStock) > 0) {
      await tx.stockMovement.create({
        data: {
          branchId,
          ingredientId: ing.id,
          type: 'ADJUSTMENT_IN',
          quantityChange: data.initialStock,
          balanceAfter: data.initialStock,
          unitCost: data.unitCost ?? 0,
          batchNumber: data.batchNumber || null,
          expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
          referenceType: 'INITIAL_STOCK',
          notes: 'Initial opening stock',
          createdById: actorId,
        },
      });
    }

    return ing;
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CREATE',
    module: 'Inventory',
    entityType: 'Ingredient',
    entityId: created.id,
    newValues: { name: created.name, unit: created.unit, initialStock: data.initialStock },
    req,
  });

  return created;
}

async function updateIngredient({ id, data, actorId, req }) {
  const existing = await prisma.ingredient.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) throw new ApiError(404, 'Ingredient not found');

  const updated = await prisma.ingredient.update({
    where: { id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.sku !== undefined ? { sku: data.sku || null } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.unit !== undefined ? { unit: data.unit } : {}),
      ...(data.minStock !== undefined ? { minStock: data.minStock } : {}),
      ...(data.maxStock !== undefined ? { maxStock: data.maxStock } : {}),
      ...(data.reorderLevel !== undefined ? { reorderLevel: data.reorderLevel } : {}),
      ...(data.unitCost !== undefined ? { unitCost: data.unitCost } : {}),
      ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
    },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'UPDATE',
    module: 'Inventory',
    entityType: 'Ingredient',
    entityId: id,
    oldValues: { unitCost: Number(existing.unitCost), reorderLevel: Number(existing.reorderLevel) },
    newValues: { unitCost: Number(updated.unitCost), reorderLevel: Number(updated.reorderLevel) },
    req,
  });

  return updated;
}

async function adjustStock({ data, actorId, req }) {
  const ing = await prisma.ingredient.findUnique({ where: { id: data.ingredientId } });
  if (!ing || ing.deletedAt) throw new ApiError(404, 'Ingredient not found');

  const branchId = data.branchId || (await getDefaultBranchId());
  const delta = data.type === 'ADJUSTMENT_IN' ? Number(data.quantity) : -Number(data.quantity);

  let lowAlert = null;
  const result = await prisma.$transaction(async (tx) => {
    const stock = await tx.stock.findFirst({ where: { branchId, ingredientId: ing.id } });
    const current = stock ? Number(stock.quantityAvailable) : 0;
    const nextQty = Number((current + delta).toFixed(3));
    if (nextQty < 0) {
      throw new ApiError(400, `Insufficient stock. Available: ${current} ${ing.unit}`);
    }

    if (stock) {
      await tx.stock.update({
        where: { id: stock.id },
        data: {
          quantityAvailable: nextQty,
          ...(data.batchNumber ? { batchNumber: data.batchNumber } : {}),
          ...(data.expiryDate ? { expiryDate: new Date(data.expiryDate) } : {}),
          ...(delta > 0 ? { lastRestockedAt: new Date() } : {}),
        },
      });
    } else {
      await tx.stock.create({
        data: {
          branchId,
          ingredientId: ing.id,
          quantityAvailable: nextQty,
          batchNumber: data.batchNumber || null,
          expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
        },
      });
    }

    const mov = await tx.stockMovement.create({
      data: {
        branchId,
        ingredientId: ing.id,
        type: data.type,
        quantityChange: delta,
        balanceAfter: nextQty,
        unitCost: ing.unitCost,
        batchNumber: data.batchNumber || null,
        expiryDate: data.expiryDate ? new Date(data.expiryDate) : null,
        referenceType: 'MANUAL_ADJUSTMENT',
        notes: data.notes,
        createdById: actorId,
      },
    });

    if (delta < 0) {
      lowAlert = await createLowStockAlertInTx(tx, { ingredient: ing, newBalance: nextQty });
    }

    return { movement: mov, balanceAfter: nextQty };
  });

  if (lowAlert) emitToRoom('staff:all', 'inventory:low_stock', lowAlert);

  await recordAuditLog({
    userId: actorId,
    action: data.type,
    module: 'Inventory',
    entityType: 'Stock',
    entityId: ing.id,
    newValues: { quantityChange: delta, balanceAfter: result.balanceAfter, notes: data.notes },
    req,
  });

  return result;
}

async function transferStock({ data, actorId, req }) {
  if (data.fromBranchId === data.toBranchId) {
    throw new ApiError(400, 'Source and destination branches must be different');
  }

  const ing = await prisma.ingredient.findUnique({ where: { id: data.ingredientId } });
  if (!ing || ing.deletedAt) throw new ApiError(404, 'Ingredient not found');

  const qty = Number(data.quantity);

  await prisma.$transaction(async (tx) => {
    const fromStock = await tx.stock.findFirst({
      where: { branchId: data.fromBranchId, ingredientId: ing.id },
    });
    const available = fromStock ? Number(fromStock.quantityAvailable) : 0;
    if (available < qty) {
      throw new ApiError(400, `Insufficient stock in source branch (${available} ${ing.unit} available)`);
    }

    const fromNext = Number((available - qty).toFixed(3));
    await tx.stock.update({ where: { id: fromStock.id }, data: { quantityAvailable: fromNext } });

    const toStock = await tx.stock.findFirst({
      where: { branchId: data.toBranchId, ingredientId: ing.id },
    });
    const toNext = Number(((toStock ? Number(toStock.quantityAvailable) : 0) + qty).toFixed(3));
    if (toStock) {
      await tx.stock.update({
        where: { id: toStock.id },
        data: { quantityAvailable: toNext, lastRestockedAt: new Date() },
      });
    } else {
      await tx.stock.create({
        data: {
          branchId: data.toBranchId,
          ingredientId: ing.id,
          quantityAvailable: toNext,
          lastRestockedAt: new Date(),
        },
      });
    }

    await tx.stockMovement.createMany({
      data: [
        {
          branchId: data.fromBranchId,
          ingredientId: ing.id,
          type: 'TRANSFER',
          quantityChange: -qty,
          balanceAfter: fromNext,
          unitCost: ing.unitCost,
          referenceType: 'BRANCH_TRANSFER',
          notes: data.notes || `Transferred out to branch #${data.toBranchId}`,
          createdById: actorId,
        },
        {
          branchId: data.toBranchId,
          ingredientId: ing.id,
          type: 'TRANSFER',
          quantityChange: qty,
          balanceAfter: toNext,
          unitCost: ing.unitCost,
          referenceType: 'BRANCH_TRANSFER',
          notes: data.notes || `Transferred in from branch #${data.fromBranchId}`,
          createdById: actorId,
        },
      ],
    });
  });

  await recordAuditLog({
    userId: actorId,
    action: 'STOCK_TRANSFER',
    module: 'Inventory',
    entityType: 'Stock',
    entityId: ing.id,
    newValues: data,
    req,
  });
}

async function listWastage() {
  const rows = await prisma.wastage.findMany({
    orderBy: { recordedAt: 'desc' },
    take: 100,
    include: {
      ingredient: { select: { name: true, unit: true } },
      recordedBy: { select: { email: true, employee: { select: { fullName: true } } } },
    },
  });
  return rows.map((w) => ({
    id: w.id,
    ingredientId: w.ingredientId,
    ingredientName: w.ingredient.name,
    quantity: Number(w.quantity),
    unit: w.unit,
    estimatedCost: Number(w.estimatedCost),
    reason: w.reason,
    recordedBy: w.recordedBy?.employee?.fullName || w.recordedBy?.email || 'Staff',
    recordedAt: w.recordedAt,
  }));
}

async function recordWastage({ data, actorId, req }) {
  const ing = await prisma.ingredient.findUnique({ where: { id: data.ingredientId } });
  if (!ing || ing.deletedAt) throw new ApiError(404, 'Ingredient not found');

  const branchId = data.branchId || (await getDefaultBranchId());
  const qty = Number(data.quantity);
  const estimatedCost = Number((qty * Number(ing.unitCost)).toFixed(2));

  let lowAlert = null;
  const wastage = await prisma.$transaction(async (tx) => {
    const stock = await tx.stock.findFirst({ where: { branchId, ingredientId: ing.id } });
    const current = stock ? Number(stock.quantityAvailable) : 0;
    const nextQty = Number(Math.max(0, current - qty).toFixed(3));

    if (stock) {
      await tx.stock.update({ where: { id: stock.id }, data: { quantityAvailable: nextQty } });
    }

    const w = await tx.wastage.create({
      data: {
        branchId,
        ingredientId: ing.id,
        quantity: qty,
        unit: ing.unit,
        estimatedCost,
        reason: data.reason,
        recordedById: actorId,
      },
    });

    await tx.stockMovement.create({
      data: {
        branchId,
        ingredientId: ing.id,
        type: 'WASTAGE',
        quantityChange: -qty,
        balanceAfter: nextQty,
        unitCost: ing.unitCost,
        referenceType: 'WASTAGE',
        referenceId: w.id,
        notes: data.reason,
        createdById: actorId,
      },
    });

    lowAlert = await createLowStockAlertInTx(tx, { ingredient: ing, newBalance: nextQty });
    return w;
  });

  if (lowAlert) emitToRoom('staff:all', 'inventory:low_stock', lowAlert);

  await recordAuditLog({
    userId: actorId,
    action: 'RECORD_WASTAGE',
    module: 'Inventory',
    entityType: 'Wastage',
    entityId: wastage.id,
    newValues: { ingredient: ing.name, quantity: qty, estimatedCost, reason: data.reason },
    req,
  });

  return wastage;
}

async function listMovements({ ingredientId = null, type = '', limit = 60 } = {}) {
  const rows = await prisma.stockMovement.findMany({
    where: {
      ...(ingredientId ? { ingredientId: Number(ingredientId) } : {}),
      ...(type ? { type } : {}),
    },
    orderBy: { createdAt: 'desc' },
    take: Math.min(200, Number(limit) || 60),
    include: {
      ingredient: { select: { name: true, unit: true } },
      createdBy: { select: { email: true, employee: { select: { fullName: true } } } },
    },
  });

  return rows.map((m) => ({
    id: m.id,
    ingredientName: m.ingredient.name,
    unit: m.ingredient.unit,
    type: m.type,
    quantityChange: Number(m.quantityChange),
    balanceAfter: Number(m.balanceAfter),
    batchNumber: m.batchNumber,
    expiryDate: m.expiryDate,
    referenceType: m.referenceType,
    notes: m.notes,
    actor: m.createdBy?.employee?.fullName || m.createdBy?.email || 'System',
    createdAt: m.createdAt,
  }));
}

async function updateConsumptionTrigger({ stockConsumptionTrigger, actorId, req }) {
  const settings = await prisma.systemSetting.findFirst();
  if (!settings) throw new ApiError(404, 'System settings not initialized');

  const updated = await prisma.systemSetting.update({
    where: { id: settings.id },
    data: { stockConsumptionTrigger },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'UPDATE_STOCK_TRIGGER',
    module: 'Inventory',
    entityType: 'SystemSetting',
    entityId: settings.id,
    oldValues: { stockConsumptionTrigger: settings.stockConsumptionTrigger },
    newValues: { stockConsumptionTrigger: updated.stockConsumptionTrigger },
    req,
  });

  return { stockConsumptionTrigger: updated.stockConsumptionTrigger };
}

module.exports = {
  getOverview,
  listIngredients,
  createIngredient,
  updateIngredient,
  adjustStock,
  transferStock,
  listWastage,
  recordWastage,
  listMovements,
  updateConsumptionTrigger,
};
