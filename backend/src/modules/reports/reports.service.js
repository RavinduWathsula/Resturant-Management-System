const prisma = require('../../config/prisma');
const ApiError = require('../../utils/ApiError');
const { toCents, centsToNumber } = require('../../utils/money');
const {
  toColomboDateKey,
  getPeriodDateRange,
  calculateAverageOrderValue,
  calculateInventoryValuation,
  calculateFoodCostFromItems,
  calculateProfitAndLoss,
} = require('./reports.calculator');

const FINANCIAL_REPORT_TYPES = new Set(['sales', 'payments', 'refunds', 'expenses', 'profit-loss']);
const ALL_REPORT_TYPES = new Set([
  'sales',
  'orders',
  'payments',
  'refunds',
  'food-sales',
  'attendance',
  'inventory',
  'stock-movements',
  'purchases',
  'expenses',
  'wastage',
  'profit-loss',
]);

function isFinancialReport(type) {
  return FINANCIAL_REPORT_TYPES.has(type);
}

function paginateAndSort(rows, { search, sortBy, sortDir = 'desc', page = 1, limit = 25, searchFields = [] }) {
  let filtered = rows;
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    filtered = rows.filter((row) =>
      searchFields.some((f) => String(row[f] ?? '').toLowerCase().includes(q))
    );
  }

  if (sortBy) {
    const dir = sortDir === 'asc' ? 1 : -1;
    filtered = [...filtered].sort((a, b) => {
      const av = a[sortBy];
      const bv = b[sortBy];
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * dir;
      return String(av ?? '').localeCompare(String(bv ?? '')) * dir;
    });
  }

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 25));
  const total = filtered.length;
  const startIdx = (safePage - 1) * safeLimit;
  const items = filtered.slice(startIdx, startIdx + safeLimit);

  return {
    items,
    allRows: filtered,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

async function computeFinancialSnapshot(start, end) {
  const [orders, refunds, expenses, wastages] = await Promise.all([
    prisma.order.findMany({
      where: {
        deletedAt: null,
        status: { not: 'CANCELLED' },
        createdAt: { gte: start, lte: end },
      },
      include: {
        items: {
          where: { status: { not: 'CANCELLED' } },
          include: {
            menuItem: {
              select: {
                id: true,
                name: true,
                category: { select: { name: true } },
                recipe: { select: { estimatedCost: true } },
              },
            },
          },
        },
      },
    }),
    prisma.refund.findMany({
      where: {
        status: { in: ['APPROVED', 'COMPLETED'] },
        createdAt: { gte: start, lte: end },
      },
      select: { amount: true },
    }),
    prisma.expense.findMany({
      where: {
        deletedAt: null,
        status: 'APPROVED',
        expenseDate: { gte: start, lte: end },
      },
      include: { category: { select: { name: true } } },
    }),
    prisma.wastage.findMany({
      where: { createdAt: { gte: start, lte: end } },
      select: { costImpact: true },
    }),
  ]);

  let grossSalesCents = 0;
  let discountsCents = 0;
  let taxCollectedCents = 0;
  let serviceChargeCents = 0;
  const flatItems = [];

  for (const ord of orders) {
    grossSalesCents += toCents(ord.subtotal);
    discountsCents += toCents(ord.discountAmount);
    taxCollectedCents += toCents(ord.taxAmount);
    serviceChargeCents += toCents(ord.serviceCharge);
    for (const item of ord.items) {
      flatItems.push({
        quantity: item.quantity,
        recipeEstimatedCost: item.menuItem?.recipe?.estimatedCost || 0,
      });
    }
  }

  const refundsCents = refunds.reduce((sum, r) => sum + toCents(r.amount), 0);
  const operatingExpensesCents = expenses.reduce((sum, e) => sum + toCents(e.amount), 0);
  const wastageCostCents = wastages.reduce((sum, w) => sum + toCents(w.costImpact), 0);
  const { totalFoodCostCents } = calculateFoodCostFromItems(flatItems);

  const pnl = calculateProfitAndLoss({
    grossSalesCents,
    discountsCents,
    refundsCents,
    taxCollectedCents,
    serviceChargeCents,
    foodCostCents: totalFoodCostCents,
    wastageCostCents,
    operatingExpensesCents,
  });

  return { orders, expenses, pnl };
}

async function getAnalyticsDashboard(query = {}) {
  const now = new Date();
  const dailyRange = getPeriodDateRange({ period: 'daily', now });
  const weeklyRange = getPeriodDateRange({ period: 'weekly', now });
  const monthlyRange = getPeriodDateRange({ period: 'monthly', now });
  const yearlyRange = getPeriodDateRange({ period: 'yearly', now });
  const activeRange = getPeriodDateRange({
    period: query.period || 'monthly',
    from: query.from,
    to: query.to,
    now,
  });

  const [
    dailyOrders,
    weeklyOrders,
    monthlyOrders,
    yearlyOrders,
    activeSnapshot,
    payments,
    stocks,
    allMenuItems,
  ] = await Promise.all([
    prisma.order.findMany({
      where: { deletedAt: null, status: { not: 'CANCELLED' }, createdAt: { gte: dailyRange.start, lte: dailyRange.end } },
      select: { totalAmount: true },
    }),
    prisma.order.findMany({
      where: { deletedAt: null, status: { not: 'CANCELLED' }, createdAt: { gte: weeklyRange.start, lte: weeklyRange.end } },
      select: { totalAmount: true },
    }),
    prisma.order.findMany({
      where: { deletedAt: null, status: { not: 'CANCELLED' }, createdAt: { gte: monthlyRange.start, lte: monthlyRange.end } },
      select: { totalAmount: true },
    }),
    prisma.order.findMany({
      where: { deletedAt: null, status: { not: 'CANCELLED' }, createdAt: { gte: yearlyRange.start, lte: yearlyRange.end } },
      select: { totalAmount: true },
    }),
    computeFinancialSnapshot(activeRange.start, activeRange.end),
    prisma.payment.findMany({
      where: { status: 'COMPLETED', paidAt: { gte: activeRange.start, lte: activeRange.end } },
      select: { method: true, amount: true },
    }),
    prisma.stock.findMany({
      include: { ingredient: { select: { unitCost: true, deletedAt: true } } },
    }),
    prisma.menuItem.findMany({
      where: { deletedAt: null, isAvailable: true },
      select: { id: true, name: true, category: { select: { name: true } } },
    }),
  ]);

  const sumOrderTotalCents = (list) => list.reduce((s, o) => s + toCents(o.totalAmount), 0);

  const activeTotalRevenueCents = sumOrderTotalCents(activeSnapshot.orders);
  const totalOrders = activeSnapshot.orders.length;
  const averageOrderValue = calculateAverageOrderValue(activeTotalRevenueCents, totalOrders);

  // Item & category performance + revenue trend
  const itemPerfMap = new Map();
  for (const m of allMenuItems) {
    itemPerfMap.set(m.id, {
      menuItemId: m.id,
      name: m.name,
      category: m.category?.name || 'Uncategorized',
      quantitySold: 0,
      revenueCents: 0,
      foodCostCents: 0,
    });
  }

  const categoryPerfMap = new Map();
  const trendMap = new Map();

  for (const ord of activeSnapshot.orders) {
    const dayKey = toColomboDateKey(ord.createdAt);
    const prevTrend = trendMap.get(dayKey) || { date: dayKey, revenueCents: 0, orders: 0 };
    prevTrend.revenueCents += toCents(ord.totalAmount);
    prevTrend.orders += 1;
    trendMap.set(dayKey, prevTrend);

    for (const item of ord.items) {
      const catName = item.menuItem?.category?.name || 'Uncategorized';
      const revCents = toCents(item.lineTotal);
      const costCents = Math.round(item.quantity * toCents(item.menuItem?.recipe?.estimatedCost || 0));

      const entry = itemPerfMap.get(item.menuItemId) || {
        menuItemId: item.menuItemId,
        name: item.itemName,
        category: catName,
        quantitySold: 0,
        revenueCents: 0,
        foodCostCents: 0,
      };
      entry.quantitySold += item.quantity;
      entry.revenueCents += revCents;
      entry.foodCostCents += costCents;
      itemPerfMap.set(item.menuItemId, entry);

      const catEntry = categoryPerfMap.get(catName) || { category: catName, quantitySold: 0, revenueCents: 0 };
      catEntry.quantitySold += item.quantity;
      catEntry.revenueCents += revCents;
      categoryPerfMap.set(catName, catEntry);
    }
  }

  const itemPerfList = Array.from(itemPerfMap.values()).map((it) => ({
    ...it,
    revenue: centsToNumber(it.revenueCents),
    foodCost: centsToNumber(it.foodCostCents),
    grossProfit: centsToNumber(it.revenueCents - it.foodCostCents),
  }));

  const bestSellingItems = [...itemPerfList]
    .filter((i) => i.quantitySold > 0)
    .sort((a, b) => b.revenueCents - a.revenueCents || b.quantitySold - a.quantitySold)
    .slice(0, 8);

  const leastSellingItems = [...itemPerfList]
    .sort((a, b) => a.quantitySold - b.quantitySold || a.revenueCents - b.revenueCents)
    .slice(0, 8);

  const foodCategoryPerformance = Array.from(categoryPerfMap.values())
    .map((c) => ({
      category: c.category,
      quantitySold: c.quantitySold,
      revenue: centsToNumber(c.revenueCents),
    }))
    .sort((a, b) => b.revenue - a.revenue);

  // Payment method distribution
  const payMethodMap = new Map();
  for (const p of payments) {
    const prev = payMethodMap.get(p.method) || { method: p.method, count: 0, amountCents: 0 };
    prev.count += 1;
    prev.amountCents += toCents(p.amount);
    payMethodMap.set(p.method, prev);
  }
  const paymentMethodDistribution = Array.from(payMethodMap.values()).map((m) => ({
    method: m.method,
    count: m.count,
    amount: centsToNumber(m.amountCents),
  }));

  // Expense analysis by category
  const expenseCatMap = new Map();
  for (const exp of activeSnapshot.expenses) {
    const name = exp.category?.name || 'Other expenses';
    const prev = expenseCatMap.get(name) || { category: name, count: 0, amountCents: 0 };
    prev.count += 1;
    prev.amountCents += toCents(exp.amount);
    expenseCatMap.set(name, prev);
  }
  const expenseAnalysis = Array.from(expenseCatMap.values())
    .map((e) => ({
      category: e.category,
      count: e.count,
      amount: centsToNumber(e.amountCents),
    }))
    .sort((a, b) => b.amount - a.amount);

  // Inventory valuation
  const validStocks = stocks
    .filter((s) => s.ingredient && !s.ingredient.deletedAt)
    .map((s) => ({ quantity: Number(s.quantity), unitCost: s.ingredient.unitCost }));
  const inventoryValuation = calculateInventoryValuation(validStocks);

  const revenueTrend = Array.from(trendMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => ({
      date: t.date,
      revenue: centsToNumber(t.revenueCents),
      orders: t.orders,
    }));

  return {
    range: { from: activeRange.fromDate, to: activeRange.toDate, period: query.period || 'monthly' },
    kpis: {
      dailyRevenue: centsToNumber(sumOrderTotalCents(dailyOrders)),
      weeklyRevenue: centsToNumber(sumOrderTotalCents(weeklyOrders)),
      monthlyRevenue: centsToNumber(sumOrderTotalCents(monthlyOrders)),
      yearlyRevenue: centsToNumber(sumOrderTotalCents(yearlyOrders)),
      totalOrders,
      averageOrderValue,
      inventoryValuation: inventoryValuation.totalAmount,
      foodCost: activeSnapshot.pnl.foodCost,
      foodCostPercent: activeSnapshot.pnl.foodCostPercent,
      netRevenue: activeSnapshot.pnl.netRevenue,
      estimatedGrossProfit: activeSnapshot.pnl.estimatedGrossProfit,
      grossMarginPercent: activeSnapshot.pnl.grossMarginPercent,
      operatingExpenses: activeSnapshot.pnl.operatingExpenses,
      estimatedOperatingProfit: activeSnapshot.pnl.estimatedOperatingProfit,
      operatingMarginPercent: activeSnapshot.pnl.operatingMarginPercent,
    },
    pnl: activeSnapshot.pnl,
    revenueTrend,
    bestSellingItems,
    leastSellingItems,
    foodCategoryPerformance,
    paymentMethodDistribution,
    expenseAnalysis,
  };
}

async function generateReport(type, query = {}) {
  if (!ALL_REPORT_TYPES.has(type)) {
    throw new ApiError(400, `Unknown report type: ${type}`);
  }

  const range = getPeriodDateRange({
    period: query.period || 'monthly',
    from: query.from,
    to: query.to,
  });

  let columns = [];
  let rows = [];
  let summary = {};
  let title = '';

  switch (type) {
    case 'sales': {
      title = 'Sales Report';
      columns = [
        { key: 'date', label: 'Date' },
        { key: 'ordersCount', label: 'Orders' },
        { key: 'grossSales', label: 'Gross Sales (LKR)' },
        { key: 'discounts', label: 'Discounts (LKR)' },
        { key: 'serviceCharge', label: 'Service Charge (LKR)' },
        { key: 'tax', label: 'Tax (LKR)' },
        { key: 'netTotal', label: 'Total Sales (LKR)' },
      ];
      const orders = await prisma.order.findMany({
        where: { deletedAt: null, status: { not: 'CANCELLED' }, createdAt: { gte: range.start, lte: range.end } },
        orderBy: { createdAt: 'desc' },
      });
      const dayMap = new Map();
      let grandTotalCents = 0;
      for (const o of orders) {
        const key = toColomboDateKey(o.createdAt);
        const cur = dayMap.get(key) || {
          date: key,
          ordersCount: 0,
          grossCents: 0,
          discountCents: 0,
          serviceCents: 0,
          taxCents: 0,
          totalCents: 0,
        };
        cur.ordersCount += 1;
        cur.grossCents += toCents(o.subtotal);
        cur.discountCents += toCents(o.discountAmount);
        cur.serviceCents += toCents(o.serviceCharge);
        cur.taxCents += toCents(o.taxAmount);
        cur.totalCents += toCents(o.totalAmount);
        grandTotalCents += toCents(o.totalAmount);
        dayMap.set(key, cur);
      }
      rows = Array.from(dayMap.values()).map((d) => ({
        date: d.date,
        ordersCount: d.ordersCount,
        grossSales: centsToNumber(d.grossCents),
        discounts: centsToNumber(d.discountCents),
        serviceCharge: centsToNumber(d.serviceCents),
        tax: centsToNumber(d.taxCents),
        netTotal: centsToNumber(d.totalCents),
      }));
      summary = {
        totalOrders: orders.length,
        totalSales: centsToNumber(grandTotalCents),
        averageOrderValue: calculateAverageOrderValue(grandTotalCents, orders.length),
      };
      break;
    }

    case 'orders': {
      title = 'Order Report';
      columns = [
        { key: 'orderNumber', label: 'Order #' },
        { key: 'date', label: 'Date' },
        { key: 'orderType', label: 'Type' },
        { key: 'table', label: 'Table' },
        { key: 'waiter', label: 'Waiter' },
        { key: 'status', label: 'Status' },
        { key: 'paymentStatus', label: 'Payment' },
        { key: 'totalAmount', label: 'Total (LKR)' },
      ];
      const orders = await prisma.order.findMany({
        where: { deletedAt: null, createdAt: { gte: range.start, lte: range.end } },
        include: {
          table: { select: { tableNumber: true } },
          waiter: { select: { email: true, employee: { select: { fullName: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      });
      rows = orders.map((o) => ({
        orderNumber: o.orderNumber,
        date: toColomboDateKey(o.createdAt),
        orderType: o.orderType,
        table: o.table?.tableNumber || '-',
        waiter: o.waiter?.employee?.fullName || o.waiter?.email || '-',
        status: o.status,
        paymentStatus: o.paymentStatus,
        totalAmount: Number(o.totalAmount),
      }));
      summary = {
        totalOrders: orders.length,
        completedOrders: orders.filter((o) => o.status === 'COMPLETED').length,
        cancelledOrders: orders.filter((o) => o.status === 'CANCELLED').length,
      };
      break;
    }

    case 'payments': {
      title = 'Payment Report';
      columns = [
        { key: 'receiptNumber', label: 'Receipt #' },
        { key: 'orderNumber', label: 'Order #' },
        { key: 'date', label: 'Date' },
        { key: 'method', label: 'Method' },
        { key: 'cashier', label: 'Cashier' },
        { key: 'status', label: 'Status' },
        { key: 'amount', label: 'Amount (LKR)' },
      ];
      const payments = await prisma.payment.findMany({
        where: { paidAt: { gte: range.start, lte: range.end } },
        include: {
          order: { select: { orderNumber: true } },
          processedBy: { select: { email: true, employee: { select: { fullName: true } } } },
        },
        orderBy: { paidAt: 'desc' },
      });
      let completedCents = 0;
      rows = payments.map((p) => {
        if (p.status === 'COMPLETED') completedCents += toCents(p.amount);
        return {
          receiptNumber: p.receiptNumber,
          orderNumber: p.order?.orderNumber || '-',
          date: toColomboDateKey(p.paidAt),
          method: p.method,
          cashier: p.processedBy?.employee?.fullName || p.processedBy?.email || '-',
          status: p.status,
          amount: Number(p.amount),
        };
      });
      summary = { totalTransactions: payments.length, totalCollected: centsToNumber(completedCents) };
      break;
    }

    case 'refunds': {
      title = 'Refund Report';
      columns = [
        { key: 'receiptNumber', label: 'Receipt #' },
        { key: 'orderNumber', label: 'Order #' },
        { key: 'date', label: 'Date' },
        { key: 'reason', label: 'Reason' },
        { key: 'status', label: 'Status' },
        { key: 'processedBy', label: 'Reviewed By' },
        { key: 'amount', label: 'Refund (LKR)' },
      ];
      const refunds = await prisma.refund.findMany({
        where: { createdAt: { gte: range.start, lte: range.end } },
        include: {
          payment: { select: { receiptNumber: true, order: { select: { orderNumber: true } } } },
          processedBy: { select: { email: true, employee: { select: { fullName: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      });
      let approvedCents = 0;
      rows = refunds.map((r) => {
        if (['APPROVED', 'COMPLETED'].includes(r.status)) approvedCents += toCents(r.amount);
        return {
          receiptNumber: r.payment?.receiptNumber || '-',
          orderNumber: r.payment?.order?.orderNumber || '-',
          date: toColomboDateKey(r.createdAt),
          reason: r.reason,
          status: r.status,
          processedBy: r.processedBy?.employee?.fullName || r.processedBy?.email || '-',
          amount: Number(r.amount),
        };
      });
      summary = { totalRequests: refunds.length, approvedRefundsTotal: centsToNumber(approvedCents) };
      break;
    }

    case 'food-sales': {
      title = 'Food Sales & Margin Report';
      columns = [
        { key: 'itemName', label: 'Menu Item' },
        { key: 'category', label: 'Category' },
        { key: 'quantitySold', label: 'Qty Sold' },
        { key: 'revenue', label: 'Revenue (LKR)' },
        { key: 'foodCost', label: 'Est. Food Cost (LKR)' },
        { key: 'grossProfit', label: 'Est. Profit (LKR)' },
        { key: 'marginPercent', label: 'Margin %' },
      ];
      const orderItems = await prisma.orderItem.findMany({
        where: {
          status: { not: 'CANCELLED' },
          order: { deletedAt: null, status: { not: 'CANCELLED' }, createdAt: { gte: range.start, lte: range.end } },
        },
        include: {
          menuItem: { select: { category: { select: { name: true } }, recipe: { select: { estimatedCost: true } } } },
        },
      });
      const map = new Map();
      for (const it of orderItems) {
        const cur = map.get(it.itemName) || {
          itemName: it.itemName,
          category: it.menuItem?.category?.name || 'Uncategorized',
          quantitySold: 0,
          revCents: 0,
          costCents: 0,
        };
        cur.quantitySold += it.quantity;
        cur.revCents += toCents(it.lineTotal);
        cur.costCents += Math.round(it.quantity * toCents(it.menuItem?.recipe?.estimatedCost || 0));
        map.set(it.itemName, cur);
      }
      rows = Array.from(map.values()).map((r) => {
        const profitCents = r.revCents - r.costCents;
        return {
          itemName: r.itemName,
          category: r.category,
          quantitySold: r.quantitySold,
          revenue: centsToNumber(r.revCents),
          foodCost: centsToNumber(r.costCents),
          grossProfit: centsToNumber(profitCents),
          marginPercent: r.revCents > 0 ? Number(((profitCents / r.revCents) * 100).toFixed(1)) : 0,
        };
      });
      summary = {
        distinctItemsSold: rows.length,
        totalUnitsSold: rows.reduce((s, r) => s + r.quantitySold, 0),
      };
      break;
    }

    case 'attendance': {
      title = 'Staff Attendance Report';
      columns = [
        { key: 'employeeCode', label: 'Emp ID' },
        { key: 'fullName', label: 'Employee' },
        { key: 'department', label: 'Department' },
        { key: 'date', label: 'Date' },
        { key: 'status', label: 'Status' },
        { key: 'workedHours', label: 'Worked Hrs' },
        { key: 'lateMinutes', label: 'Late (min)' },
        { key: 'overtimeMinutes', label: 'OT (min)' },
      ];
      const records = await prisma.attendance.findMany({
        where: { attendanceDate: { gte: range.start, lte: range.end } },
        include: { employee: { select: { employeeCode: true, fullName: true, department: { select: { name: true } } } } },
        orderBy: { attendanceDate: 'desc' },
      });
      rows = records.map((r) => ({
        employeeCode: r.employee?.employeeCode || '-',
        fullName: r.employee?.fullName || '-',
        department: r.employee?.department?.name || '-',
        date: r.attendanceDate.toISOString().slice(0, 10),
        status: r.status,
        workedHours: Number(((r.workedMinutes || 0) / 60).toFixed(2)),
        lateMinutes: r.lateMinutes || 0,
        overtimeMinutes: r.overtimeMinutes || 0,
      }));
      summary = {
        totalRecords: rows.length,
        lateCount: rows.filter((r) => r.lateMinutes > 0).length,
        totalOvertimeHours: Number((rows.reduce((s, r) => s + r.overtimeMinutes, 0) / 60).toFixed(2)),
      };
      break;
    }

    case 'inventory': {
      title = 'Inventory Valuation Report';
      columns = [
        { key: 'sku', label: 'SKU' },
        { key: 'name', label: 'Ingredient' },
        { key: 'category', label: 'Category' },
        { key: 'unit', label: 'Unit' },
        { key: 'currentStock', label: 'Current Stock' },
        { key: 'reorderLevel', label: 'Reorder Level' },
        { key: 'unitCost', label: 'Unit Cost (LKR)' },
        { key: 'valuation', label: 'Valuation (LKR)' },
      ];
      const ingredients = await prisma.ingredient.findMany({
        where: { deletedAt: null },
        include: { stocks: true },
        orderBy: { name: 'asc' },
      });
      let totalValCents = 0;
      rows = ingredients.map((ing) => {
        const qty = ing.stocks.reduce((s, st) => s + Number(st.quantity), 0);
        const valCents = Math.round(qty * toCents(ing.unitCost));
        totalValCents += valCents;
        return {
          sku: ing.sku || '-',
          name: ing.name,
          category: ing.category,
          unit: ing.unit,
          currentStock: Number(qty.toFixed(3)),
          reorderLevel: Number(ing.reorderLevel),
          unitCost: Number(ing.unitCost),
          valuation: centsToNumber(valCents),
        };
      });
      summary = {
        totalIngredients: rows.length,
        lowStockCount: rows.filter((r) => r.currentStock <= r.reorderLevel).length,
        totalValuation: centsToNumber(totalValCents),
      };
      break;
    }

    case 'stock-movements': {
      title = 'Stock Movement Report';
      columns = [
        { key: 'date', label: 'Date' },
        { key: 'ingredient', label: 'Ingredient' },
        { key: 'type', label: 'Movement Type' },
        { key: 'quantityChange', label: 'Qty Change' },
        { key: 'previousQty', label: 'Before' },
        { key: 'newQty', label: 'After' },
        { key: 'referenceType', label: 'Reference' },
        { key: 'actor', label: 'Recorded By' },
      ];
      const moves = await prisma.stockMovement.findMany({
        where: { createdAt: { gte: range.start, lte: range.end } },
        include: {
          ingredient: { select: { name: true, unit: true } },
          actor: { select: { email: true, employee: { select: { fullName: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      });
      rows = moves.map((m) => ({
        date: toColomboDateKey(m.createdAt),
        ingredient: `${m.ingredient?.name || '-'} (${m.ingredient?.unit || ''})`,
        type: m.type,
        quantityChange: Number(m.quantityChange),
        previousQty: Number(m.previousQty),
        newQty: Number(m.newQty),
        referenceType: m.referenceType || '-',
        actor: m.actor?.employee?.fullName || m.actor?.email || 'System',
      }));
      summary = { totalMovements: rows.length };
      break;
    }

    case 'purchases': {
      title = 'Purchase Order Report';
      columns = [
        { key: 'poNumber', label: 'PO #' },
        { key: 'supplier', label: 'Supplier' },
        { key: 'orderDate', label: 'Order Date' },
        { key: 'status', label: 'PO Status' },
        { key: 'paymentStatus', label: 'Payment Status' },
        { key: 'totalAmount', label: 'Total (LKR)' },
        { key: 'paidAmount', label: 'Paid (LKR)' },
      ];
      const pos = await prisma.purchaseOrder.findMany({
        where: { deletedAt: null, orderDate: { gte: range.start, lte: range.end } },
        include: { supplier: { select: { name: true } } },
        orderBy: { orderDate: 'desc' },
      });
      let totalCents = 0;
      let paidCents = 0;
      rows = pos.map((po) => {
        totalCents += toCents(po.totalAmount);
        paidCents += toCents(po.paidAmount);
        return {
          poNumber: po.poNumber,
          supplier: po.supplier?.name || '-',
          orderDate: po.orderDate.toISOString().slice(0, 10),
          status: po.status,
          paymentStatus: po.paymentStatus,
          totalAmount: Number(po.totalAmount),
          paidAmount: Number(po.paidAmount),
        };
      });
      summary = {
        totalPurchaseOrders: rows.length,
        totalOrdered: centsToNumber(totalCents),
        totalPaid: centsToNumber(paidCents),
        outstandingBalance: centsToNumber(Math.max(0, totalCents - paidCents)),
      };
      break;
    }

    case 'expenses': {
      title = 'Expense Report';
      columns = [
        { key: 'date', label: 'Date' },
        { key: 'category', label: 'Category' },
        { key: 'title', label: 'Title' },
        { key: 'paymentMethod', label: 'Method' },
        { key: 'status', label: 'Status' },
        { key: 'recordedBy', label: 'Recorded By' },
        { key: 'amount', label: 'Amount (LKR)' },
      ];
      const exps = await prisma.expense.findMany({
        where: { deletedAt: null, expenseDate: { gte: range.start, lte: range.end } },
        include: {
          category: { select: { name: true } },
          recordedBy: { select: { email: true, employee: { select: { fullName: true } } } },
        },
        orderBy: { expenseDate: 'desc' },
      });
      let approvedCents = 0;
      rows = exps.map((e) => {
        if (e.status === 'APPROVED') approvedCents += toCents(e.amount);
        return {
          date: e.expenseDate.toISOString().slice(0, 10),
          category: e.category?.name || '-',
          title: e.title,
          paymentMethod: e.paymentMethod,
          status: e.status,
          recordedBy: e.recordedBy?.employee?.fullName || e.recordedBy?.email || '-',
          amount: Number(e.amount),
        };
      });
      summary = { totalRecords: rows.length, approvedExpensesTotal: centsToNumber(approvedCents) };
      break;
    }

    case 'wastage': {
      title = 'Wastage Report';
      columns = [
        { key: 'date', label: 'Date' },
        { key: 'ingredient', label: 'Ingredient' },
        { key: 'quantity', label: 'Quantity' },
        { key: 'unit', label: 'Unit' },
        { key: 'reason', label: 'Reason' },
        { key: 'recordedBy', label: 'Recorded By' },
        { key: 'costImpact', label: 'Cost Impact (LKR)' },
      ];
      const wastages = await prisma.wastage.findMany({
        where: { createdAt: { gte: range.start, lte: range.end } },
        include: {
          ingredient: { select: { name: true, unit: true } },
          recordedBy: { select: { email: true, employee: { select: { fullName: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      });
      let costCents = 0;
      rows = wastages.map((w) => {
        costCents += toCents(w.costImpact);
        return {
          date: toColomboDateKey(w.createdAt),
          ingredient: w.ingredient?.name || '-',
          quantity: Number(w.quantity),
          unit: w.ingredient?.unit || '',
          reason: w.reason,
          recordedBy: w.recordedBy?.employee?.fullName || w.recordedBy?.email || '-',
          costImpact: Number(w.costImpact),
        };
      });
      summary = { totalEntries: rows.length, totalWastageCost: centsToNumber(costCents) };
      break;
    }

    case 'profit-loss': {
      title = 'Profit & Loss Statement (Estimated)';
      columns = [
        { key: 'section', label: 'Section' },
        { key: 'lineItem', label: 'Line Item' },
        { key: 'amount', label: 'Amount (LKR)' },
        { key: 'notes', label: 'Notes' },
      ];
      const snapshot = await computeFinancialSnapshot(range.start, range.end);
      const { pnl } = snapshot;

      const expByCat = new Map();
      for (const exp of snapshot.expenses) {
        const cat = exp.category?.name || 'Other expenses';
        expByCat.set(cat, (expByCat.get(cat) || 0) + toCents(exp.amount));
      }

      rows = [
        { section: 'Revenue', lineItem: 'Gross Sales (Menu Subtotal)', amount: pnl.grossSales, notes: `${snapshot.orders.length} active orders` },
        { section: 'Revenue', lineItem: 'Less: Discounts Allowed', amount: -pnl.discounts, notes: 'Authorized POS & order discounts' },
        { section: 'Revenue', lineItem: 'Less: Approved Refunds', amount: -pnl.refunds, notes: 'Completed & approved customer refunds' },
        { section: 'Revenue', lineItem: 'Net Sales Revenue', amount: pnl.netRevenue, notes: 'Primary revenue baseline' },
        { section: 'Pass-Through', lineItem: 'Service Charge Collected', amount: pnl.serviceCharge, notes: 'Dine-in service charge' },
        { section: 'Pass-Through', lineItem: 'VAT / Tax Collected', amount: pnl.taxCollected, notes: 'Statutory tax liability' },
        { section: 'COGS', lineItem: 'Estimated Food Cost (Recipes)', amount: -pnl.foodCost, notes: `${pnl.foodCostPercent}% of Net Revenue` },
        { section: 'COGS', lineItem: 'Recorded Inventory Wastage', amount: -pnl.wastageCost, notes: 'Spoilage & kitchen wastage' },
        { section: 'Gross Profit', lineItem: 'Estimated Gross Profit', amount: pnl.estimatedGrossProfit, notes: `Gross Margin: ${pnl.grossMarginPercent}%` },
        ...Array.from(expByCat.entries()).map(([cat, cents]) => ({
          section: 'Operating Expenses',
          lineItem: cat,
          amount: -centsToNumber(cents),
          notes: 'Approved operational expense',
        })),
        { section: 'Operating Expenses', lineItem: 'Total Operating Expenses', amount: -pnl.operatingExpenses, notes: 'Approved expenses only' },
        {
          section: 'Operating Profit',
          lineItem: 'Estimated Operating Profit (EBITDA Proxy)',
          amount: pnl.estimatedOperatingProfit,
          notes: `Operating Margin: ${pnl.operatingMarginPercent}%`,
        },
      ];
      summary = pnl;
      break;
    }
  }

  const searchFields = columns.map((c) => c.key);
  const paged = paginateAndSort(rows, {
    search: query.search,
    sortBy: type === 'profit-loss' ? null : query.sortBy,
    sortDir: query.sortDir,
    page: query.page,
    limit: type === 'profit-loss' ? 200 : query.limit,
    searchFields,
  });

  return {
    type,
    title,
    range: { from: range.fromDate, to: range.toDate, period: query.period || 'monthly' },
    columns,
    summary,
    items: paged.items,
    allRows: paged.allRows,
    pagination: paged.pagination,
  };
}

function escapeCsvCell(val) {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

function escapeXml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatReportCsv(report) {
  const headerLine = report.columns.map((c) => escapeCsvCell(c.label)).join(',');
  const dataLines = report.allRows.map((row) =>
    report.columns.map((c) => escapeCsvCell(row[c.key])).join(',')
  );
  return '\uFEFF' + [headerLine, ...dataLines].join('\r\n');
}

function formatReportExcelXml(report) {
  const headerCells = report.columns
    .map((c) => `<Cell><Data ss:Type="String">${escapeXml(c.label)}</Data></Cell>`)
    .join('');

  const dataRows = report.allRows
    .map((row) => {
      const cells = report.columns
        .map((c) => {
          const val = row[c.key];
          const isNum = typeof val === 'number' && Number.isFinite(val);
          return `<Cell><Data ss:Type="${isNum ? 'Number' : 'String'}">${escapeXml(val)}</Data></Cell>`;
        })
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Worksheet ss:Name="${escapeXml(report.title.slice(0, 31))}">
    <Table>
      <Row>${headerCells}</Row>
      ${dataRows}
    </Table>
  </Worksheet>
</Workbook>`;
}

module.exports = {
  ALL_REPORT_TYPES,
  FINANCIAL_REPORT_TYPES,
  isFinancialReport,
  getAnalyticsDashboard,
  generateReport,
  formatReportCsv,
  formatReportExcelXml,
};
