const { convertQuantity } = require('../recipes/recipes.calculator');
const { emitToRoom } = require('../../config/socket');

/**
 * Pure helper: determines if automatic stock deduction should run for an order.
 * Prevents duplicate deductions if stockDeductedAt is already stamped.
 */
function shouldTriggerStockDeduction({ currentStatus, triggerStatus = 'CONFIRMED', stockDeductedAt }) {
  if (stockDeductedAt) return false;
  return String(currentStatus).toUpperCase() === String(triggerStatus || 'CONFIRMED').toUpperCase();
}

/**
 * Pure helper: computes aggregated ingredient quantities (in each ingredient's stock unit)
 * required for an order's active line items using their mapped recipes.
 */
function calculateRecipeDeductions(orderItemsWithRecipes = []) {
  const totalsMap = new Map();

  for (const oi of orderItemsWithRecipes) {
    if (oi.status === 'CANCELLED') continue;
    const recipe = oi.menuItem?.recipe;
    if (!recipe || !recipe.items?.length) continue;

    const yieldQty = Math.max(0.01, Number(recipe.yieldQuantity || 1));
    const multiplier = Number(oi.quantity || 1) / yieldQty;

    for (const ri of recipe.items) {
      const ing = ri.ingredient;
      if (!ing) continue;
      const convertedPerUnit = convertQuantity(ri.quantityRequired, ri.unit, ing.unit);
      const totalNeeded = convertedPerUnit * multiplier;

      const existing = totalsMap.get(ing.id) || {
        ingredientId: ing.id,
        ingredientName: ing.name,
        stockUnit: ing.unit,
        reorderLevel: Number(ing.reorderLevel || 0),
        unitCost: Number(ing.unitCost || 0),
        quantityToDeduct: 0,
      };
      existing.quantityToDeduct = Number((existing.quantityToDeduct + totalNeeded).toFixed(3));
      totalsMap.set(ing.id, existing);
    }
  }

  return Array.from(totalsMap.values()).filter((d) => d.quantityToDeduct > 0);
}

async function createLowStockAlertInTx(tx, { ingredient, newBalance }) {
  if (Number(newBalance) > Number(ingredient.reorderLevel || 0)) return null;

  const targetRoles = await tx.role.findMany({
    where: { name: { in: ['Owner', 'Restaurant Manager', 'Inventory Manager'] } },
    select: { id: true, name: true },
  });

  for (const role of targetRoles) {
    const notif = await tx.notification.create({
      data: {
        roleId: role.id,
        type: 'LOW_INVENTORY',
        title: `Low Stock Alert: ${ingredient.name}`,
        message: `${ingredient.name} is at ${Number(newBalance).toFixed(3)} ${ingredient.unit} (reorder level: ${Number(ingredient.reorderLevel)} ${ingredient.unit}).`,
        linkUrl: '/inventory',
      },
    });
    emitToRoom(`role:${role.name.toLowerCase()}`, 'notification:new', notif);
  }

  return {
    ingredientId: ingredient.id,
    name: ingredient.name,
    balance: Number(newBalance),
    reorderLevel: Number(ingredient.reorderLevel),
    unit: ingredient.unit,
  };
}

/**
 * Idempotently deducts recipe ingredients for an order inside an existing Prisma transaction.
 * Guarantees stock is NEVER deducted twice for the same order.
 */
