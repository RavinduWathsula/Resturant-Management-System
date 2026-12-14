const { routeItemsByStation, computeDelayState } = require('../src/modules/kds/kds.service');
const {
  calculateBillCents,
  computePaymentCoverage,
  toCents,
  centsToNumber,
} = require('../src/utils/money');
const {
  calculateRecipeDeductions,
  shouldTriggerStockDeduction,
} = require('../src/modules/inventory/inventory.engine');
const { calculateRecipeCostAndMargin } = require('../src/modules/recipes/recipes.calculator');
const { checkTableReservationRules } = require('../src/modules/reservations/reservations.service');
const {
  calculatePurchaseTotals,
  evaluatePurchaseReceiptStatus,
} = require('../src/modules/purchases/purchases.service');
const { DEFAULT_ROLES, getDefaultDashboardRoute } = require('../src/config/rbac');
const { DEFAULT_ROLE_ROUTING } = require('../src/modules/notifications/notifications.service');
const { calculateProfitAndLoss } = require('../src/modules/reports/reports.calculator');

describe('Phase 15 — Full System Integration (6 End-to-End Workflows)', () => {
  test('WORKFLOW 1: Order -> KDS Station Routing -> Ready Notification -> POS Billing -> Full Payment -> Complete', () => {
    // 1. Waiter submits dine-in order with 2 stations
    const routed = routeItemsByStation([
      { itemName: 'Chicken Fried Rice', quantity: 2, station: 'HOT_KITCHEN' },
      { itemName: 'Iced Milo', quantity: 2, station: 'BEVERAGE_STATION' },
    ]);
    expect(Object.keys(routed)).toEqual(expect.arrayContaining(['HOT_KITCHEN', 'BEVERAGE_STATION']));
    expect(routed.HOT_KITCHEN).toHaveLength(1);
    expect(routed.BEVERAGE_STATION).toHaveLength(1);

    // 2. Kitchen prep delay timer check
    const createdTenMinsAgo = new Date(Date.now() - 10 * 60 * 1000);
    expect(computeDelayState(createdTenMinsAgo, 15).level).toBe('NORMAL');
    const createdTwentyMinsAgo = new Date(Date.now() - 20 * 60 * 1000);
    expect(computeDelayState(createdTwentyMinsAgo, 15).isDelayed).toBe(true);

    // 3. Waiter receives FOOD_READY notification routing
    expect(DEFAULT_ROLE_ROUTING.FOOD_READY).toContain('Waiter');

    // 4. Cashier generates dine-in bill (LKR 4,000 subtotal, 10% service charge, 18% VAT)
    const bill = calculateBillCents({
      subtotalCents: toCents('4000.00'),
      discountCents: toCents('0.00'),
      serviceChargeRate: 10,
      taxRate: 18,
      orderType: 'DINE_IN',
    });
    // 4000 + 400 SC = 4400; 18% VAT on 4400 = 792; Total = 5192.00
    expect(centsToNumber(bill.totalCents)).toBe(5192);

    // 5. Partial payment leaves order PARTIAL; second payment marks it PAID
    const partial = computePaymentCoverage({
      totalCents: bill.totalCents,
      completedPaymentsCents: toCents('2000.00'),
    });
    expect(partial.paymentStatus).toBe('PARTIAL');
    expect(centsToNumber(partial.balanceDueCents)).toBe(3192);

    const paid = computePaymentCoverage({
      totalCents: bill.totalCents,
      completedPaymentsCents: toCents('5192.00'),
    });
    expect(paid.paymentStatus).toBe('PAID');
    expect(paid.balanceDueCents).toBe(0);
  });

  test('WORKFLOW 2: Menu Item -> Recipe -> Order -> Idempotent Stock Deduction -> Low Stock Alert', () => {
    // 1. Manager creates recipe for Chicken Fried Rice (selling Rs. 1,450)
    const recipeMetrics = calculateRecipeCostAndMargin({
      sellingPrice: 1450,
      yieldQuantity: 1,
      items: [
        { ingredientId: 1, ingredientName: 'Rice', quantityRequired: 250, unit: 'g', ingredientUnit: 'kg', ingredientUnitCost: 320 },     // Rs. 80.00
        { ingredientId: 2, ingredientName: 'Chicken', quantityRequired: 150, unit: 'g', ingredientUnit: 'kg', ingredientUnitCost: 1400 }, // Rs. 210.00
        { ingredientId: 3, ingredientName: 'Oil', quantityRequired: 20, unit: 'ml', ingredientUnit: 'l', ingredientUnitCost: 950 },       // Rs. 19.00
      ],
    });
    expect(recipeMetrics.estimatedCost).toBe(309);
    expect(recipeMetrics.profitMarginPercent).toBeGreaterThan(75);

    // 2. Order confirmed triggers stock deduction once — never twice
    expect(
      shouldTriggerStockDeduction({
        currentStatus: 'CONFIRMED',
        triggerStatus: 'CONFIRMED',
        stockDeductedAt: null,
      })
    ).toBe(true);

    expect(
      shouldTriggerStockDeduction({
        currentStatus: 'CONFIRMED',
        triggerStatus: 'CONFIRMED',
        stockDeductedAt: new Date(),
      })
    ).toBe(false);

    // 3. Calculate stock deductions for 4 plates
    const deductions = calculateRecipeDeductions([
      {
        status: 'PENDING',
        quantity: 4,
        menuItem: {
          recipe: {
            yieldQuantity: 1,
            items: [
              { quantityRequired: 250, unit: 'g', ingredient: { id: 1, name: 'Basmati Rice', unit: 'kg', reorderLevel: 5, unitCost: 320 } },
              { quantityRequired: 150, unit: 'g', ingredient: { id: 2, name: 'Chicken Breast', unit: 'kg', reorderLevel: 3, unitCost: 1400 } },
            ],
          },
        },
      },
    ]);

    const rice = deductions.find((d) => d.ingredientId === 1);
    const chicken = deductions.find((d) => d.ingredientId === 2);
    expect(rice.quantityToDeduct).toBe(1);      // 4 * 250g = 1.0 kg
    expect(chicken.quantityToDeduct).toBe(0.6); // 4 * 150g = 0.6 kg

    // 4. Low stock alert routes to Inventory Manager, Head Chef, and Restaurant Manager
    expect(DEFAULT_ROLE_ROUTING.LOW_INVENTORY).toEqual(
      expect.arrayContaining(['Inventory Manager', 'Restaurant Manager'])
    );
  });

  test('WORKFLOW 3: Staff Creation -> Role Assignment -> Role Dashboard Redirect -> Strict RBAC', () => {
    expect(getDefaultDashboardRoute('Owner')).toBe('/dashboard');
    expect(getDefaultDashboardRoute('Waiter')).toBe('/dashboard?view=service');
    expect(getDefaultDashboardRoute('Cashier')).toBe('/dashboard?view=pos');
    expect(getDefaultDashboardRoute('Head Chef')).toBe('/dashboard?view=kitchen');
    expect(getDefaultDashboardRoute('Inventory Manager')).toBe('/dashboard?view=inventory');
    expect(getDefaultDashboardRoute('Accountant')).toBe('/dashboard?view=finance');

    const byRole = Object.fromEntries(DEFAULT_ROLES.map((r) => [r.name, r.permissions]));
    expect(byRole['Waiter']).not.toContain('reports.financial');
    expect(byRole['Head Chef']).not.toContain('staff.salary');
    expect(byRole['Cashier']).not.toContain('roles.edit');
    expect(byRole['Inventory Manager']).not.toContain('settings.manage');
  });

  test('WORKFLOW 4: Reservation -> Table Assignment -> Conflict Prevention -> Check-In Occupied Guard', () => {
    const table = { id: 10, tableNumber: 'T-10', capacity: 4, status: 'AVAILABLE', isActive: true, deletedAt: null };
    const slot1 = '2026-12-20T19:00:00.000Z';

    // Valid reservation
    const ok = checkTableReservationRules({
      table,
      effectiveCapacity: 4,
      partySize: 4,
      reservationTime: slot1,
      durationMins: 90,
      existingReservations: [],
    });
    expect(ok.valid).toBe(true);

    // Overlapping reservation on same table is blocked
    const overlap = checkTableReservationRules({
      table,
      effectiveCapacity: 4,
      partySize: 2,
      reservationTime: '2026-12-20T19:45:00.000Z',
      durationMins: 90,
      existingReservations: [{ id: 1, customerName: 'Nimal', status: 'CONFIRMED', reservationTime: slot1, durationMins: 90 }],
    });
    expect(overlap.valid).toBe(false);

    // Once customer checks in, table becomes OCCUPIED and cannot accept another reservation
    const occupiedCheck = checkTableReservationRules({
      table: { ...table, status: 'OCCUPIED' },
      effectiveCapacity: 4,
      partySize: 2,
      reservationTime: '2026-12-20T21:30:00.000Z',
      durationMins: 90,
      existingReservations: [],
    });
    expect(occupiedCheck.valid).toBe(false);
  });

  test('WORKFLOW 5: Purchase Order -> Manager Approval -> Partial & Full Goods Receipt -> Inventory & Finance Sync', () => {
    const totals = calculatePurchaseTotals(
      [
        { ingredientId: 1, quantityOrdered: 50, unitCost: '320.00' }, // 16,000.00
        { ingredientId: 2, quantityOrdered: 20, unitCost: '1400.00' }, // 28,000.00
      ],
      '0.00'
    );
    expect(totals.totalAmount).toBe('44000.00');

    // Partial delivery (30/50 received)
    const partialStatus = evaluatePurchaseReceiptStatus([
      { quantityOrdered: 50, quantityReceived: 30, quantityDamaged: 0 },
      { quantityOrdered: 20, quantityReceived: 0, quantityDamaged: 0 },
    ]);
    expect(partialStatus).toBe('PARTIALLY_RECEIVED');

    // Remaining delivered with 2 damaged units -> PO reaches RECEIVED
    const finalStatus = evaluatePurchaseReceiptStatus([
      { quantityOrdered: 50, quantityReceived: 48, quantityDamaged: 2 },
      { quantityOrdered: 20, quantityReceived: 20, quantityDamaged: 0 },
    ]);
    expect(finalStatus).toBe('RECEIVED');
  });

  test('WORKFLOW 6: Cash Session Open -> Cash Payments -> Close -> Expected Cash & Variance + P&L Consistency', () => {
    const openingFloatCents = toCents('15000.00');
    const cashSalesCents = toCents('42500.50');
    const cashRefundsCents = toCents('1200.50');
    const expectedCashCents = openingFloatCents + cashSalesCents - cashRefundsCents;
    expect(centsToNumber(expectedCashCents)).toBe(56300);

    // Cashier counts Rs. 56,150.00 -> Rs. -150.00 shortage variance
    const actualCashCents = toCents('56150.00');
    const varianceCents = actualCashCents - expectedCashCents;
    expect(centsToNumber(varianceCents)).toBe(-150);

    // Financial P&L matches net revenue after refund
    const pnl = calculateProfitAndLoss({
      grossSalesCents: cashSalesCents,
      refundsCents: cashRefundsCents,
      foodCostCents: toCents('12000.00'),
      operatingExpensesCents: toCents('8000.00'),
    });
    expect(pnl.netRevenue).toBe(41300);
    expect(pnl.estimatedGrossProfit).toBe(29300);
    expect(pnl.estimatedOperatingProfit).toBe(21300);
  });
});
