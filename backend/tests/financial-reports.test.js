const {
  calculateProfitAndLoss,
  calculateAverageOrderValue,
  calculateInventoryValuation,
  calculateFoodCostFromItems,
  getPeriodDateRange,
} = require('../src/modules/reports/reports.calculator');
const {
  ALL_REPORT_TYPES,
  isFinancialReport,
  formatReportCsv,
  formatReportExcelXml,
} = require('../src/modules/reports/reports.service');
const { DEFAULT_EXPENSE_CATEGORIES } = require('../src/modules/expenses/expenses.service');
const { DEFAULT_ROLES } = require('../src/config/rbac');
const { toCents } = require('../src/utils/money');

describe('Phase 13 — Financial Management, P&L Calculations & 12 Reports', () => {
  test('includes all 10 required restaurant expense categories', () => {
    const names = DEFAULT_EXPENSE_CATEGORIES.map((c) => c.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'Rent',
        'Electricity',
        'Water',
        'Internet',
        'Salaries',
        'Equipment',
        'Maintenance',
        'Cleaning',
        'Transportation',
        'Other expenses',
      ])
    );
  });

  test('computes decimal-safe Profit & Loss against sample restaurant transactions', () => {
    // Sample month in LKR:
    // Gross Sales: Rs. 500,000.00
    // Discounts:   Rs.  20,000.00
    // Refunds:     Rs.   5,000.00
    // => Net Sales Revenue: Rs. 475,000.00
    // Service Charge: Rs. 40,000.00 | Tax (VAT): Rs. 92,700.00
    // Food Cost (Recipes): Rs. 142,500.00 (30.00% of Net Revenue)
    // Wastage Cost:        Rs.   7,500.00
    // => Total COGS: Rs. 150,000.00
    // => Estimated Gross Profit: Rs. 325,000.00 (68.42%)
    // Approved Operating Expenses (Rent + Utilities + Salaries): Rs. 210,000.00
    // => Estimated Operating Profit: Rs. 115,000.00 (24.21%)
    const pnl = calculateProfitAndLoss({
      grossSalesCents: toCents('500000.00'),
      discountsCents: toCents('20000.00'),
      refundsCents: toCents('5000.00'),
      serviceChargeCents: toCents('40000.00'),
      taxCollectedCents: toCents('92700.00'),
      foodCostCents: toCents('142500.00'),
      wastageCostCents: toCents('7500.00'),
      operatingExpensesCents: toCents('210000.00'),
    });

    expect(pnl.netRevenue).toBe(475000);
    expect(pnl.totalCollectedRevenue).toBe(607700);
    expect(pnl.totalCogs).toBe(150000);
    expect(pnl.estimatedGrossProfit).toBe(325000);
    expect(pnl.grossMarginPercent).toBe(68.42);
    expect(pnl.foodCostPercent).toBe(30);
    expect(pnl.operatingExpenses).toBe(210000);
    expect(pnl.estimatedOperatingProfit).toBe(115000);
    expect(pnl.operatingMarginPercent).toBe(24.21);
  });

  test('computes Average Order Value, Inventory Valuation, and Food Cost accurately', () => {
    expect(calculateAverageOrderValue(toCents('125000.00'), 50)).toBe(2500);
    expect(calculateAverageOrderValue(0, 0)).toBe(0);

    const inv = calculateInventoryValuation([
      { quantity: 25.5, unitCost: '1200.00' }, // 30,600.00
      { quantity: 10, unitCost: '450.50' },    //  4,505.00
    ]);
    expect(inv.totalAmount).toBe(35105);

    const fc = calculateFoodCostFromItems([
      { quantity: 4, recipeEstimatedCost: '625.25' }, // 2,501.00
      { quantity: 3, recipeEstimatedCost: '333.33' }, //   999.99
    ]);
    expect(fc.totalFoodCost).toBe(3500.99);
  });

  test('resolves Asia/Colombo period ranges correctly', () => {
    const fixedNow = new Date('2026-12-14T10:00:00.000Z'); // 15:30 Colombo
    const daily = getPeriodDateRange({ period: 'daily', now: fixedNow });
    expect(daily.fromDate).toBe('2026-12-14');
    expect(daily.toDate).toBe('2026-12-14');

    const monthly = getPeriodDateRange({ period: 'monthly', now: fixedNow });
    expect(monthly.fromDate).toBe('2026-12-01');
    expect(monthly.toDate).toBe('2026-12-14');

    const yearly = getPeriodDateRange({ period: 'yearly', now: fixedNow });
    expect(yearly.fromDate).toBe('2026-01-01');
  });

  test('supports all 12 reports and enforces financial report permission boundaries', () => {
    expect(ALL_REPORT_TYPES.size).toBe(12);
    expect(isFinancialReport('profit-loss')).toBe(true);
    expect(isFinancialReport('sales')).toBe(true);
    expect(isFinancialReport('expenses')).toBe(true);
    expect(isFinancialReport('inventory')).toBe(false);
    expect(isFinancialReport('attendance')).toBe(false);

    const byName = Object.fromEntries(DEFAULT_ROLES.map((r) => [r.name, r.permissions]));
    expect(byName['Owner']).toContain('reports.financial');
    expect(byName['Accountant']).toContain('reports.financial');
    expect(byName['Waiter']).not.toContain('reports.financial');
    expect(byName['Head Chef']).not.toContain('reports.financial');
    expect(byName['Cashier']).not.toContain('reports.financial');
    expect(byName['Inventory Manager']).not.toContain('reports.financial');
  });

  test('formats CSV and Excel SpreadsheetML exports cleanly', () => {
    const sampleReport = {
      title: 'Sales Report',
      columns: [
        { key: 'date', label: 'Date' },
        { key: 'netTotal', label: 'Total Sales (LKR)' },
      ],
      allRows: [{ date: '2026-12-14', netTotal: 45000.5 }],
    };

    const csv = formatReportCsv(sampleReport);
    expect(csv).toContain('Date,Total Sales (LKR)');
    expect(csv).toContain('2026-12-14,45000.5');

    const xls = formatReportExcelXml(sampleReport);
    expect(xls).toContain('<Workbook');
    expect(xls).toContain('ss:Type="Number">45000.5</Data>');
  });
});