async function deductStockForOrderInTx(tx, { orderId, targetStatus, actorId }) {
  const [order, settings] = await Promise.all([
    tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: {
          where: { status: { not: 'CANCELLED' } },
          include: {
            menuItem: {
              include: {
                recipe: {
                  include: {
                    items: { include: { ingredient: true } },
                  },
                },
              },
            },
          },
        },
      },
    }),
    tx.systemSetting.findFirst(),
  ]);

  if (!order) return { deducted: false, reason: 'ORDER_NOT_FOUND' };

  const triggerStatus = settings?.stockConsumptionTrigger || 'CONFIRMED';
  const statusToEvaluate = targetStatus || order.status;

  if (
    !shouldTriggerStockDeduction({
      currentStatus: statusToEvaluate,
      triggerStatus,
      stockDeductedAt: order.stockDeductedAt,
    })
  ) {
    return {
      deducted: false,
      reason: order.stockDeductedAt ? 'ALREADY_DEDUCTED' : 'TRIGGER_NOT_REACHED',
    };
  }

  const deductions = calculateRecipeDeductions(order.items);
  const lowStockAlerts = [];

  for (const d of deductions) {
    const existingStock = await tx.stock.findFirst({
      where: { branchId: order.branchId, ingredientId: d.ingredientId },
    });

    const currentQty = existingStock ? Number(existingStock.quantityAvailable) : 0;
    const nextQty = Number((currentQty - d.quantityToDeduct).toFixed(3));

    if (existingStock) {
      await tx.stock.update({
        where: { id: existingStock.id },
        data: { quantityAvailable: nextQty },
      });
    } else {
      await tx.stock.create({
        data: {
          branchId: order.branchId,
          ingredientId: d.ingredientId,
          quantityAvailable: nextQty,
        },
      });
    }

    await tx.stockMovement.create({
      data: {
        branchId: order.branchId,
        ingredientId: d.ingredientId,
        type: 'ORDER_DEDUCTION',
        quantityChange: -d.quantityToDeduct,
        balanceAfter: nextQty,
        unitCost: d.unitCost,
        referenceType: 'ORDER',
        referenceId: order.id,
        notes: `Auto-deducted for ${order.orderNumber} (${statusToEvaluate})`,
        createdById: actorId || null,
      },
    });

    const alert = await createLowStockAlertInTx(tx, {
      ingredient: {
        id: d.ingredientId,
        name: d.ingredientName,
        unit: d.stockUnit,
        reorderLevel: d.reorderLevel,
      },
      newBalance: nextQty,
    });
    if (alert) lowStockAlerts.push(alert);
  }

  await tx.order.update({
    where: { id: order.id },
    data: { stockDeductedAt: new Date() },
  });

  for (const alert of lowStockAlerts) {
    emitToRoom('staff:all', 'inventory:low_stock', alert);
  }

  return { deducted: true, count: deductions.length, lowStockAlerts };
}

/**
 * Restores stock when a previously deducted order is cancelled before completion.
 */
async function restoreStockForCancelledOrderInTx(tx, { orderId, actorId, reason }) {
  const order = await tx.order.findUnique({ where: { id: orderId } });
  if (!order || !order.stockDeductedAt) return { restored: false };

  const priorDeductions = await tx.stockMovement.findMany({
    where: { referenceType: 'ORDER', referenceId: orderId, type: 'ORDER_DEDUCTION' },
  });

  for (const mov of priorDeductions) {
    const qtyToRestore = Math.abs(Number(mov.quantityChange));
    const stock = await tx.stock.findFirst({
      where: { branchId: order.branchId, ingredientId: mov.ingredientId },
    });
    const nextQty = Number(((stock ? Number(stock.quantityAvailable) : 0) + qtyToRestore).toFixed(3));

    if (stock) {
      await tx.stock.update({ where: { id: stock.id }, data: { quantityAvailable: nextQty } });
    }

    await tx.stockMovement.create({
      data: {
        branchId: order.branchId,
        ingredientId: mov.ingredientId,
        type: 'ADJUSTMENT_IN',
        quantityChange: qtyToRestore,
        balanceAfter: nextQty,
        unitCost: mov.unitCost,
        referenceType: 'ORDER_CANCEL',
        referenceId: orderId,
        notes: `Reversed deduction for cancelled ${order.orderNumber}: ${reason || ''}`.slice(0, 255),
        createdById: actorId || null,
      },
    });
  }

  await tx.order.update({ where: { id: orderId }, data: { stockDeductedAt: null } });
  return { restored: true, count: priorDeductions.length };
}

module.exports = {
  shouldTriggerStockDeduction,
  calculateRecipeDeductions,
  createLowStockAlertInTx,
  deductStockForOrderInTx,
  restoreStockForCancelledOrderInTx,
};
