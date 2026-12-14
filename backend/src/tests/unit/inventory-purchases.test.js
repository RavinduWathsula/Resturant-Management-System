const {
  shouldTriggerStockDeduction,
  calculateRecipeDeductions,
} = require('../../modules/inventory/inventory.engine');
const {
  calculatePurchaseTotals,
  evaluatePurchaseReceiptStatus,
} = require('../../modules/purchases/purchases.service');
const { formatSupplier } = require('../../modules/suppliers/suppliers.service');

describe('Phase 11 — Inventory, Recipe Deduction, Partial Deliveries & Duplicate Prevention', () => {
  test('shouldTriggerStockDeduction triggers once at configured status and prevents duplicate deduction', () => {
    // Before reaching trigger (PREPARING) -> false
    expect(
      shouldTriggerStockDeduction({
        currentStatus: 'CONFIRMED',
        triggerStatus: 'PREPARING',
        stockDeductedAt: null,
      })
    ).toBe(false);

    // At configured trigger with no prior deduction -> true
    expect(
      shouldTriggerStockDeduction({
        currentStatus: 'PREPARING',
        triggerStatus: 'PREPARING',
        stockDeductedAt: null,
      })
    ).toBe(true);

    // Already deducted -> MUST return false even if status changes repeatedly
    expect(
      shouldTriggerStockDeduction({
        currentStatus: 'PREPARING',
        triggerStatus: 'PREPARING',
        stockDeductedAt: new Date('2026-12-14T10:00:00Z'),
      })
    ).toBe(false);
  });

  test('calculateRecipeDeductions converts recipe units to stock units and skips cancelled items', () => {
    const orderItems = [
      {
        quantity: 2,
        status: 'PENDING',
        menuItem: {
          recipe: {
            yieldQuantity: 1,
            items: [
              {
                quantityRequired: 250,
                unit: 'g',
                ingredient: { id: 1, name: 'Basmati Rice', unit: 'kg', reorderLevel: 10, unitCost: 680 },
              },
              {
                quantityRequired: 20,
                unit: 'ml',
                ingredient: { id: 2, name: 'Cooking Oil', unit: 'l', reorderLevel: 5, unitCost: 1200 },
              },
            ],
          },
        },
      },
      {
        quantity: 3,
        status: 'CANCELLED', // must be ignored!
        menuItem: {
          recipe: {
            yieldQuantity: 1,
            items: [
              {
                quantityRequired: 250,
                unit: 'g',
                ingredient: { id: 1, name: 'Basmati Rice', unit: 'kg', reorderLevel: 10, unitCost: 680 },
              },
            ],
          },
        },
      },
    ];

    const deductions = calculateRecipeDeductions(orderItems);
    const rice = deductions.find((d) => d.ingredientId === 1);
    const oil = deductions.find((d) => d.ingredientId === 2);

    expect(rice.quantityToDeduct).toBe(0.5); // 2 * 250g = 0.5 kg
    expect(oil.quantityToDeduct).toBe(0.04); // 2 * 20ml = 0.04 l
  });

  test('evaluatePurchaseReceiptStatus handles partial deliveries and damaged goods accurately', () => {
    // Ordered 100 kg, received 40 kg good + 0 damaged -> PARTIALLY_RECEIVED
    expect(
      evaluatePurchaseReceiptStatus([
        { quantityOrdered: 100, quantityReceived: 40, quantityDamaged: 0 },
      ])
    ).toBe('PARTIALLY_RECEIVED');

    // Second delivery: received 55 kg more (total 95 good) + 5 kg damaged -> total 100 accounted -> RECEIVED
    expect(
      evaluatePurchaseReceiptStatus([
        { quantityOrdered: 100, quantityReceived: 95, quantityDamaged: 5 },
      ])
    ).toBe('RECEIVED');
  });

  test('calculatePurchaseTotals and formatSupplier compute decimal-safe LKR totals and balances', () => {
    const totals = calculatePurchaseTotals(
      [
        { ingredientId: 1, quantityOrdered: 25, unitCost: 680.5 },
        { ingredientId: 2, quantityOrdered: 10, unitCost: 1650 },
      ],
      1500
    );
    // 25*680.50 = 17012.50 + 16500 = 33512.50 + 1500 tax = 35012.50
    expect(totals.subtotal).toBe('33512.50');
    expect(totals.totalAmount).toBe('35012.50');

    const supplier = formatSupplier({
      id: 1,
      name: 'Colombo Agro',
      isActive: true,
      purchaseOrders: [
        { id: 1, status: 'RECEIVED', totalAmount: '35012.50', paidAmount: '20000.00' },
        { id: 2, status: 'CANCELLED', totalAmount: '99999.00', paidAmount: '0.00' },
      ],
    });
    expect(supplier.purchaseOrderCount).toBe(1);
    expect(supplier.outstandingBalance).toBe(15012.5);
  });
});
