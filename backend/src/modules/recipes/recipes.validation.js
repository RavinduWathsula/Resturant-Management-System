const { z } = require('zod');

const recipeIngredientSchema = z.object({
  ingredientId: z.coerce.number().int().positive('Ingredient is required'),
  quantityRequired: z.coerce.number().positive('Quantity must be greater than 0'),
  unit: z.string().trim().min(1, 'Unit is required').max(20),
});

const upsertRecipeSchema = z.object({
  yieldQuantity: z.coerce.number().positive().default(1),
  instructions: z.string().trim().max(4000).optional().nullable(),
  changeNotes: z.string().trim().max(255).optional().nullable(),
  items: z.array(recipeIngredientSchema).min(1, 'At least one ingredient is required'),
});

module.exports = { upsertRecipeSchema };
