const crypto = require('crypto');
const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { recordAuditLog } = require('../../utils/audit');
const { emitToRoom } = require('../../config/socket');
const {
  toCents,
  centsToDecimalString,
  centsToNumber,
  mulPercentCents,
  calculateBillCents,
  computePaymentCoverage,
} = require('../../utils/money');
const { deductStockForOrderInTx } = require('../inventory/inventory.engine');

function generateReceiptNumber() {
  const now = new Date();
  const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(
    now.getDate()
  ).padStart(2, '0')}`;
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `RCP-${ymd}-${rand}`;
}

async function getPosConfig() {
  const [settings, discounts, taxSettings, openCashSession] = await Promise.all([
    prisma.systemSetting.findFirst(),
    prisma.discount.findMany({
      where: { isActive: true, deletedAt: null },
      orderBy: { name: 'asc' },
    }),
    prisma.taxSetting.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    }),
    prisma.cashSession.findFirst({
      where: { status: 'OPEN' },
      orderBy: { openedAt: 'desc' },
      include: {
        openedBy: { select: { email: true, employee: { select: { fullName: true } } } },
      },
    }),
  ]);

  return {
    restaurant: settings
      ? {
          name: settings.name,
          tagline: settings.tagline,
          address: settings.address,
          phone: settings.phone,
          email: settings.email,
          currencyCode: settings.currencyCode,
          currencySymbol: settings.currencySymbol,
          taxRate: Number(settings.taxRate),
          serviceChargeRate: Number(settings.serviceChargeRate),
          receiptFooter: settings.receiptFooter,
          timezone: settings.timezone,
        }
      : {
          name: 'Ceylon Spice Kitchen & Grill',
          currencyCode: 'LKR',
          currencySymbol: 'Rs.',
          taxRate: 18,
          serviceChargeRate: 10,
          timezone: 'Asia/Colombo',
        },
    discounts: discounts.map((d) => ({
      id: d.id,
      code: d.code,
      name: d.name,
      type: d.type,
      value: Number(d.value),
      minOrderAmount: Number(d.minOrderAmount),
      maxDiscount: d.maxDiscount ? Number(d.maxDiscount) : null,
    })),
    taxSettings: taxSettings.map((t) => ({
      id: t.id,
      name: t.name,
      ratePercent: Number(t.ratePercent),
      isInclusive: t.isInclusive,
      appliesTo: t.appliesTo,
    })),
    openCashSession: openCashSession
      ? {
          id: openCashSession.id,
          openingFloat: Number(openCashSession.openingFloat),
          expectedCash: Number(openCashSession.expectedCash),
          openedAt: openCashSession.openedAt,
          openedBy: openCashSession.openedBy?.employee?.fullName || openCashSession.openedBy?.email,
        }
      : null,
  };
}

async function recalculateOrderCoverageInTx(tx, orderId) {
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: {
      payments: {
        include: { refunds: true },
      },
    },
  });

  const totalCents = toCents(order.totalAmount);
  let completedPaymentsCents = 0;
  let completedRefundsCents = 0;

  for (const p of order.payments) {
    if (p.status === 'COMPLETED' || p.status === 'REFUNDED') {
      completedPaymentsCents += toCents(p.amount);
    }
    for (const r of p.refunds || []) {
      if (r.status === 'COMPLETED') {
        completedRefundsCents += toCents(r.amount);
      }
    }
  }

  const coverage = computePaymentCoverage({
    totalCents,
    completedPaymentsCents,
    completedRefundsCents,
  });

  const nextOrderStatus =
    coverage.paymentStatus === 'PAID' && !['CANCELLED', 'COMPLETED'].includes(order.status)
      ? 'COMPLETED'
      : order.status;

  await tx.order.update({
    where: { id: orderId },
    data: {
      paymentStatus: coverage.paymentStatus,
      status: nextOrderStatus,
    },
  });

  if (nextOrderStatus === 'COMPLETED' && order.status !== 'COMPLETED') {
    await tx.orderStatusHistory.create({
      data: {
        orderId,
        fromStatus: order.status,
        toStatus: 'COMPLETED',
        reason: 'Order fully paid via POS',
      },
    });
    await deductStockForOrderInTx(tx, { orderId, targetStatus: 'COMPLETED' });
  }

  // Free table to CLEANING once dine-in order is fully paid and no other open orders exist
  if (nextOrderStatus === 'COMPLETED' && order.tableId) {
    const otherOpen = await tx.order.count({
      where: {
        tableId: order.tableId,
        id: { not: orderId },
        status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED'] },
      },
    });
    if (otherOpen === 0) {
      await tx.restaurantTable.update({
        where: { id: order.tableId },
        data: { status: 'CLEANING' },
      });
    }
  }

  return coverage;
}

async function applyBillAdjustment({ orderId, data, actorId, canOverride, req }) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { items: { where: { status: { not: 'CANCELLED' } } } },
  });
  if (!order) throw new ApiError(404, 'Order not found');
  if (order.paymentStatus === 'PAID' || order.status === 'CANCELLED') {
    throw new ApiError(400, 'Cannot modify bill on a paid or cancelled order');
  }

  const settings = await prisma.systemSetting.findFirst();
  const subtotalCents = order.items.reduce((sum, it) => sum + toCents(it.lineTotal), 0);

  let discountId = null;
  let discountCents = 0;

  if (data.discountId || data.discountCode) {
    const disc = await prisma.discount.findFirst({
      where: {
        isActive: true,
        deletedAt: null,
        ...(data.discountId ? { id: data.discountId } : { code: data.discountCode }),
      },
    });
    if (!disc) throw new ApiError(400, 'Selected discount is invalid or inactive');

    const minCents = toCents(disc.minOrderAmount);
    if (subtotalCents < minCents) {
      throw new ApiError(
        400,
        `Minimum order subtotal of Rs. ${centsToDecimalString(minCents)} is required for ${disc.code}`
      );
    }

    discountId = disc.id;
    discountCents =
      disc.type === 'PERCENTAGE'
        ? mulPercentCents(subtotalCents, disc.value)
        : toCents(disc.value);

    if (disc.maxDiscount) {
      discountCents = Math.min(discountCents, toCents(disc.maxDiscount));
    }
  } else if (data.customDiscountType && Number(data.customDiscountValue) > 0) {
    if (!canOverride && data.customDiscountType === 'PERCENTAGE' && Number(data.customDiscountValue) > 15) {
      throw new ApiError(403, 'Discounts above 15% require manager/owner approval (pos.approve)');
    }
    discountCents =
      data.customDiscountType === 'PERCENTAGE'
        ? mulPercentCents(subtotalCents, data.customDiscountValue)
        : toCents(data.customDiscountValue);
  }

  const taxRate =
    data.taxRate !== undefined ? data.taxRate : settings ? Number(settings.taxRate) : 18;
  const serviceChargeRate =
    data.serviceChargeRate !== undefined
      ? data.serviceChargeRate
      : settings
      ? Number(settings.serviceChargeRate)
      : 10;

  const bill = calculateBillCents({
    subtotalCents,
    discountCents,
    taxRate,
    serviceChargeRate,
    orderType: order.orderType,
  });

  await prisma.$transaction(async (tx) => {
    await tx.order.update({
      where: { id: orderId },
      data: {
        discountId,
        subtotal: centsToDecimalString(bill.subtotalCents),
        discountAmount: centsToDecimalString(bill.discountCents),
        serviceCharge: centsToDecimalString(bill.serviceChargeCents),
        taxAmount: centsToDecimalString(bill.taxCents),
        totalAmount: centsToDecimalString(bill.totalCents),
      },
    });
    await recalculateOrderCoverageInTx(tx, orderId);
  });

  await recordAuditLog({
    userId: actorId,
    action: 'APPLY_BILL_ADJUSTMENT',
    module: 'POS',
    entityType: 'Order',
    entityId: orderId,
    newValues: {
      discountAmount: centsToNumber(bill.discountCents),
      serviceCharge: centsToNumber(bill.serviceChargeCents),
      taxAmount: centsToNumber(bill.taxCents),
      totalAmount: centsToNumber(bill.totalCents),
    },
    req,
  });

  return getReceiptData(orderId);
}

async function recordPayments({ orderId, payments, actorId, req }) {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: { payments: { include: { refunds: true } } },
  });
  if (!order) throw new ApiError(404, 'Order not found');
  if (order.status === 'CANCELLED') throw new ApiError(400, 'Cannot collect payment for a cancelled order');

  // Idempotency check across all submitted payment legs
  const clientIds = payments.map((p) => p.clientPaymentId).filter(Boolean);
  if (clientIds.length > 0) {
    const existingDup = await prisma.payment.findFirst({
      where: { clientPaymentId: { in: clientIds } },
    });
    if (existingDup) {
      return getReceiptData(orderId);
    }
  }

  const result = await prisma.$transaction(async (tx) => {
    const openSession = await tx.cashSession.findFirst({
      where: { status: 'OPEN' },
      orderBy: { openedAt: 'desc' },
    });

    const createdPayments = [];
    let addedCashCents = 0;

    for (const leg of payments) {
      const amountCents = toCents(leg.amount);
      if (amountCents <= 0) throw new ApiError(400, 'Payment amount must be greater than 0');

      let tenderedCents = leg.amountTendered !== null && leg.amountTendered !== undefined
        ? toCents(leg.amountTendered)
        : amountCents;
      let changeCents = 0;

      if (leg.method === 'CASH') {
        if (tenderedCents < amountCents) {
          throw new ApiError(400, 'Cash tendered cannot be less than payment amount');
        }
        changeCents = tenderedCents - amountCents;
        addedCashCents += amountCents;
      }

      const p = await tx.payment.create({
        data: {
          orderId,
          cashSessionId: leg.method === 'CASH' && openSession ? openSession.id : null,
          receiptNumber: generateReceiptNumber(),
          clientPaymentId: leg.clientPaymentId || null,
          method: leg.method,
          methodLabel: leg.methodLabel || null,
          amount: centsToDecimalString(amountCents),
          amountTendered: leg.method === 'CASH' ? centsToDecimalString(tenderedCents) : null,
          changeGiven: leg.method === 'CASH' ? centsToDecimalString(changeCents) : null,
          referenceNumber: leg.referenceNumber || null,
          status: 'COMPLETED',
          processedById: actorId,
        },
      });
      createdPayments.push(p);
    }

    if (openSession && addedCashCents > 0) {
      const nextExpected = toCents(openSession.expectedCash) + addedCashCents;
      await tx.cashSession.update({
        where: { id: openSession.id },
        data: { expectedCash: centsToDecimalString(nextExpected) },
      });
    }

    const coverage = await recalculateOrderCoverageInTx(tx, orderId);
    return { createdPayments, coverage };
  });

  await recordAuditLog({
    userId: actorId,
    action: 'COLLECT_PAYMENT',
    module: 'POS',
    entityType: 'Order',
    entityId: orderId,
    newValues: {
      paymentCount: result.createdPayments.length,
      receiptNumbers: result.createdPayments.map((p) => p.receiptNumber),
      paymentStatus: result.coverage.paymentStatus,
    },
    req,
  });

  emitToRoom('staff:all', 'payment:completed', {
    orderId,
    paymentStatus: result.coverage.paymentStatus,
  });
  emitToRoom('staff:all', 'tables:refresh', { orderId });

  return getReceiptData(orderId);
}

async function getReceiptData(orderId) {
  const [order, settings] = await Promise.all([
    prisma.order.findUnique({
      where: { id: orderId },
      include: {
        table: { select: { tableNumber: true, section: { select: { name: true } } } },
        waiter: { select: { email: true, employee: { select: { fullName: true } } } },
        discount: { select: { code: true, name: true } },
        items: {
          where: { status: { not: 'CANCELLED' } },
          orderBy: { id: 'asc' },
          include: { modifiers: true },
        },
        payments: {
          orderBy: { paidAt: 'asc' },
          include: {
            processedBy: { select: { email: true, employee: { select: { fullName: true } } } },
            refunds: true,
          },
        },
      },
    }),
    prisma.systemSetting.findFirst(),
  ]);

  if (!order) throw new ApiError(404, 'Order not found');

  const totalCents = toCents(order.totalAmount);
  let completedPaymentsCents = 0;
  let completedRefundsCents = 0;
  for (const p of order.payments) {
    if (p.status === 'COMPLETED' || p.status === 'REFUNDED') {
      completedPaymentsCents += toCents(p.amount);
    }
    for (const r of p.refunds || []) {
      if (r.status === 'COMPLETED') completedRefundsCents += toCents(r.amount);
    }
  }
  const coverage = computePaymentCoverage({ totalCents, completedPaymentsCents, completedRefundsCents });

  return {
    restaurant: settings
      ? {
          name: settings.name,
          tagline: settings.tagline,
          address: settings.address,
          phone: settings.phone,
          email: settings.email,
          currencyCode: settings.currencyCode,
          currencySymbol: settings.currencySymbol,
          receiptFooter: settings.receiptFooter,
        }
      : { name: 'Ceylon Spice Kitchen & Grill', currencyCode: 'LKR', currencySymbol: 'Rs.' },
    order: {
      id: order.id,
      orderNumber: order.orderNumber,
      orderType: order.orderType,
      tableNumber: order.table?.tableNumber || null,
      sectionName: order.table?.section?.name || null,
      waiterName: order.waiter?.employee?.fullName || order.waiter?.email || 'Staff',
      status: order.status,
      paymentStatus: coverage.paymentStatus,
      discountCode: order.discount?.code || null,
      subtotal: Number(order.subtotal),
      discountAmount: Number(order.discountAmount),
      serviceCharge: Number(order.serviceCharge),
      taxAmount: Number(order.taxAmount),
      totalAmount: Number(order.totalAmount),
      netPaid: centsToNumber(coverage.netPaidCents),
      balanceDue: centsToNumber(coverage.balanceDueCents),
      createdAt: order.createdAt,
      items: order.items.map((i) => ({
        id: i.id,
        name: i.itemNameSnapshot,
        variantName: i.variantNameSnapshot,
        quantity: i.quantity,
        unitPrice: Number(i.unitPrice),
        lineTotal: Number(i.lineTotal),
        modifiers: i.modifiers.map((m) => m.modifierNameSnapshot),
      })),
      payments: order.payments.map((p) => ({
        id: p.id,
        receiptNumber: p.receiptNumber,
        method: p.method,
        methodLabel: p.methodLabel || p.method.replace(/_/g, ' '),
        amount: Number(p.amount),
        amountTendered: p.amountTendered ? Number(p.amountTendered) : null,
        changeGiven: p.changeGiven ? Number(p.changeGiven) : null,
        referenceNumber: p.referenceNumber,
        status: p.status,
        cashierName: p.processedBy?.employee?.fullName || p.processedBy?.email || 'Cashier',
        paidAt: p.paidAt,
      })),
    },
  };
}

async function listPayments({ search = '', method = '', status = '', page = 1, limit = 30 }) {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(100, Math.max(1, Number(limit) || 30));
  const skip = (pageNum - 1) * limitNum;

  const where = {
    ...(method ? { method } : {}),
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { receiptNumber: { contains: search } },
            { referenceNumber: { contains: search } },
            { order: { orderNumber: { contains: search } } },
          ],
        }
      : {}),
  };

  const [total, rows] = await prisma.$transaction([
    prisma.payment.count({ where }),
    prisma.payment.findMany({
      where,
      skip,
      take: limitNum,
      orderBy: { paidAt: 'desc' },
      include: {
        order: { select: { id: true, orderNumber: true, orderType: true, table: { select: { tableNumber: true } } } },
        processedBy: { select: { email: true, employee: { select: { fullName: true } } } },
        refunds: true,
      },
    }),
  ]);

  return {
    items: rows.map((p) => {
      const refundedCents = (p.refunds || [])
        .filter((r) => r.status === 'COMPLETED' || r.status === 'PENDING')
        .reduce((s, r) => s + toCents(r.amount), 0);
      const refundableCents = Math.max(0, toCents(p.amount) - refundedCents);
      return {
        id: p.id,
        orderId: p.orderId,
        orderNumber: p.order?.orderNumber,
        tableNumber: p.order?.table?.tableNumber || null,
        receiptNumber: p.receiptNumber,
        method: p.method,
        methodLabel: p.methodLabel || p.method.replace(/_/g, ' '),
        amount: Number(p.amount),
        refundableAmount: centsToNumber(refundableCents),
        referenceNumber: p.referenceNumber,
        status: p.status,
        cashierName: p.processedBy?.employee?.fullName || p.processedBy?.email || 'Cashier',
        paidAt: p.paidAt,
      };
    }),
    meta: { total, page: pageNum, limit: limitNum, totalPages: Math.ceil(total / limitNum) },
  };
}

async function listRefunds() {
  const rows = await prisma.refund.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    include: {
      payment: {
        select: {
          receiptNumber: true,
          method: true,
          amount: true,
          order: { select: { orderNumber: true } },
        },
      },
      requestedBy: { select: { email: true, employee: { select: { fullName: true } } } },
      processedBy: { select: { email: true, employee: { select: { fullName: true } } } },
    },
  });

  return rows.map((r) => ({
    id: r.id,
    paymentId: r.paymentId,
    receiptNumber: r.payment?.receiptNumber,
    orderNumber: r.payment?.order?.orderNumber,
    paymentMethod: r.payment?.method,
    amount: Number(r.amount),
    reason: r.reason,
    status: r.status,
    requestedBy: r.requestedBy?.employee?.fullName || r.requestedBy?.email || 'Staff',
    approvedBy: r.processedBy?.employee?.fullName || r.processedBy?.email || null,
    createdAt: r.createdAt,
    reviewedAt: r.reviewedAt,
  }));
}

async function requestRefund({ paymentId, amount, reason, actorId, req }) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { refunds: true },
  });
  if (!payment) throw new ApiError(404, 'Payment record not found');
  if (payment.status !== 'COMPLETED') {
    throw new ApiError(400, 'Only completed payments can be refunded');
  }

  const reqCents = toCents(amount);
  const alreadyCommittedCents = payment.refunds
    .filter((r) => ['PENDING', 'APPROVED', 'COMPLETED'].includes(r.status))
    .reduce((sum, r) => sum + toCents(r.amount), 0);

  if (reqCents > toCents(payment.amount) - alreadyCommittedCents) {
    throw new ApiError(400, 'Refund amount exceeds remaining refundable balance on this payment');
  }

  const refund = await prisma.refund.create({
    data: {
      paymentId,
      amount: centsToDecimalString(reqCents),
      reason,
      status: 'PENDING',
      requestedById: actorId,
    },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'REQUEST_REFUND',
    module: 'POS',
    entityType: 'Refund',
    entityId: refund.id,
    newValues: { paymentId, amount: centsToNumber(reqCents), reason },
    req,
  });

  return refund;
}

async function reviewRefund({ refundId, decision, actorId, req }) {
  const refund = await prisma.refund.findUnique({
    where: { id: refundId },
    include: { payment: true },
  });
  if (!refund) throw new ApiError(404, 'Refund request not found');
  if (refund.status !== 'PENDING') {
    throw new ApiError(400, `Refund request is already ${refund.status}`);
  }

  const nextStatus = decision === 'APPROVE' ? 'COMPLETED' : 'REJECTED';

  await prisma.$transaction(async (tx) => {
    await tx.refund.update({
      where: { id: refundId },
      data: {
        status: nextStatus,
        processedById: actorId,
        reviewedAt: new Date(),
        ...(nextStatus === 'COMPLETED' ? { refundedAt: new Date() } : {}),
      },
    });

    if (nextStatus === 'COMPLETED') {
      // Deduct from open cash session expectedCash if cash refund
      if (refund.payment.method === 'CASH' && refund.payment.cashSessionId) {
        const session = await tx.cashSession.findUnique({
          where: { id: refund.payment.cashSessionId },
        });
        if (session && session.status === 'OPEN') {
          const nextExp = Math.max(0, toCents(session.expectedCash) - toCents(refund.amount));
          await tx.cashSession.update({
            where: { id: session.id },
            data: { expectedCash: centsToDecimalString(nextExp) },
          });
        }
      }

      const completedRefunds = await tx.refund.findMany({
        where: { paymentId: refund.paymentId, status: 'COMPLETED' },
      });
      const totalRefundedCents = completedRefunds.reduce((s, r) => s + toCents(r.amount), 0);
      if (totalRefundedCents >= toCents(refund.payment.amount)) {
        await tx.payment.update({
          where: { id: refund.paymentId },
          data: { status: 'REFUNDED' },
        });
      }

      await recalculateOrderCoverageInTx(tx, refund.payment.orderId);
    }
  });

  await recordAuditLog({
    userId: actorId,
    action: decision === 'APPROVE' ? 'APPROVE_REFUND' : 'REJECT_REFUND',
    module: 'POS',
    entityType: 'Refund',
    entityId: refundId,
    newValues: { status: nextStatus, amount: Number(refund.amount) },
    req,
  });

  return { id: refundId, status: nextStatus };
}

async function listCashSessions() {
  const sessions = await prisma.cashSession.findMany({
    orderBy: { openedAt: 'desc' },
    take: 30,
    include: {
      openedBy: { select: { email: true, employee: { select: { fullName: true } } } },
      closedBy: { select: { email: true, employee: { select: { fullName: true } } } },
      _count: { select: { payments: true } },
    },
  });

  return sessions.map((s) => ({
    id: s.id,
    status: s.status,
    openingFloat: Number(s.openingFloat),
    expectedCash: Number(s.expectedCash),
    actualCash: s.actualCash !== null ? Number(s.actualCash) : null,
    variance: s.variance !== null ? Number(s.variance) : null,
    cashPaymentCount: s._count.payments,
    openedBy: s.openedBy?.employee?.fullName || s.openedBy?.email,
    closedBy: s.closedBy?.employee?.fullName || s.closedBy?.email || null,
    openedAt: s.openedAt,
    closedAt: s.closedAt,
    notes: s.notes,
  }));
}

async function openCashSession({ openingFloat, notes, actorId, req }) {
  const existingOpen = await prisma.cashSession.findFirst({ where: { status: 'OPEN' } });
  if (existingOpen) {
    throw new ApiError(400, `Cash session #${existingOpen.id} is already open. Close it before opening a new one.`);
  }

  const branch = await prisma.branch.findFirst({ where: { isDefault: true, deletedAt: null } });
  const floatCents = toCents(openingFloat);

  const session = await prisma.cashSession.create({
    data: {
      branchId: branch?.id || null,
      openedById: actorId,
      openingFloat: centsToDecimalString(floatCents),
      expectedCash: centsToDecimalString(floatCents),
      status: 'OPEN',
      notes: notes || null,
    },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'OPEN_CASH_SESSION',
    module: 'POS',
    entityType: 'CashSession',
    entityId: session.id,
    newValues: { openingFloat: centsToNumber(floatCents) },
    req,
  });

  return session;
}

