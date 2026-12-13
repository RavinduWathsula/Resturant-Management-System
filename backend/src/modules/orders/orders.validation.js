const { z } = require('zod');

const ORDER_TYPE_ENUM = z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY', 'PICKUP']);
const ORDER_STATUS_ENUM = z.enum([
  'PENDING',
  'CONFIRMED',
  'PREPARING',
  'READY',
  'SERVED',
  'COMPLETED',
  'CANCELLED',
]);

const orderItemInputSchema = z.object({
  menuItemId: z.coerce.number().int().positive('Menu item is required'),
  variantId: z.coerce.number().int().positive().optional().nullable(),
  modifierIds: z.array(z.coerce.number().int().positive()).optional().default([]),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1').max(99),
  notes: z.string().trim().max(255).optional().nullable(),
});

const createOrderSchema = z.object({
  clientRequestId: z.string().trim().max(80).optional().nullable(),
  orderType: ORDER_TYPE_ENUM.default('DINE_IN'),
  tableId: z.coerce.number().int().positive().optional().nullable(),
  customerId: z.coerce.number().int().positive().optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  items: z.array(orderItemInputSchema).min(1, 'Add at least one item to submit an order'),
});

const addOrderItemsSchema = z.object({
  items: z.array(orderItemInputSchema).min(1, 'Add at least one item'),
});

const updateOrderStatusSchema = z.object({
  status: ORDER_STATUS_ENUM,
  reason: z.string().trim().max(255).optional().nullable(),
});

const cancelOrderSchema = z.object({
  reason: z.string().trim().min(3, 'Cancellation reason is required').max(255),
});

const transferOrderTableSchema = z.object({
  toTableId: z.coerce.number().int().positive('Destination table is required'),
  reason: z.string().trim().max(255).optional().nullable(),
});

const mergeOrdersSchema = z.object({
  sourceOrderId: z.coerce.number().int().positive('Source order is required'),
  targetOrderId: z.coerce.number().int().positive('Target order is required'),
});

const splitOrderSchema = z.object({
  itemIds: z.array(z.coerce.number().int().positive()).min(1, 'Select at least one item to split'),
  targetTableId: z.coerce.number().int().positive().optional().nullable(),
});

module.exports = {
  ORDER_TYPE_ENUM,
  ORDER_STATUS_ENUM,
  createOrderSchema,
  addOrderItemsSchema,
  updateOrderStatusSchema,
  cancelOrderSchema,
  transferOrderTableSchema,
  mergeOrdersSchema,
  splitOrderSchema,
};
