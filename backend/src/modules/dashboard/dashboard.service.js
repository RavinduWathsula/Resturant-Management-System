const prisma = require('../../config/prisma');

function getColomboDayBounds(referenceDate = new Date()) {
  // Asia/Colombo is UTC+05:30 (330 minutes)
  const offsetMs = 330 * 60 * 1000;
  const local = new Date(referenceDate.getTime() + offsetMs);
  const startLocal = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 0, 0, 0, 0));
  const endLocal = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate(), 23, 59, 59, 999));

  return {
    startOfDay: new Date(startLocal.getTime() - offsetMs),
    endOfDay: new Date(endLocal.getTime() - offsetMs),
    dateOnly: new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate())),
  };
}

function buildDailySalesBuckets(payments, startOfDay) {
  const buckets = Array.from({ length: 12 }, (_, idx) => {
    const hour = idx * 2;
    return {
      label: `${String(hour).padStart(2, '0')}:00`,
      value: 0,
    };
  });

  for (const p of payments) {
    const diffHours = Math.floor((new Date(p.paidAt).getTime() - startOfDay.getTime()) / (1000 * 60 * 60));
    if (diffHours >= 0 && diffHours < 24) {
      const idx = Math.floor(diffHours / 2);
      buckets[idx].value = Number((buckets[idx].value + Number(p.amount)).toFixed(2));
    }
  }
  return buckets;
}

function buildWeeklySalesBuckets(payments) {
  const days = [];
  const map = new Map();
  const now = new Date();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-LK', { weekday: 'short', timeZone: 'Asia/Colombo' });
    const entry = { key, label, value: 0 };
    days.push(entry);
    map.set(key, entry);
  }

  for (const p of payments) {
    const key = new Date(p.paidAt).toISOString().slice(0, 10);
    const bucket = map.get(key);
    if (bucket) {
      bucket.value = Number((bucket.value + Number(p.amount)).toFixed(2));
    }
  }

  return days.map(({ label, value }) => ({ label, value }));
}

function buildMonthlyRevenueBuckets(payments) {
  const months = [];
  const map = new Map();
  const now = new Date();

  for (let i = 5; i >= 0; i--) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-LK', { month: 'short', year: '2-digit', timeZone: 'UTC' });
    const entry = { key, label, value: 0 };
    months.push(entry);
    map.set(key, entry);
  }

  for (const p of payments) {
    const d = new Date(p.paidAt);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    const bucket = map.get(key);
    if (bucket) {
      bucket.value = Number((bucket.value + Number(p.amount)).toFixed(2));
    }
  }

  return months.map(({ label, value }) => ({ label, value }));
}

