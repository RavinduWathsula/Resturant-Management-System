const { toCents, centsToNumber } = require('../../utils/money');

const COLOMBO_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toColomboDateKey(dateInput) {
  const d = new Date(new Date(dateInput).getTime() + COLOMBO_OFFSET_MS);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function colomboDayBoundsUtc(dateStr) {
  const startUtcMs = Date.parse(`${dateStr}T00:00:00.000Z`) - COLOMBO_OFFSET_MS;
  const endUtcMs = Date.parse(`${dateStr}T23:59:59.999Z`) - COLOMBO_OFFSET_MS;
  return {
    start: new Date(startUtcMs),
    end: new Date(endUtcMs),
  };
}

function getPeriodDateRange({ period = 'monthly', from, to, now = new Date() } = {}) {
  if (from && to) {
    return {
      fromDate: from,
      toDate: to,
      start: colomboDayBoundsUtc(from).start,
      end: colomboDayBoundsUtc(to).end,
    };
  }

  const todayKey = toColomboDateKey(now);
  const [y, m, d] = todayKey.split('-').map(Number);

  let fromKey = todayKey;
  if (period === 'daily') {
    fromKey = todayKey;
  } else if (period === 'weekly') {
    const startDate = new Date(Date.UTC(y, m - 1, d - 6));
    fromKey = startDate.toISOString().slice(0, 10);
  } else if (period === 'monthly') {
    fromKey = `${y}-${String(m).padStart(2, '0')}-01`;
  } else if (period === 'yearly') {
    fromKey = `${y}-01-01`;
  } else {
    const startDate = new Date(Date.UTC(y, m - 1, d - 29));
    fromKey = startDate.toISOString().slice(0, 10);
  }

  const resolvedFrom = from || fromKey;
  const resolvedTo = to || todayKey;

  return {
    fromDate: resolvedFrom,
    toDate: resolvedTo,
    start: colomboDayBoundsUtc(resolvedFrom).start,
    end: colomboDayBoundsUtc(resolvedTo).end,
  };
}

function calculateAverageOrderValue(totalRevenueCents, orderCount) {
  if (!orderCount || orderCount <= 0) return 0;
  return centsToNumber(Math.round(totalRevenueCents / orderCount));
}

function calculateInventoryValuation(stockRows = []) {
  let totalCents = 0;
  for (const row of stockRows) {
    const qty = Number(row.quantity || 0);
    const unitCostCents = toCents(row.unitCost || 0);
    totalCents += Math.round(qty * unitCostCents);
  }
  return {
    totalCents,
    totalAmount: centsToNumber(totalCents),
  };
}

function calculateFoodCostFromItems(items = []) {
  let totalFoodCostCents = 0;
  for (const item of items) {
    const qty = Number(item.quantity || 0);
    const recipeCostCents = toCents(item.recipeEstimatedCost || 0);
    totalFoodCostCents += Math.round(qty * recipeCostCents);
  }
  return {
    totalFoodCostCents,
    totalFoodCost: centsToNumber(totalFoodCostCents),
  };
}

/**
 * Decimal-safe Profit & Loss calculation engine.
 * Clearly distinguishes Gross Sales, Net Revenue, COGS (Food Cost + Wastage),
 * Estimated Gross Profit, Operating Expenses, and Estimated Operating Profit.
 */
function calculateProfitAndLoss({
  grossSalesCents = 0,
  discountsCents = 0,
  refundsCents = 0,
  taxCollectedCents = 0,
  serviceChargeCents = 0,
  foodCostCents = 0,
  wastageCostCents = 0,
  operatingExpensesCents = 0,
}) {
  const netSalesRevenueCents = Math.max(0, grossSalesCents - discountsCents - refundsCents);
  const totalCollectedRevenueCents = netSalesRevenueCents + serviceChargeCents + taxCollectedCents;
  const totalCogsCents = foodCostCents + wastageCostCents;
  const estimatedGrossProfitCents = netSalesRevenueCents - totalCogsCents;
  const estimatedOperatingProfitCents = estimatedGrossProfitCents - operatingExpensesCents;

  const grossMarginPercent =
    netSalesRevenueCents > 0
      ? Number(((estimatedGrossProfitCents / netSalesRevenueCents) * 100).toFixed(2))
      : 0;

  const operatingMarginPercent =
    netSalesRevenueCents > 0
      ? Number(((estimatedOperatingProfitCents / netSalesRevenueCents) * 100).toFixed(2))
      : 0;

  const foodCostPercent =
    netSalesRevenueCents > 0
      ? Number(((foodCostCents / netSalesRevenueCents) * 100).toFixed(2))
      : 0;

  return {
    grossSales: centsToNumber(grossSalesCents),
    discounts: centsToNumber(discountsCents),
    refunds: centsToNumber(refundsCents),
    netRevenue: centsToNumber(netSalesRevenueCents),
    serviceCharge: centsToNumber(serviceChargeCents),
    taxCollected: centsToNumber(taxCollectedCents),
    totalCollectedRevenue: centsToNumber(totalCollectedRevenueCents),
    foodCost: centsToNumber(foodCostCents),
    wastageCost: centsToNumber(wastageCostCents),
    totalCogs: centsToNumber(totalCogsCents),
    estimatedGrossProfit: centsToNumber(estimatedGrossProfitCents),
    grossMarginPercent,
    foodCostPercent,
    operatingExpenses: centsToNumber(operatingExpensesCents),
    estimatedOperatingProfit: centsToNumber(estimatedOperatingProfitCents),
    operatingMarginPercent,
  };
}

module.exports = {
  COLOMBO_OFFSET_MS,
  toColomboDateKey,
  colomboDayBoundsUtc,
  getPeriodDateRange,
  calculateAverageOrderValue,
  calculateInventoryValuation,
  calculateFoodCostFromItems,
  calculateProfitAndLoss,
};
