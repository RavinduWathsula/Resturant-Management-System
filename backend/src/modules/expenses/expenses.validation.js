const { z } = require('zod');

const PAYMENT_METHODS = ['CASH', 'CARD', 'BANK_TRANSFER', 'MOBILE_WALLET', 'QR_LANKAQR', 'OTHER'];

const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(255).optional().nullable(),
});

const createExpenseSchema = z.object({
  categoryId: z.coerce.number().int().positive(),
  title: z.string().trim().min(2).max(160),
  amount: z.coerce.number().positive(),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format'),
  paymentMethod: z.enum(PAYMENT_METHODS).default('CASH'),
  referenceNo: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  receiptDataUrl: z.string().max(6_000_000).optional().nullable(),
  receiptFileName: z.string().trim().max(200).optional().nullable(),
});

const updateExpenseSchema = z.object({
  categoryId: z.coerce.number().int().positive().optional(),
  title: z.string().trim().min(2).max(160).optional(),
  amount: z.coerce.number().positive().optional(),
  expenseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format').optional(),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
  referenceNo: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  receiptDataUrl: z.string().max(6_000_000).optional().nullable(),
  receiptFileName: z.string().trim().max(200).optional().nullable(),
});

const reviewExpenseSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  reason: z.string().trim().max(255).optional().nullable(),
});

const voidExpenseSchema = z.object({
  reason: z.string().trim().min(3, 'A void reason is required').max(255),
});

module.exports = {
  createCategorySchema,
  createExpenseSchema,
  updateExpenseSchema,
  reviewExpenseSchema,
  voidExpenseSchema,
};
