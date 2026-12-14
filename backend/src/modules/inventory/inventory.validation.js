const { z } = require('zod');

const createIngredientSchema = z.object({
  name: z.string().trim().min(2, 'Ingredient name is required').max(140),
  sku: z.string().trim().max(50).optional().nullable().or(z.literal('')),
  category: z.string().trim().min(1).max(80).default('General'),
  unit: z.string().trim().min(1, 'Unit is required').max(20),
  minStock: z.coerce.number().min(0).default(0),
  maxStock: z.coerce.number().min(0).default(0),
  reorderLevel: z.coerce.number().min(0).default(0),
  unitCost: z.coerce.number().min(0).default(0),
  initialStock: z.coerce.number().min(0).default(0),
  batchNumber: z.string().trim().max(60).optional().nullable(),
  expiryDate: z.string().optional().nullable(),
});

const updateIngredientSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  sku: z.string().trim().max(50).optional().nullable().or(z.literal('')),
  category: z.string().trim().min(1).max(80).optional(),
  unit: z.string().trim().min(1).max(20).optional(),
  minStock: z.coerce.number().min(0).optional(),
  maxStock: z.coerce.number().min(0).optional(),
  reorderLevel: z.coerce.number().min(0).optional(),
  unitCost: z.coerce.number().min(0).optional(),
  isActive: z.boolean().optional(),
});

const adjustStockSchema = z.object({
  ingredientId: z.coerce.number().int().positive('Ingredient is required'),
  branchId: z.coerce.number().int().positive().optional().nullable(),
  type: z.enum(['ADJUSTMENT_IN', 'ADJUSTMENT_OUT']),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  batchNumber: z.string().trim().max(60).optional().nullable(),
  expiryDate: z.string().optional().nullable(),
  notes: z.string().trim().min(2, 'Adjustment reason is required').max(255),
});

const transferStockSchema = z.object({
  ingredientId: z.coerce.number().int().positive('Ingredient is required'),
  fromBranchId: z.coerce.number().int().positive('Source branch is required'),
  toBranchId: z.coerce.number().int().positive('Destination branch is required'),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  notes: z.string().trim().max(255).optional().nullable(),
});

const recordWastageSchema = z.object({
  ingredientId: z.coerce.number().int().positive('Ingredient is required'),
  branchId: z.coerce.number().int().positive().optional().nullable(),
  quantity: z.coerce.number().positive('Quantity must be greater than 0'),
  reason: z.string().trim().min(3, 'Wastage reason is required').max(255),
});

const updateTriggerSchema = z.object({
  stockConsumptionTrigger: z.enum(['CONFIRMED', 'PREPARING', 'READY', 'COMPLETED']),
});

module.exports = {
  createIngredientSchema,
  updateIngredientSchema,
  adjustStockSchema,
  transferStockSchema,
  recordWastageSchema,
  updateTriggerSchema,
};