async function getDashboardOverview({ permissions = new Set() } = {}) {
  const { startOfDay, endOfDay, dateOnly } = getColomboDayBounds();
  const sevenDaysAgo = new Date(startOfDay.getTime() - 6 * 86400000);
  const sixMonthsAgo = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 5, 1));

  const canViewAudit = permissions.has('audit.view');
  const canViewFinancial = permissions.has('reports.financial') || permissions.has('payments.view') || permissions.has('dashboard.view');

  const [
    todayPayments,
    sixMonthPayments,
    orderStatusCounts,
    orderTypeCounts,
    tableStatusCounts,
    totalEmployees,
    allStocks,
    todayExpenseAgg,
    topOrderItems,
    recentOrders,
    recentPayments,
    todayAttendances,
    latestActivities,
    recentReservations,
    pendingReservationsCount,
    settings,
  ] = await Promise.all([
    prisma.payment.findMany({
      where: { status: 'COMPLETED', paidAt: { gte: startOfDay, lte: endOfDay } },
      select: { amount: true, paidAt: true, method: true },
    }),
    prisma.payment.findMany({
      where: { status: 'COMPLETED', paidAt: { gte: sixMonthsAgo } },
      select: { amount: true, paidAt: true, method: true },
    }),
    prisma.order.groupBy({
      by: ['status'],
      _count: { _all: true },
    }),
    prisma.order.groupBy({
      by: ['orderType'],
      _count: { _all: true },
    }),
    prisma.restaurantTable.groupBy({
      by: ['status'],
      where: { isActive: true, deletedAt: null },
      _count: { _all: true },
    }),
    prisma.employee.count({
      where: { deletedAt: null, status: { not: 'TERMINATED' } },
    }),
    prisma.stock.findMany({
      where: { ingredient: { isActive: true, deletedAt: null } },
      include: {
        ingredient: { select: { id: true, name: true, sku: true, unit: true, reorderLevel: true } },
      },
    }),
    prisma.expense.aggregate({
      where: { deletedAt: null, expenseDate: dateOnly },
      _sum: { amount: true },
    }),
    prisma.orderItem.groupBy({
      by: ['menuItemId', 'itemNameSnapshot'],
      where: { status: { not: 'CANCELLED' } },
      _sum: { quantity: true, lineTotal: true },
      orderBy: { _sum: { quantity: 'desc' } },
      take: 6,
    }),
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: {
        table: { select: { tableNumber: true } },
        waiter: { select: { employee: { select: { fullName: true } }, email: true } },
      },
    }),
    prisma.payment.findMany({
      orderBy: { paidAt: 'desc' },
      take: 8,
      include: {
        order: { select: { orderNumber: true } },
        processedBy: { select: { employee: { select: { fullName: true } }, email: true } },
      },
    }),
    prisma.attendance.groupBy({
      by: ['status'],
      where: { attendanceDate: dateOnly },
      _count: { _all: true },
    }),
    canViewAudit
      ? prisma.auditLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 8,
          include: {
            user: { select: { email: true, employee: { select: { fullName: true } } } },
          },
        })
      : Promise.resolve([]),
    prisma.reservation.findMany({
      orderBy: { createdAt: 'desc' },
      take: 8,
      include: {
        table: { select: { tableNumber: true } },
      },
    }),
    prisma.reservation.count({
      where: { status: 'PENDING' },
    }),
    prisma.systemSetting.findFirst(),
  ]);

  // Compute statistics
  const todayRevenue = Number(
    todayPayments.reduce((sum, p) => sum + Number(p.amount), 0).toFixed(2)
  );
  const todayExpenses = Number(todayExpenseAgg._sum.amount || 0);

  const orderCountByStatus = Object.fromEntries(
    orderStatusCounts.map((r) => [r.status, r._count._all])
  );
  const totalOrders = Object.values(orderCountByStatus).reduce((a, b) => a + b, 0);
  const pendingOrders =
    (orderCountByStatus.PENDING || 0) +
    (orderCountByStatus.CONFIRMED || 0) +
    (orderCountByStatus.PREPARING || 0) +
    (orderCountByStatus.READY || 0);
  const completedOrders =
    (orderCountByStatus.COMPLETED || 0) + (orderCountByStatus.SERVED || 0);
  const cancelledOrders = orderCountByStatus.CANCELLED || 0;

  const tableCountByStatus = Object.fromEntries(
    tableStatusCounts.map((r) => [r.status, r._count._all])
  );
  const availableTables = tableCountByStatus.AVAILABLE || 0;
  const occupiedTables = tableCountByStatus.OCCUPIED || 0;

  const lowStockList = allStocks
    .filter((s) => Number(s.quantityAvailable) <= Number(s.ingredient.reorderLevel))
    .map((s) => ({
      id: s.id,
      ingredientId: s.ingredient.id,
      name: s.ingredient.name,
      sku: s.ingredient.sku,
      unit: s.ingredient.unit,
      quantityAvailable: Number(s.quantityAvailable),
      reorderLevel: Number(s.ingredient.reorderLevel),
    }));

  // Charts
  const weeklyPayments = sixMonthPayments.filter((p) => new Date(p.paidAt) >= sevenDaysAgo);
  const dailySales = buildDailySalesBuckets(todayPayments, startOfDay);
  const weeklySales = buildWeeklySalesBuckets(weeklyPayments);
  const monthlyRevenue = buildMonthlyRevenueBuckets(sixMonthPayments);

  const orderTypeDistribution = orderTypeCounts.map((r) => ({
    name: r.orderType.replace(/_/g, ' '),
    value: r._count._all,
  }));

  const paymentMethodMap = new Map();
  for (const p of sixMonthPayments) {
    const key = p.method.replace(/_/g, ' ');
    paymentMethodMap.set(key, Number(((paymentMethodMap.get(key) || 0) + Number(p.amount)).toFixed(2)));
  }
  const paymentMethodDistribution = Array.from(paymentMethodMap.entries()).map(([name, value]) => ({
    name,
    value,
  }));

  const topSellingItems = topOrderItems.map((item) => ({
    menuItemId: item.menuItemId,
    label: item.itemNameSnapshot,
    value: item._sum.quantity || 0,
    revenue: Number(item._sum.lineTotal || 0),
  }));

  const attendanceMap = Object.fromEntries(todayAttendances.map((a) => [a.status, a._count._all]));
  const presentCount = (attendanceMap.PRESENT || 0) + (attendanceMap.HALF_DAY || 0);
  const lateCount = attendanceMap.LATE || 0;
  const onLeaveCount = attendanceMap.ON_LEAVE || 0;
  const absentCount = Math.max(0, totalEmployees - presentCount - lateCount - onLeaveCount);

  return {
    restaurant: settings
      ? {
          name: settings.name,
          currencyCode: settings.currencyCode,
          currencySymbol: settings.currencySymbol,
          timezone: settings.timezone,
        }
      : { name: 'Ceylon Spice Kitchen & Grill', currencyCode: 'LKR', currencySymbol: 'Rs.', timezone: 'Asia/Colombo' },
    stats: {
      todayRevenue: canViewFinancial ? todayRevenue : null,
      totalOrders,
      pendingOrders,
      completedOrders,
      cancelledOrders,
      availableTables,
      occupiedTables,
      totalEmployees,
      lowStockItems: lowStockList.length,
      pendingReservations: pendingReservationsCount,
      todayExpenses: canViewFinancial ? todayExpenses : null,
    },
    charts: {
      dailySales,
      weeklySales,
      monthlyRevenue,
      orderTypeDistribution,
      paymentMethodDistribution,
      topSellingItems,
    },
    sections: {
      recentOrders: recentOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        orderType: o.orderType,
        tableNumber: o.table?.tableNumber || '—',
        waiterName: o.waiter?.employee?.fullName || o.waiter?.email || '—',
        status: o.status,
        totalAmount: Number(o.totalAmount),
        createdAt: o.createdAt,
      })),
      recentPayments: recentPayments.map((p) => ({
        id: p.id,
        receiptNumber: p.receiptNumber,
        orderNumber: p.order?.orderNumber || '—',
        method: p.method,
        amount: Number(p.amount),
        status: p.status,
        processedBy: p.processedBy?.employee?.fullName || p.processedBy?.email || '—',
        paidAt: p.paidAt,
      })),
      recentReservations: recentReservations.map((r) => ({
        id: r.id,
        customerName: r.customerName,
        customerPhone: r.customerPhone,
        customerEmail: r.customerEmail,
        partySize: r.partySize,
        reservationTime: r.reservationTime,
        tableNumber: r.table?.tableNumber || 'Unassigned',
        status: r.status,
        specialRequests: r.specialRequests || '',
        createdAt: r.createdAt,
      })),
      lowStockAlerts: lowStockList.slice(0, 8),
      attendanceOverview: {
        totalActive: totalEmployees,
        present: presentCount,
        late: lateCount,
        onLeave: onLeaveCount,
        absent: absentCount,
      },
      popularItems: topSellingItems,
      latestActivities: latestActivities.map((l) => ({
        id: l.id,
        action: l.action,
        module: l.module,
        entityType: l.entityType,
        actor: l.user?.employee?.fullName || l.user?.email || 'System',
        createdAt: l.createdAt,
      })),
    },
  };
}

module.exports = {
  getDashboardOverview,
  getColomboDayBounds,
  buildDailySalesBuckets,
  buildWeeklySalesBuckets,
  buildMonthlyRevenueBuckets,
};
