const crypto = require('crypto');
const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');
const logger = require('../../utils/logger');
const { toCents, centsToDecimalString, centsToNumber } = require('../../utils/money');
const { dispatchNotification } = require('../notifications/notifications.service');

function generateCode(prefix) {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  return `${prefix}-${ymd}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

/**
 * Pure helper: computes decimal-safe PO line totals and grand total.
 */
function calculatePurchaseTotals(items = [], taxAmount = 0) {
  let subtotalCents = 0;
  const computedItems = items.map((it) => {
    const qty = Number(it.quantityOrdered);
    const unitCostCents = toCents(it.unitCost);
    const lineCents = Math.round(qty * unitCostCents);
    subtotalCents += lineCents;
    return {
      ...it,
      lineTotalCents: lineCents,
      lineTotal: centsToDecimalString(lineCents),
    };
  });
  const taxCents = toCents(taxAmount);
  const totalCents = subtotalCents + taxCents;

  return {
    items: computedItems,
    subtotalCents,
    taxCents,
    totalCents,
    subtotal: centsToDecimalString(subtotalCents),
    taxAmount: centsToDecimalString(taxCents),
    totalAmount: centsToDecimalString(totalCents),
  };
}

/**
 * Pure helper: evaluates next PO receiving status given ordered vs received+damaged quantities.
 */
function evaluatePurchaseReceiptStatus(items = []) {
  const anyProcessed = items.some(
    (i) => Number(i.quantityReceived || 0) + Number(i.quantityDamaged || 0) > 0
  );
  const allFulfilled = items.every(
    (i) => Number(i.quantityReceived || 0) + Number(i.quantityDamaged || 0) >= Number(i.quantityOrdered || 0)
  );
  if (allFulfilled && items.length > 0) return 'RECEIVED';
  if (anyProcessed) return 'PARTIALLY_RECEIVED';
  return 'APPROVED';
}

const PO_INCLUDE = {
  supplier: { select: { id: true, name: true, phone: true } },
  createdBy: { select: { email: true, employee: { select: { fullName: true } } } },
  approvedBy: { select: { email: true, employee: { select: { fullName: true } } } },
  items: {
    include: { ingredient: { select: { id: true, name: true, unit: true, sku: true } } },
  },
  goodsReceipts: {
    orderBy: { receivedAt: 'desc' },
    include: {
      receivedBy: { select: { email: true, employee: { select: { fullName: true } } } },
    },
  },
};

function formatPO(po) {
  const totalCents = toCents(po.totalAmount);
  const paidCents = toCents(po.paidAmount);
  return {
    id: po.id,
    poNumber: po.poNumber,
    supplierId: po.supplierId,
    supplierName: po.supplier?.name || 'Supplier',
    status: po.status,
    paymentStatus: po.paymentStatus,
    subtotal: Number(po.subtotal),
    taxAmount: Number(po.taxAmount),
    totalAmount: Number(po.totalAmount),
    paidAmount: Number(po.paidAmount),
    balanceDue: centsToNumber(Math.max(0, totalCents - paidCents)),
    expectedDate: po.expectedDate,
    notes: po.notes,
    createdBy: po.createdBy?.employee?.fullName || po.createdBy?.email || 'Staff',
    approvedBy: po.approvedBy?.employee?.fullName || po.approvedBy?.email || null,
    items: (po.items || []).map((i) => ({
      id: i.id,
      ingredientId: i.ingredientId,
      ingredientName: i.ingredient.name,
      unit: i.ingredient.unit,
      quantityOrdered: Number(i.quantityOrdered),
      quantityReceived: Number(i.quantityReceived),
      quantityDamaged: Number(i.quantityDamaged),
      remainingQuantity: Number(
        Math.max(0, Number(i.quantityOrdered) - Number(i.quantityReceived) - Number(i.quantityDamaged)).toFixed(3)
      ),
      unitCost: Number(i.unitCost),
      lineTotal: Number(i.lineTotal),
    })),
    goodsReceipts: (po.goodsReceipts || []).map((gr) => ({
      id: gr.id,
      receiptNumber: gr.receiptNumber,
      supplierInvoice: gr.supplierInvoice,
      items: gr.itemsJson || [],
      receivedBy: gr.receivedBy?.employee?.fullName || gr.receivedBy?.email || 'Staff',
      receivedAt: gr.receivedAt,
      notes: gr.notes,
    })),
    createdAt: po.createdAt,
  };
}

async function listPurchaseOrders({ status = '', supplierId = null } = {}) {
  const rows = await prisma.purchaseOrder.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(supplierId ? { supplierId: Number(supplierId) } : {}),
    },
    include: PO_INCLUDE,
    orderBy: { createdAt: 'desc' },
    take: 60,
  });
  return rows.map(formatPO);
}

async function getPurchaseOrderById(id) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id }, include: PO_INCLUDE });
  if (!po) throw new ApiError(404, 'Purchase order not found');
  return formatPO(po);
}

async function createPurchaseOrder({ data, actorId, req }) {
  const supplier = await prisma.supplier.findUnique({ where: { id: data.supplierId } });
  if (!supplier || supplier.deletedAt || !supplier.isActive) {
    throw new ApiError(400, 'Selected supplier is not active');
  }

  const branch = await prisma.branch.findFirst({ where: { isDefault: true, deletedAt: null } });
  const totals = calculatePurchaseTotals(data.items, data.taxAmount);

  const created = await prisma.purchaseOrder.create({
    data: {
      branchId: branch?.id || null,
      poNumber: generateCode('PO'),
      supplierId: data.supplierId,
      status: 'SUBMITTED',
      paymentStatus: 'UNPAID',
      subtotal: totals.subtotal,
      taxAmount: totals.taxAmount,
      totalAmount: totals.totalAmount,
      paidAmount: '0.00',
      expectedDate: data.expectedDate ? new Date(data.expectedDate) : null,
      notes: data.notes || null,
      createdById: actorId,
      items: {
        create: totals.items.map((it) => ({
          ingredientId: it.ingredientId,
          quantityOrdered: it.quantityOrdered,
          unitCost: centsToDecimalString(toCents(it.unitCost)),
          lineTotal: it.lineTotal,
        })),
      },
    },
    include: PO_INCLUDE,
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CREATE_PO',
    module: 'Purchases',
    entityType: 'PurchaseOrder',
    entityId: created.id,
    newValues: { poNumber: created.poNumber, totalAmount: Number(created.totalAmount) },
    req,
  });

  return formatPO(created);
}

async function approvePurchaseOrder({ id, actorId, req }) {
  const existing = await prisma.purchaseOrder.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Purchase order not found');
  if (!['DRAFT', 'SUBMITTED'].includes(existing.status)) {
    throw new ApiError(400, `Cannot approve purchase order in ${existing.status} status`);
  }

  const updated = await prisma.purchaseOrder.update({
    where: { id },
    data: { status: 'APPROVED', approvedById: actorId },
    include: PO_INCLUDE,
  });

  await recordAuditLog({
    userId: actorId,
    action: 'APPROVE_PO',
    module: 'Purchases',
    entityType: 'PurchaseOrder',
    entityId: id,
    newValues: { status: 'APPROVED' },
    req,
  });

  return formatPO(updated);
}

async function receiveGoods({ id, data, actorId, req }) {
  const po = await prisma.purchaseOrder.findUnique({
    where: { id },
    include: { items: { include: { ingredient: true } } },
  });
  if (!po) throw new ApiError(404, 'Purchase order not found');
  if (!['APPROVED', 'PARTIALLY_RECEIVED'].includes(po.status)) {
    throw new ApiError(400, 'Purchase order must be APPROVED before receiving goods');
  }

  const itemMap = new Map(po.items.map((i) => [i.id, i]));

  const updated = await prisma.$transaction(async (tx) => {
    const receiptLineLog = [];

    for (const line of data.items) {
      const poItem = itemMap.get(line.purchaseOrderItemId);
      if (!poItem) throw new ApiError(400, 'Invalid purchase order line item');

      const goodQty = Number(line.quantityReceived || 0);
      const dmgQty = Number(line.quantityDamaged || 0);
      if (goodQty === 0 && dmgQty === 0) continue;

      const nextReceived = Number((Number(poItem.quantityReceived) + goodQty).toFixed(3));
      const nextDamaged = Number((Number(poItem.quantityDamaged) + dmgQty).toFixed(3));

      await tx.purchaseOrderItem.update({
        where: { id: poItem.id },
        data: { quantityReceived: nextReceived, quantityDamaged: nextDamaged },
      });

      // Only GOOD received units increment live stock
      if (goodQty > 0) {
        const stock = await tx.stock.findFirst({
          where: { branchId: po.branchId, ingredientId: poItem.ingredientId },
        });
        const nextStockQty = Number(((stock ? Number(stock.quantityAvailable) : 0) + goodQty).toFixed(3));

        if (stock) {
          await tx.stock.update({
            where: { id: stock.id },
            data: {
              quantityAvailable: nextStockQty,
              ...(line.batchNumber ? { batchNumber: line.batchNumber } : {}),
              ...(line.expiryDate ? { expiryDate: new Date(line.expiryDate) } : {}),
              lastRestockedAt: new Date(),
            },
          });
        } else {
          await tx.stock.create({
            data: {
              branchId: po.branchId,
              ingredientId: poItem.ingredientId,
              quantityAvailable: nextStockQty,
              batchNumber: line.batchNumber || null,
              expiryDate: line.expiryDate ? new Date(line.expiryDate) : null,
              lastRestockedAt: new Date(),
            },
          });
        }

        await tx.stockMovement.create({
          data: {
            branchId: po.branchId,
            ingredientId: poItem.ingredientId,
            type: 'PURCHASE_RECEIPT',
            quantityChange: goodQty,
            balanceAfter: nextStockQty,
            unitCost: poItem.unitCost,
            batchNumber: line.batchNumber || null,
            expiryDate: line.expiryDate ? new Date(line.expiryDate) : null,
            referenceType: 'PURCHASE_ORDER',
            referenceId: po.id,
            notes: `Received from ${po.poNumber}${data.supplierInvoice ? ` (Inv: ${data.supplierInvoice})` : ''}`,
            createdById: actorId,
          },
        });

        // Update ingredient latest unit cost
        await tx.ingredient.update({
          where: { id: poItem.ingredientId },
          data: { unitCost: poItem.unitCost },
        });
      }

      receiptLineLog.push({
        ingredientId: poItem.ingredientId,
        ingredientName: poItem.ingredient.name,
        quantityReceived: goodQty,
        quantityDamaged: dmgQty,
        batchNumber: line.batchNumber || null,
        expiryDate: line.expiryDate || null,
      });
    }

    if (receiptLineLog.length === 0) {
      throw new ApiError(400, 'Enter at least one received or damaged quantity greater than 0');
    }

    await tx.goodsReceipt.create({
      data: {
        branchId: po.branchId,
        purchaseOrderId: po.id,
        receiptNumber: generateCode('GRN'),
        supplierInvoice: data.supplierInvoice || null,
        itemsJson: receiptLineLog,
        receivedById: actorId,
        notes: data.notes || null,
      },
    });

    const refreshedItems = await tx.purchaseOrderItem.findMany({ where: { purchaseOrderId: po.id } });
    const nextStatus = evaluatePurchaseReceiptStatus(refreshedItems);

    return tx.purchaseOrder.update({
      where: { id: po.id },
      data: { status: nextStatus },
      include: PO_INCLUDE,
    });
  });

  await recordAuditLog({
    userId: actorId,
    action: 'RECEIVE_GOODS',
    module: 'Purchases',
    entityType: 'PurchaseOrder',
    entityId: id,
    newValues: { status: updated.status, supplierInvoice: data.supplierInvoice || null },
    req,
  });

  await dispatchNotification({
    type: 'PURCHASE_RECEIVED',
    title: `Goods Received: ${updated.poNumber}`,
    message: `${updated.supplier?.name || 'Supplier'} delivery recorded (${updated.status}).`,
    linkUrl: '/purchases',
    io: req?.app?.get('io') || null,
  }).catch((err) => {
    logger.warn('Failed to dispatch PURCHASE_RECEIVED notification', err);
  });

  return formatPO(updated);
}

async function recordPoPayment({ id, amount, actorId, req }) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id } });
  if (!po) throw new ApiError(404, 'Purchase order not found');
  if (po.status === 'CANCELLED') throw new ApiError(400, 'Cannot pay a cancelled purchase order');

  const totalCents = toCents(po.totalAmount);
  const nextPaidCents = toCents(po.paidAmount) + toCents(amount);
  const paymentStatus = nextPaidCents >= totalCents ? 'PAID' : 'PARTIAL';

  const updated = await prisma.purchaseOrder.update({
    where: { id },
    data: {
      paidAmount: centsToDecimalString(Math.min(nextPaidCents, totalCents)),
      paymentStatus,
    },
    include: PO_INCLUDE,
  });

  await recordAuditLog({
    userId: actorId,
    action: 'RECORD_PO_PAYMENT',
    module: 'Purchases',
    entityType: 'PurchaseOrder',
    entityId: id,
    newValues: { paidAmount: Number(updated.paidAmount), paymentStatus },
    req,
  });

  return formatPO(updated);
}

module.exports = {
  calculatePurchaseTotals,
  evaluatePurchaseReceiptStatus,
  listPurchaseOrders,
  getPurchaseOrderById,
  createPurchaseOrder,
  approvePurchaseOrder,
  receiveGoods,
  recordPoPayment,
};