async function closeCashSession({ sessionId, actualCash, notes, actorId, req }) {
  const session = await prisma.cashSession.findUnique({ where: { id: sessionId } });
  if (!session) throw new ApiError(404, 'Cash session not found');
  if (session.status === 'CLOSED') throw new ApiError(400, 'Cash session is already closed');

  const actualCents = toCents(actualCash);
  const expectedCents = toCents(session.expectedCash);
  const varianceCents = actualCents - expectedCents;

  const updated = await prisma.cashSession.update({
    where: { id: sessionId },
    data: {
      status: 'CLOSED',
      closedById: actorId,
      closedAt: new Date(),
      actualCash: centsToDecimalString(actualCents),
      variance: centsToDecimalString(varianceCents),
      notes: notes || session.notes,
    },
  });

  await recordAuditLog({
    userId: actorId,
    action: 'CLOSE_CASH_SESSION',
    module: 'POS',
    entityType: 'CashSession',
    entityId: sessionId,
    newValues: {
      expectedCash: centsToNumber(expectedCents),
      actualCash: centsToNumber(actualCents),
      variance: centsToNumber(varianceCents),
    },
    req,
  });

  return {
    id: updated.id,
    status: updated.status,
    expectedCash: centsToNumber(expectedCents),
    actualCash: centsToNumber(actualCents),
    variance: centsToNumber(varianceCents),
  };
}

module.exports = {
  getPosConfig,
  applyBillAdjustment,
  recordPayments,
  getReceiptData,
  listPayments,
  listRefunds,
  requestRefund,
  reviewRefund,
  listCashSessions,
  openCashSession,
  closeCashSession,
};
