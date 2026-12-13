const { z } = require('zod');

const PAYMENT_METHOD_ENUM = z.enum([
  'CASH',
  'CARD',
  'BANK_TRANSFER',
  'MOBILE_WALLET',
  'QR_LANKAQR',
  'OTHER',
]);

const applyBillAdjustmentSchema = z.object({
  discountId: z.coerce.number().int().positive().optional().nullable(),
  discountCode: z.string().trim().max(40).optional().nullable(),
  customDiscountType: z.enum(['PERCENTAGE', 'FIXED_AMOUNT']).optional().nullable(),
  customDiscountValue: z.coerce.number().min(0).optional().nullable(),
  serviceChargeRate: z.coerce.number().min(0).max(100).optional(),
  taxRate: z.coerce.number().min(0).max(100).optional(),
});

const paymentLegSchema = z.object({
  clientPaymentId: z.string().trim().max(80).optional().nullable(),
  method: PAYMENT_METHOD_ENUM,
  methodLabel: z.string().trim().max(60).optional().nullable(),
  amount: z.coerce.number().positive('Payment amount must be greater than 0'),
  amountTendered: z.coerce.number().min(0).optional().nullable(),
  referenceNumber: z.string().trim().max(100).optional().nullable(),
});

const recordPaymentsSchema = z.object({
  orderId: z.coerce.number().int().positive('Order ID is required'),
  payments: z.array(paymentLegSchema).min(1, 'At least one payment leg is required'),
});

const requestRefundSchema = z.object({
  paymentId: z.coerce.number().int().positive('Payment ID is required'),
  amount: z.coerce.number().positive('Refund amount must be greater than 0'),
  reason: z.string().trim().min(3, 'Refund reason is required').max(255),
});

const reviewRefundSchema = z.object({
  decision: z.enum(['APPROVE', 'REJECT']),
});

const openCashSessionSchema = z.object({
  openingFloat: z.coerce.number().min(0, 'Opening float cannot be negative'),
  notes: z.string().trim().max(500).optional().nullable(),
});

const closeCashSessionSchema = z.object({
  actualCash: z.coerce.number().min(0, 'Actual counted cash cannot be negative'),
  notes: z.string().trim().max(500).optional().nullable(),
});

module.exports = {
  PAYMENT_METHOD_ENUM,
  applyBillAdjustmentSchema,
  recordPaymentsSchema,
  requestRefundSchema,
  reviewRefundSchema,
  openCashSessionSchema,
  closeCashSessionSchema,
};
