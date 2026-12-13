const { z } = require('zod');

const createRoleSchema = z.object({
  name: z.string().trim().min(2, 'Role name must be at least 2 characters').max(80),
  description: z.string().trim().max(255).optional().nullable(),
  permissionIds: z.array(z.number().int().positive()).default([]),
});

const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(255).optional().nullable(),
  permissionIds: z.array(z.number().int().positive()).optional(),
});

module.exports = { createRoleSchema, updateRoleSchema };
