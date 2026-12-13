const {
  toCents,
  centsToDecimalString,
  calculateBillCents,
  computePaymentCoverage,
} = require('../../utils/money');
const {
  recordPaymentsSchema,
  requestRefundSchema,
  reviewRefundSchema,
  openCashSessionSchema,
  closeCashSessionSchema,
} = require('../../modules/pos/pos.validation');
const { DEFAULT_ROLES } = require('../../config/rbac');
const { requirePermission } = require('../../middleware/rbac.middleware');

describe('Phase 10 — POS, Decimal-Safe Billing & Payment Scenarios', () => {
  test('integer-cent engine avoids IEEE-754 floating-point drift', () => {
    const sum = toCents('0.10') + toCents('0.20');
    expect(sum).toBe(30);
    expect(centsToDecimalString(sum)).toBe('0.30');

    const lkrSum = toCents('12450.75') + toCents('3549.25');
    expect(centsToDecimalString(lkrSum)).toBe('16000.00');
  });

  test('calculateBillCents computes LKR discount, service charge, and tax accurately', () => {
    // Subtotal Rs. 5,000, Discount Rs. 500 -> Taxable base 4,500
    // Dine-In 10% service charge = 450 -> 4,950
    // 18% VAT on 4,950 = 891 -> Total = 5,841.00
    const bill = calculateBillCents({
      subtotalCents: toCents('5000.00'),
      discountCents: toCents('500.00'),
      taxRate: 18,
      serviceChargeRate: 10,
      orderType: 'DINE_IN',
    });
    expect(centsToDecimalString(bill.serviceChargeCents)).toBe('450.00');
    expect(centsToDecimalString(bill.taxCents)).toBe('891.00');
    expect(centsToDecimalString(bill.totalCents)).toBe('5841.00');
  });

  test('computePaymentCoverage enforces UNPAID, PARTIAL, PAID (split), and REFUNDED rules', () => {
    const total = toCents('5841.00');

    // Partial payment (Rs. 2,000 Cash) -> stays PARTIAL, balance Rs. 3,841.00
    const partial = computePaymentCoverage({
      totalCents: total,
      completedPaymentsCents: toCents('2000.00'),
    });
    expect(partial.paymentStatus).toBe('PARTIAL');
    expect(centsToDecimalString(partial.balanceDueCents)).toBe('3841.00');

    // Split payment (Rs. 2,000 Cash + Rs. 3,841 Card) -> PAID, balance 0.00
    const splitPaid = computePaymentCoverage({
      totalCents: total,
      completedPaymentsCents: toCents('2000.00') + toCents('3841.00'),
    });
    expect(splitPaid.paymentStatus).toBe('PAID');
    expect(splitPaid.balanceDueCents).toBe(0);

    // Full refund -> REFUNDED
    const refunded = computePaymentCoverage({
      totalCents: total,
      completedPaymentsCents: total,
      completedRefundsCents: total,
    });
    expect(refunded.paymentStatus).toBe('REFUNDED');
    expect(centsToDecimalString(refunded.balanceDueCents)).toBe('5841.00');
  });

  test('Cashier can collect payments but cannot self-approve refunds; Accountant/Owner can', () => {
    const cashier = new Set(DEFAULT_ROLES.find((r) => r.name === 'Cashier').permissions);
    const accountant = new Set(DEFAULT_ROLES.find((r) => r.name === 'Accountant').permissions);

    let err = null;
    requirePermission('payments.create')({ user: { permissions: cashier } }, {}, (e) => {
      err = e || null;
    });
    expect(err).toBeNull();

    requirePermission('payments.approve')({ user: { permissions: cashier } }, {}, (e) => {
      err = e || null;
    });
    expect(err).not.toBeNull();
    expect(err.statusCode).toBe(403);

    err = null;
    requirePermission('payments.approve')({ user: { permissions: accountant } }, {}, (e) => {
      err = e || null;
    });
    expect(err).toBeNull();
  });

  test('POS Zod schemas validate split payments, refunds, and cash sessions', () => {
    expect(
      recordPaymentsSchema.safeParse({
        orderId: 5,
        payments: [
          { clientPaymentId: 'PAY-1', method: 'CASH', amount: 2000, amountTendered: 2500 },
          { clientPaymentId: 'PAY-2', method: 'OTHER', methodLabel: 'Gift Voucher', amount: 1500 },
        ],
      }).success
    ).toBe(true);

    expect(
      requestRefundSchema.safeParse({ paymentId: 10, amount: 500, reason: 'Overcharged item' }).success
    ).toBe(true);
    expect(reviewRefundSchema.safeParse({ decision: 'APPROVE' }).success).toBe(true);
    expect(openCashSessionSchema.safeParse({ openingFloat: 10000 }).success).toBe(true);
    expect(closeCashSessionSchema.safeParse({ actualCash: 45200.5 }).success).toBe(true);
  });
});
