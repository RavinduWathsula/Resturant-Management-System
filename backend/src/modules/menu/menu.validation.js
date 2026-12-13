const { z } = require('zod');

const KITCHEN_STATION_ENUM = z.enum([
  'MAIN_KITCHEN',
  'HOT_KITCHEN',
  'COLD_KITCHEN',
  'BEVERAGE_STATION',
  'DESSERT_STATION',
  'BAKERY',
  'GRILL',
  'CURRY_STATION',
  'BEVERAGE_BAR',
  'DESSERT',
]);

const createCategorySchema = z.object({
  name: z.string().trim().min(2, 'Category name is required').max(100),
  description: z.string().trim().max(255).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).default(0),
});

const updateCategorySchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(255).optional().nullable(),
  sortOrder: z.coerce.number().int().min(0).optional(),
  isActive: z.boolean().optional(),
});

const variantInputSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, 'Variant name is required').max(80),
  price: z.coerce.number().min(0, 'Price must be 0 or greater'),
  isDefault: z.boolean().optional().default(false),
});

const modifierInputSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(1, 'Modifier name is required').max(100),
  modifierType: z.enum(['MODIFIER', 'EXTRA_TOPPING']).default('MODIFIER'),
  priceDelta: z.coerce.number().min(0).default(0),
});

const createMenuItemSchema = z.object({
  categoryId: z.coerce.number().int().positive('Category is required'),
  name: z.string().trim().min(2, 'Food name is required').max(140),
  sku: z.string().trim().max(50).optional().nullable().or(z.literal('')),
  description: z.string().trim().max(1000).optional().nullable(),
  basePrice: z.coerce.number().min(0, 'Base price must be non-negative'),
  prepTimeMins: z.coerce.number().int().min(1).max(240).default(15),
  station: KITCHEN_STATION_ENUM.default('MAIN_KITCHEN'),
  isAvailable: z.boolean().default(true),
  isSoldOut: z.boolean().default(false),
  isVeg: z.boolean().default(false),
  variants: z.array(variantInputSchema).optional().default([]),
  modifiers: z.array(modifierInputSchema).optional().default([]),
});

const updateMenuItemSchema = z.object({
  categoryId: z.coerce.number().int().positive().optional(),
  name: z.string().trim().min(2).max(140).optional(),
  sku: z.string().trim().max(50).optional().nullable().or(z.literal('')),
  description: z.string().trim().max(1000).optional().nullable(),
  basePrice: z.coerce.number().min(0).optional(),
  prepTimeMins: z.coerce.number().int().min(1).max(240).optional(),
  station: KITCHEN_STATION_ENUM.optional(),
  isAvailable: z.boolean().optional(),
  isSoldOut: z.boolean().optional(),
  isVeg: z.boolean().optional(),
  variants: z.array(variantInputSchema).optional(),
  modifiers: z.array(modifierInputSchema).optional(),
});

const updateAvailabilitySchema = z.object({
  isAvailable: z.boolean().optional(),
  isSoldOut: z.boolean().optional(),
});

const uploadMenuImageSchema = z.object({
  dataUrl: z
    .string()
    .regex(/^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/, 'Only PNG, JPG, or WEBP images are supported'),
});

module.exports = {
  createCategorySchema,
  updateCategorySchema,
  createMenuItemSchema,
  updateMenuItemSchema,
  updateAvailabilitySchema,
  uploadMenuImageSchema,
};
