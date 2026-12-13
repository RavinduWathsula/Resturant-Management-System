const { z } = require('zod');

const idParamSchema = z.object({
  id: z.coerce.number().int().positive('Invalid numeric ID'),
});

const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(120).optional(),
});

module.exports = { idParamSchema, paginationQuerySchema };
