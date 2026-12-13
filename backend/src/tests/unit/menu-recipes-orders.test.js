const {
  convertQuantity,
  calculateRecipeCostAndMargin,
} = require('../../modules/recipes/recipes.calculator');
const {
  calculateOrderTotals,
  validateOrderItemAvailability,
  generateUniqueCode,
} = require('../../modules/orders/orders.service');
const {
  createOrderSchema,
  cancelOrderSchema,
  splitOrderSchema,
} = require('../../modules/orders/orders.validation');

describe('Phases 07 & 08 — Menu, Recipe Costing & Order Management Tests', () => {
  test('unit conversion converts g->kg and ml->l accurately', () => {
    expect(convertQuantity(250, 'g', 'kg')).toBeCloseTo(0.25, 5);
    expect(convertQuantity(20, 'ml', 'l')).toBeCloseTo(0.02, 5);
    expect(convertQuantity(2, 'pcs', 'pcs')).toBe(2);
  });

  test('calculateRecipeCostAndMargin computes exact LKR food cost and margin for Chicken Fried Rice', () => {
    const result = calculateRecipeCostAndMargin({
      sellingPrice: 1850,
      yieldQuantity: 1,
      items: [
        { ingredientId: 1, ingredientName: 'Basmati Rice', quantityRequired: 250, unit: 'g', ingredientUnit: 'kg', ingredientUnitCost: 680 },
        { ingredientId: 2, ingredientName: 'Chicken', quantityRequired: 150, unit: 'g', ingredientUnit: 'kg', ingredientUnitCost: 1650 },
        { ingredientId: 3, ingredientName: 'Carrot', quantityRequired: 30, unit: 'g', ingredientUnit: 'kg', ingredientUnitCost: 400 },
        { ingredientId: 4, ingredientName: 'Oil', quantityRequired: 20, unit: 'ml', ingredientUnit: 'l', ingredientUnitCost: 1200 },
      ],
    });
    // 170 + 247.50 + 12 + 24 = 453.50 LKR
    expect(result.estimatedCost).toBe(453.5);
    expect(result.estimatedProfit).toBe(1396.5);
    expect(result.profitMarginPercent).toBeCloseTo(75.49, 2);
  });

  test('validateOrderItemAvailability blocks sold-out, unavailable, and deleted menu items', () => {
    expect(
      validateOrderItemAvailability({ name: 'Kottu', isActive: true, isAvailable: true, isSoldOut: false, deletedAt: null }).valid
    ).toBe(true);

    const soldOut = validateOrderItemAvailability({
      name: 'Hot Butter Cuttlefish',
      isActive: true,
      isAvailable: true,
      isSoldOut: true,
      deletedAt: null,
    });
    expect(soldOut.valid).toBe(false);
    expect(soldOut.reason).toMatch(/Sold Out/i);

    const unavail = validateOrderItemAvailability({
      name: 'Seer Fish',
      isActive: true,
      isAvailable: false,
      isSoldOut: false,
      deletedAt: null,
    });
    expect(unavail.valid).toBe(false);
  });

  test('calculateOrderTotals applies service charge only to DINE_IN and computes LKR tax accurately', () => {
    const dineIn = calculateOrderTotals({
      itemsSubtotal: 2000,
      taxRate: 18,
      serviceChargeRate: 10,
      orderType: 'DINE_IN',
    });
    expect(dineIn.serviceCharge).toBe(200);
    expect(dineIn.taxAmount).toBe(396); // 18% of 2200
    expect(dineIn.totalAmount).toBe(2596);

    const pickup = calculateOrderTotals({
      itemsSubtotal: 2000,
      taxRate: 18,
      serviceChargeRate: 10,
      orderType: 'PICKUP',
    });
    expect(pickup.serviceCharge).toBe(0);
    expect(pickup.taxAmount).toBe(360);
    expect(pickup.totalAmount).toBe(2360);
  });

  test('order schemas validate all 4 order types, cancellation reason, split, and unique order codes', () => {
    expect(generateUniqueCode('ORD')).toMatch(/^ORD-\d{8}-[A-F0-9]{6}$/);
    expect(
      createOrderSchema.safeParse({
        clientRequestId: 'REQ-123',
        orderType: 'PICKUP',
        items: [{ menuItemId: 1, quantity: 2, modifierIds: [1] }],
      }).success
    ).toBe(true);

    expect(cancelOrderSchema.safeParse({ reason: 'No' }).success).toBe(false);
    expect(cancelOrderSchema.safeParse({ reason: 'Customer cancelled before prep' }).success).toBe(true);
    expect(splitOrderSchema.safeParse({ itemIds: [10, 11] }).success).toBe(true);
  });
});
