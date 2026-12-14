const { z } = require('zod');

const poItemSchema = z.object({
  ingredientId: z.coerce.number().int().positive('Ingredient is required'),
  quantityOrdered: z.coerce.number().positive('Quantity must be greater than 0'),
  unitCost: z.coerce.number().min(0, 'Unit cost must be 0 or greater'),
});

const createPurchaseOrderSchema = z.object({
  supplierId: z.coerce.number().int().positive('Supplier is required'),
  expectedDate: z.string().optional().nullable(),
  taxAmount: z.coerce.number().min(0).default(0),
  notes: z.string().trim().max(1000).optional().nullable(),
  items: z.array(poItemSchema).min(1, 'Add at least one purchase item'),
});

const receiveItemSchema = z.object({
  purchaseOrderItemId: z.coerce.number().int().positive(),
  quantityReceived: z.coerce.number().min(0).default(0),
  quantityDamaged: z.coerce.number().min(0).default(0),
  batchNumber: z.string().trim().max(60).optional().nullable(),
  expiryDate: z.string().optional().nullable(),
});

const receiveGoodsSchema = z.object({
  supplierInvoice: z.string().trim().max(80).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  items: z.array(receiveItemSchema).min(1, 'Provide at least one received line item'),
});

const recordPoPaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than 0'),
});

module.exports = {
  createPurchaseOrderSchema,
  receiveGoodsSchema,
  recordPoPaymentSchema,
};
